# Atualização completa: educação, contas, banco de dados, Premium, relatório em PDF, admin e salas

Desenvolvido por Talisson Oliveira.

## O que tem de novo

**Educação**
- Letras, números e cognição **dentro da rotina**: o painel "AGORA" mostra o passo (1/4) e a palavra do passo com a primeira letra em destaque (toque para ouvir). Depois de cada etapa a voz ensina uma letra, um número ou uma contagem de letras.
- Depois da rotina, 4 desafios adaptados: Português (letras, sons, rimas, sílabas, palavras, frases), Números (contar, reconhecer, juntar e tirar), Cognição (memória, padrões, classificar, atenção, ordem da rotina) e Emoções. 12 habilidades, 5 níveis, adaptadas à idade e ao que a criança acerta.
- Idade escolhe as fases do mapa e o nível inicial. Condição e nível de autismo (opcional) ajustam o apoio.

**Contas e banco de dados**
- A criança **só joga depois que os pais criam a conta** (Google). Quem não tem conta vê só a tela "Criar a conta dos pais".
- Login Google, cadastro dos pais, crianças adicionadas pelos pais (várias, até 2 no grátis e 6 no Premium).
- A sessão fica guardada: fechar e abrir o jogo **não desconecta**. Funciona também sem internet depois de logado.
- O banco de dados (Supabase) é a cópia principal. **Sair da conta** (no painel dos pais) envia tudo para a nuvem e só depois apaga a cópia do celular. Ao entrar de novo, tudo volta.
- Salas: até 6 aparelhos juntos (`maxDevices` em `app-config.ts`), mesma rotina ou rotinas diferentes, "Chamar todos", progresso do time.

**Planos**
- **Grátis**: 10 fases do dia a dia (quarto, banheiro, cozinha, rua, escola, recreio, sala, lanche, jantar, noite), até 2 crianças, desafios, relatório em PDF.
- **Premium**: as 32 fases, até 6 crianças, salas online. Quais fases são grátis: `FREE_ROOMS` em `src/app/scenes/catalog.ts`.
- Pagamento: o pai toca em "Quero o Premium", vê a chave Pix, paga, e toca em **"Enviar comprovante no WhatsApp"** (abre o seu WhatsApp com a mensagem pronta). Você confere o Pix e ativa no painel.

**Você (administrador)**
- Entre com o seu Google: o **painel do desenvolvedor abre sozinho** (e fica o botão 🛠️ na tela inicial; também `/#admin`).
- Cadastros (nome, e-mail, crianças, plano), **Dar/Tirar Premium**, **Bloquear/Liberar** conta, "💸 comprovante enviado", sugestões, números somados.

**Relatório**
- PDF de verdade (aba Desenvolvimento): **Baixar PDF**, **Enviar (WhatsApp, e-mail…)** (abre a folha de compartilhar do celular com o PDF anexado), **Enviar para o meu e-mail** (precisa da função `send-report`).

**Outros**: sons novos (bolhas, zíper, toc-toc, sino, folha, lápis, crocante, moeda, aplausos, "tchan"…), "não sou robô", sugestões, crédito do desenvolvedor, termos e privacidade atualizados (versão 3: os pais aceitam de novo).

## Como aplicar (Linux)

```bash
tar xzf runtinetea-update.tar.gz
bash runtinetea-update/aplicar.sh /caminho/do/runtinetea
cd /caminho/do/runtinetea && npm run build
```

Backup dos originais em `.backup-antes-da-atualizacao/`. O script avisa antes de sobrescrever arquivos que você mudou (`--force` para seguir).

## Configurar (uma vez só)

### 1) Seus dados de pagamento: `src/app/core/app-config.ts`
```ts
premiumPrice: 'R$ 19,90 por mês',
pixKey: 'SUA-CHAVE-PIX',
pixName: 'Seu nome ou empresa',
whatsapp: '5584999999999',   // país + DDD + número, só dígitos
supportEmail: 'seu-email@exemplo.com',
```

### 2) Banco de dados e login (Supabase, grátis para começar)
1. https://supabase.com: crie o projeto.
2. **SQL Editor**: cole **todo** o `supabase/schema.sql` e rode (pode repetir sem problema).
3. **Authentication > Providers > Google**: ligue (Client ID e Secret do Google Cloud Console, tipo "Web"). Em **URL Configuration**, ponha o endereço do seu site e `http://localhost:4200`.
4. **Project Settings > API**: copie a *URL* e a chave *anon* para `src/app/core/cloud-config.ts`.
5. **Seu e-mail de administrador** (rode uma vez no SQL Editor, com o SEU e-mail do Google):
   ```sql
   insert into public.admin_emails (email) values ('SEU-EMAIL@gmail.com') on conflict do nothing;
   ```
   Pronto: quando você entrar com esse Google, o painel abre sozinho.
6. Compile e publique de novo.

### 3) "Não sou robô" de verdade (recomendado)
Cloudflare Turnstile (grátis): ponha a *Site key* em `cloud-config.ts` (`turnstileSiteKey`) e publique a função que confere no servidor:
```bash
npm i -g supabase && supabase login && supabase link --project-ref SEU_REF
supabase secrets set TURNSTILE_SECRET=SUA_SECRET_KEY
supabase functions deploy submit
```
Depois rode as 2 linhas `drop policy` do fim do `schema.sql` ("modo seguro").

### 4) Relatório por e-mail (opcional)
Crie conta no Resend (grátis), e:
```bash
supabase secrets set RESEND_API_KEY=re_xxx MAIL_FROM="Minha Rotina <relatorio@seudominio.com.br>"
supabase functions deploy send-report
```
Sem isso, os botões "Baixar PDF" e "Enviar (WhatsApp, e-mail…)" funcionam normalmente; só o "Enviar para o meu e-mail" avisa que não está ligado.

## O que NÃO dá para fazer sozinho (honestidade)
- **WhatsApp automático**: o WhatsApp não deixa um site mandar mensagem ou arquivo sozinho para um número. Existem dois caminhos reais: a folha de compartilhar do celular (feito) e a API oficial do WhatsApp Business (paga, exige aprovação da Meta; não feito).
- **Pagamento automático**: hoje é Pix manual + sua conferência. Para ativar sozinho, integre Mercado Pago, Stripe ou Asaas (próximo passo recomendado quando tiver volume).
- **Travar o Premium no servidor**: as fases estão dentro do aplicativo; a trava do plano é feita no aparelho (desencoraja, mas quem mexer no código consegue burlar). Para blindar, as fases Premium teriam de ser entregues pelo servidor.
- **Banco de dados**: eu não consigo criar o seu projeto Supabase; os passos acima levam uns 15 minutos.
