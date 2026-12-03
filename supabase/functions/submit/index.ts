// Função "submit": confere o captcha (Cloudflare Turnstile) NO SERVIDOR e só então grava
// a sugestão ou o pedido de plano Pro. Assim um robô não consegue pular a verificação.
//
// Publicar:  supabase functions deploy submit
// Segredos:  supabase secrets set TURNSTILE_SECRET=<chave secreta do Turnstile>
//            (SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY já existem nas funções)
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const url = Deno.env.get('SUPABASE_URL')!;
    const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
    const { data: u } = await asUser.auth.getUser(jwt);
    if (!u?.user) return json({ error: 'Entre com a conta Google.' }, 401);

    const { kind, token, data } = await req.json();

    // 1) captcha
    const secret = Deno.env.get('TURNSTILE_SECRET');
    if (secret) {
      const form = new FormData();
      form.append('secret', secret);
      form.append('response', String(token ?? ''));
      const v = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })).json();
      if (!v.success) return json({ error: 'Não foi possível confirmar que você não é um robô.' }, 400);
    }

    // 2) grava (com a chave de serviço, só depois do captcha)
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const name = (u.user.user_metadata?.full_name ?? u.user.user_metadata?.name ?? '').toString().slice(0, 80);
    if (kind === 'suggestion') {
      const kinds = ['sugestao', 'melhoria', 'problema', 'elogio'];
      const message = String(data?.message ?? '').trim().slice(0, 2000);
      if (message.length < 5) return json({ error: 'Escreva um pouco mais.' }, 400);
      const { error } = await admin.from('suggestions').insert({
        user_id: u.user.id, email: u.user.email, name, message, kind: kinds.includes(data?.kind) ? data.kind : 'sugestao',
      });
      if (error) return json({ error: 'Você já enviou várias sugestões. Tente mais tarde.' }, 429);
      return json({ ok: true });
    }
    if (kind === 'pro') {
      const { error } = await admin.from('plan_requests').upsert({
        user_id: u.user.id, email: u.user.email, name, plan: 'premium', note: String(data?.note ?? '').slice(0, 500), status: 'novo', updated_at: new Date().toISOString(),
      });
      if (error) return json({ error: 'Não consegui registrar agora.' }, 500);
      return json({ ok: true });
    }
    return json({ error: 'Pedido inválido.' }, 400);
  } catch (e) {
    return json({ error: 'Erro inesperado.' }, 500);
  }
});
