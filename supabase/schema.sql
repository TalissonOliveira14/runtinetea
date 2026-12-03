-- Minha Rotina: estrutura da nuvem (Supabase).
-- Como usar: Supabase > SQL Editor > cole tudo e clique em Run. Pode rodar de novo sem problema.

-- 1) Dados da família (um registro por conta Google dos pais)
create table if not exists public.family_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.family_data enable row level security;

drop policy if exists "family_data_select_own" on public.family_data;
drop policy if exists "family_data_insert_own" on public.family_data;
drop policy if exists "family_data_update_own" on public.family_data;
drop policy if exists "family_data_delete_own" on public.family_data;
create policy "family_data_select_own" on public.family_data for select to authenticated using (auth.uid() = user_id);
create policy "family_data_insert_own" on public.family_data for insert to authenticated with check (auth.uid() = user_id);
create policy "family_data_update_own" on public.family_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "family_data_delete_own" on public.family_data for delete to authenticated using (auth.uid() = user_id);

-- 2) Salas online (só o código e quando vence; as mensagens NÃO ficam guardadas)
create table if not exists public.rooms (
  code text primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.rooms enable row level security;

drop policy if exists "rooms_select_open" on public.rooms;
drop policy if exists "rooms_insert_own" on public.rooms;
drop policy if exists "rooms_delete_own" on public.rooms;
create policy "rooms_select_open" on public.rooms for select to authenticated using (expires_at > now());
create policy "rooms_insert_own" on public.rooms for insert to authenticated
  with check (auth.uid() = owner and expires_at <= now() + interval '6 hours');
create policy "rooms_delete_own" on public.rooms for delete to authenticated using (auth.uid() = owner);

-- 3) Limpeza opcional de salas vencidas (rode de vez em quando, ou agende com pg_cron se estiver ativo)
-- delete from public.rooms where expires_at < now() - interval '1 day';

-- Reforço opcional (avançado): usar canais PRIVADOS no Realtime, com regras em realtime.messages,
-- para só quem estiver autenticado entrar. Veja docs/SUPABASE.md, seção "Segurança".


-- =====================================================================================
-- VERSÃO 2 — cadastro dos pais, crianças (resumo), sugestões, plano Pro e painel do desenvolvedor
-- (continua seguro rodar de novo: tudo usa "if not exists" / "drop policy if exists")
-- =====================================================================================

-- 4) Administradores (você). Quem está aqui vê o painel do desenvolvedor.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own" on public.admins for select to authenticated using (auth.uid() = user_id);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- >>> DEPOIS de entrar no jogo uma vez com o seu Google, rode isto (troque pelo SEU e-mail do Google):
-- insert into public.admins (user_id, email) select id, email from auth.users where email = 'SEU-EMAIL@gmail.com' on conflict do nothing;

-- 5) Pais (um registro por conta Google)
create table if not exists public.parents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  avatar_url text,
  wants_news boolean not null default false,
  consent_at timestamptz,
  legal_version int,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.parents enable row level security;
drop policy if exists "parents_select" on public.parents;
drop policy if exists "parents_insert_own" on public.parents;
drop policy if exists "parents_update_own" on public.parents;
drop policy if exists "parents_update_admin" on public.parents;
create policy "parents_select" on public.parents for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "parents_insert_own" on public.parents for insert to authenticated with check (auth.uid() = user_id and plan = 'free');
create policy "parents_update_own" on public.parents for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "parents_update_admin" on public.parents for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ninguém, além do administrador, muda o próprio plano
create or replace function public.parents_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.plan is distinct from old.plan or new.blocked is distinct from old.blocked) and not public.is_admin() then
    raise exception 'só o administrador muda o plano ou bloqueia contas';
  end if;
  return new;
end $$;
drop trigger if exists parents_guard_trg on public.parents;
create trigger parents_guard_trg before update on public.parents for each row execute function public.parents_guard();

-- 6) Crianças (só um RESUMO: apelido, idade, condição informada, nível de suporte e habilidades).
--    O administrador NÃO lê esta tabela: ele só vê números somados (função admin_overview).
create table if not exists public.children (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  nickname text,
  age_years numeric(4, 1),
  age_band text,
  avatar text,
  conditions text[] not null default '{}',
  autism_level int not null default 0 check (autism_level between 0 and 3),
  stars int not null default 0,
  answers int not null default 0,
  skills jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists children_user_idx on public.children (user_id);
alter table public.children enable row level security;
drop policy if exists "children_own" on public.children;
create policy "children_own" on public.children for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 7) Sugestões e melhorias
create table if not exists public.suggestions (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  email text,
  name text,
  kind text not null default 'sugestao' check (kind in ('sugestao', 'melhoria', 'problema', 'elogio')),
  message text not null check (char_length(message) between 5 and 2000),
  status text not null default 'novo' check (status in ('novo', 'lida', 'em_andamento', 'feita', 'descartada')),
  admin_note text,
  created_at timestamptz not null default now()
);
alter table public.suggestions enable row level security;
drop policy if exists "suggestions_select" on public.suggestions;
drop policy if exists "suggestions_insert_own" on public.suggestions;
drop policy if exists "suggestions_update_admin" on public.suggestions;
drop policy if exists "suggestions_delete_admin" on public.suggestions;
create policy "suggestions_select" on public.suggestions for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "suggestions_insert_own" on public.suggestions for insert to authenticated with check (auth.uid() = user_id);
create policy "suggestions_update_admin" on public.suggestions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "suggestions_delete_admin" on public.suggestions for delete to authenticated using (public.is_admin());

-- limite simples contra spam: no máximo 5 sugestões por hora por pessoa
create or replace function public.suggestions_limit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.suggestions where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'muitas sugestões em pouco tempo';
  end if;
  return new;
end $$;
drop trigger if exists suggestions_limit_trg on public.suggestions;
create trigger suggestions_limit_trg before insert on public.suggestions for each row execute function public.suggestions_limit();

-- 8) Quem quer o plano Pro
create table if not exists public.plan_requests (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  plan text not null default 'premium',
  note text,
  status text not null default 'novo' check (status in ('novo', 'comprovante', 'contatado', 'ativo', 'recusado')),
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.plan_requests enable row level security;
drop policy if exists "plan_requests_select" on public.plan_requests;
drop policy if exists "plan_requests_insert_own" on public.plan_requests;
drop policy if exists "plan_requests_delete_own" on public.plan_requests;
drop policy if exists "plan_requests_update_admin" on public.plan_requests;
create policy "plan_requests_select" on public.plan_requests for select to authenticated using (auth.uid() = user_id or public.is_admin());
create policy "plan_requests_insert_own" on public.plan_requests for insert to authenticated with check (auth.uid() = user_id and status = 'novo');
create policy "plan_requests_delete_own" on public.plan_requests for delete to authenticated using (auth.uid() = user_id);
create policy "plan_requests_update_admin" on public.plan_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- 9) Painel do desenvolvedor: números somados (sem nomes de crianças)
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  select jsonb_build_object(
    'parents', (select count(*) from public.parents),
    'parents_7d', (select count(*) from public.parents where created_at > now() - interval '7 days'),
    'parents_30d', (select count(*) from public.parents where created_at > now() - interval '30 days'),
    'active_7d', (select count(*) from public.parents where last_seen_at > now() - interval '7 days'),
    'premium_active', (select count(*) from public.parents where plan = 'premium'),
    'pro_requests', (select count(*) from public.plan_requests where status in ('novo', 'comprovante', 'contatado')),
    'suggestions_new', (select count(*) from public.suggestions where status = 'novo'),
    'news_optin', (select count(*) from public.parents where wants_news),
    'children', (select count(*) from public.children),
    'answers', (select coalesce(sum(answers), 0) from public.children),
    'by_band', coalesce((select jsonb_object_agg(b, c) from (select coalesce(age_band, '?') as b, count(*) as c from public.children group by 1) x), '{}'::jsonb),
    'by_age', coalesce((select jsonb_object_agg(a, c) from (select coalesce(floor(age_years)::text, '?') as a, count(*) as c from public.children group by 1) x), '{}'::jsonb),
    'by_condition', coalesce((select jsonb_object_agg(cond, c) from (select cond, count(*) as c from (select unnest(conditions) as cond from public.children) t group by cond) x), '{}'::jsonb),
    'by_autism_level', coalesce((select jsonb_object_agg(l::text, c) from (select autism_level as l, count(*) as c from public.children where 'tea' = any (conditions) group by 1) x), '{}'::jsonb),
    'signups_by_day', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d) from (select created_at::date as d, count(*) as n from public.parents where created_at > now() - interval '30 days' group by 1) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function public.admin_overview() from public;
grant execute on function public.admin_overview() to authenticated;

-- lista de cadastros (pais) com número de crianças e situação do pedido de plano Pro
drop function if exists public.admin_parents();
create or replace function public.admin_parents()
returns table (user_id uuid, email text, name text, plan text, blocked boolean, wants_news boolean, created_at timestamptz, last_seen_at timestamptz, children bigint, pro_status text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  return query
    select p.user_id, p.email, p.name, p.plan, p.blocked, p.wants_news, p.created_at, p.last_seen_at,
           (select count(*) from public.children c where c.user_id = p.user_id),
           (select r.status from public.plan_requests r where r.user_id = p.user_id)
    from public.parents p order by p.created_at desc limit 1000;
end $$;
revoke all on function public.admin_parents() from public;
grant execute on function public.admin_parents() to authenticated;

-- 10) MODO SEGURO contra robôs (opcional): depois de publicar a função "submit" (supabase/functions/submit),
--     tire o direito de inserir direto, para que sugestões e pedidos só entrem pela função (que confere o captcha):
-- drop policy if exists "suggestions_insert_own" on public.suggestions;
-- drop policy if exists "plan_requests_insert_own" on public.plan_requests;


-- =====================================================================================
-- VERSÃO 3 — (rode também se você já tinha rodado a versão 2: é seguro repetir)
-- Plano Premium, bloqueio de contas, admin automático e aviso de comprovante
-- =====================================================================================
alter table public.parents add column if not exists blocked boolean not null default false;
alter table public.parents drop constraint if exists parents_plan_check;
update public.parents set plan = 'premium' where plan = 'pro';
alter table public.parents add constraint parents_plan_check check (plan in ('free', 'premium'));
alter table public.plan_requests drop constraint if exists plan_requests_status_check;
update public.plan_requests set plan = 'premium' where plan = 'pro';
alter table public.plan_requests alter column plan set default 'premium';
alter table public.plan_requests add constraint plan_requests_status_check check (status in ('novo', 'comprovante', 'contatado', 'ativo', 'recusado'));

-- Admin AUTOMÁTICO: quem tiver o e-mail nesta lista vira administrador sozinho ao entrar com o Google.
-- (a tabela não tem nenhuma regra de leitura: ninguém além do servidor enxerga a lista)
create table if not exists public.admin_emails (email text primary key);
alter table public.admin_emails enable row level security;

create or replace function public.promote_admin() returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from public.admin_emails e join auth.users u on lower(u.email) = lower(e.email) where u.id = new.user_id) then
    insert into public.admins (user_id, email) select u.id, u.email from auth.users u where u.id = new.user_id on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists promote_admin_trg on public.parents;
create trigger promote_admin_trg after insert or update of email on public.parents for each row execute function public.promote_admin();

-- >>> TROQUE pelo SEU e-mail do Google e rode UMA vez:
-- insert into public.admin_emails (email) values ('SEU-EMAIL@gmail.com') on conflict do nothing;

-- Os pais avisam que mandaram o comprovante (só muda o PRÓPRIO pedido)
create or replace function public.plan_request_paid() returns void language sql security definer set search_path = public as $$
  update public.plan_requests set status = 'comprovante', updated_at = now() where user_id = auth.uid() and status in ('novo', 'comprovante');
$$;
revoke all on function public.plan_request_paid() from public;
grant execute on function public.plan_request_paid() to authenticated;
