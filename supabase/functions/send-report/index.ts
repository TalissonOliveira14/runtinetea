// Função "send-report": envia o relatório em PDF para o e-mail da conta Google dos pais.
// Usa o Resend (https://resend.com, plano grátis). Publicar:
//   supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="Minha Rotina <relatorio@seudominio.com.br>"
//   supabase functions deploy send-report
// (para enviar de um domínio seu, verifique o domínio no Resend; para testes use onboarding@resend.dev)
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
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
    const { data: u } = await sb.auth.getUser(jwt);
    const to = u?.user?.email;
    if (!to) return json({ error: 'Entre com a conta Google.' }, 401);

    const key = Deno.env.get('RESEND_API_KEY');
    if (!key) return json({ error: 'O envio por e-mail ainda não foi configurado.' }, 501);

    const { pdf, child } = await req.json();
    if (typeof pdf !== 'string' || pdf.length > 2_500_000) return json({ error: 'Arquivo inválido ou grande demais.' }, 400);
    const name = String(child ?? 'criança').replace(/[<>&"]/g, '').slice(0, 40);

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('MAIL_FROM') ?? 'Minha Rotina <onboarding@resend.dev>',
        to: [to],
        subject: `Relatório de desenvolvimento de ${name}`,
        html: `<p>Olá! Segue em anexo o relatório de desenvolvimento de <b>${name}</b> no jogo Minha Rotina.</p><p>Ele descreve o desempenho dentro do jogo e não é um diagnóstico.</p>`,
        attachments: [{ filename: `relatorio-${name}.pdf`, content: pdf }],
      }),
    });
    if (!r.ok) return json({ error: 'Não consegui enviar o e-mail agora.' }, 502);
    return json({ ok: true });
  } catch {
    return json({ error: 'Erro inesperado.' }, 500);
  }
});
