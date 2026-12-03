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
