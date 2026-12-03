/**
 * Ligação com a nuvem (Supabase). Enquanto estiver vazio, o jogo funciona 100% neste aparelho,
 * sem login e sem salas online.
 *
 * Para ligar: crie um projeto gratuito em supabase.com, rode o arquivo `supabase/schema.sql`,
 * configure o login com Google (veja docs/SUPABASE.md) e cole aqui a URL e a chave PÚBLICA (anon).
 * Nunca coloque aqui a chave "service_role".
 */
export const CLOUD = {
  url: '',
  anonKey: '',
  /**
   * Chave PÚBLICA do captcha "não sou robô" (Cloudflare Turnstile, grátis: dash.cloudflare.com > Turnstile).
   * Vazia = o jogo usa uma verificação simples feita no próprio aparelho (barra só os robôs mais bobos).
   */
  turnstileSiteKey: '',
};
