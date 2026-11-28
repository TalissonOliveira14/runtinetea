# Ligando a nuvem (login com Google, dados da família e salas online)

Tudo isto é **opcional**. Sem seguir estes passos, o jogo funciona normalmente, só no aparelho.

O que a nuvem faz:
- **Login com Google (só dos pais)**: a criança nunca tem conta.
- **Cópia dos dados da família** (crianças, progresso, PIN embaralhado, plano) para usar em outros aparelhos.
- **Salas online**: crianças em aparelhos diferentes se veem (apelido, avatar, fase) e se falam por figuras e emojis, cada uma na sua rotina.

## 1. Criar o projeto

1. Em supabase.com, crie uma conta e um **projeto** (plano gratuito).
2. Abra **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.

## 2. Login com Google

1. No Google Cloud Console (console.cloud.google.com): crie um projeto, configure a **tela de consentimento OAuth** (tipo externo, com o nome do app e o seu e-mail) e crie uma **credencial → ID do cliente OAuth → Aplicativo da Web**.
2. Em **URIs de redirecionamento autorizados**, cole a URL de retorno que o Supabase mostra em *Authentication → Providers → Google* (termina em `/auth/v1/callback`).
3. Copie o **ID do cliente** e a **chave secreta** e cole no Supabase, em *Authentication → Providers → Google*. Ative o provedor.
4. Em *Authentication → URL Configuration*:
   - **Site URL**: o endereço do jogo no Vercel (`https://....vercel.app`).
   - **Redirect URLs**: adicione o endereço do Vercel e `http://localhost:4200`.

## 3. Ligar no jogo

1. No Supabase: *Project Settings → API*. Copie a **Project URL** e a chave **anon public**.
2. Cole em `src/app/core/cloud-config.ts`:
   ```ts
   export const CLOUD = { url: 'https://xxxx.supabase.co', anonKey: 'eyJ...' };
   ```
   A chave `anon` é pública por natureza; a segurança vem das regras (RLS) do `schema.sql`. **Nunca** coloque a chave `service_role`.
3. Instale o pacote e atualize o arquivo de versões:
   ```bash
   npm install
   git add package.json package-lock.json
   ```
   (importante: o `package-lock.json` precisa ser commitado junto, senão o Vercel pode falhar na instalação)
4. `npm start` e teste em `http://localhost:4200`: Painel dos pais → aba **Nuvem e sala** → *Entrar com Google*.

## 4. Testar as salas (precisa de 2 aparelhos)

1. No aparelho A: Painel dos pais → Nuvem e sala → **Criar sala** (aparece um código, ex.: `GATO-472`).
2. No aparelho B (mesma conta Google ou outra): Painel dos pais → Nuvem e sala → digite o código → **Entrar na sala**.
3. Comecem uma fase em cada aparelho: aparece a barra da sala com o outro e o que ele está fazendo; teste 💬 Falar e os emojis.

## Segurança (leia)

- A sala só abre por **código** e só quem tem **login de adulto** entra. Combine o código só com famílias que você conhece.
- Mensagens são **figuras da prancha e emojis** (uma lista fixa) e **não ficam guardadas**. Texto livre só se os pais ligarem, e links, e-mails e telefones são bloqueados.
- Reforço recomendado antes de abrir ao público: usar **canais privados** do Realtime, com regras em `realtime.messages` que exijam usuário autenticado e membro da sala (veja a documentação do Supabase sobre *Realtime Authorization*). Hoje os canais dependem do código da sala ser difícil de adivinhar.
- Os textos de privacidade (`src/app/core/legal.ts`) já mencionam a nuvem opcional. Peça a revisão de um(a) advogado(a) (LGPD, art. 14: dados de crianças) antes de lançar para outras famílias.
- Para apagar: o Painel dos pais tem "Apagar os meus dados da nuvem".

## Limites do plano gratuito

Confira sempre no site do Supabase (mudam com o tempo). Pontos que costumam importar: projetos gratuitos **pausam depois de uns dias sem uso**, e há limites de conexões e mensagens em tempo real. Para um produto com clientes, planeje o plano pago.
