# Minha Rotina

Jogo 3D de rotinas do dia a dia para crianças, feito com cuidado para crianças autistas: passos curtos e previsíveis, voz que fala tudo o que dá para tocar, sem punição, sem anúncios e com humor visual.

Feito com **Angular 21**, **Three.js** (3D), **Web Audio** (sons gerados no código), Ionic/Capacitor (empacotar para celular) e `localStorage` (por enquanto, tudo fica no aparelho).

## Como rodar

Precisa do **Node.js 20 ou mais novo**.

```bash
npm install        # só na primeira vez
npm start          # abre em http://localhost:4200
```

Para gerar a versão final: `npm run build` (os arquivos ficam em `dist/runtinetea/browser`).
Para testar no celular na mesma rede Wi-Fi: `npx ng serve --host 0.0.0.0` e abrir `http://IP-DO-PC:4200`.
A câmera e o microfone do **Cantinho da Risada** só funcionam em `localhost` ou em site com `https` (por exemplo, depois de publicar no Vercel).

## O que tem no jogo

- **Fases de rotina**: manhã, escola, tarde e noite, aventuras (mercado, padaria, dentista, festa...), casa da titia e casa da vovó com obstáculos no caminho. A lista e a ordem ficam em `src/app/scenes/catalog.ts`; cada fase em `rooms.ts` e `rooms-extra.ts`.
- **Hora de dormir**: a mamãe (ou a vovó) conta histórias (`core/bedtime-stories.ts`).
- **Sábado e domingo sem aula**: fase de calendário e aviso "Hoje é..." no mapa.
- **Roupas de verdade** (pijama, uniforme, visita, festa), com troca mágica (`scenes/outfits.ts`).
- **Humor visual** sem piada de palavras: cenas engraçadas, Cantinho da Risada, cones-trampolim, bichinhos que inflam, botão da festa.
- **Voz em todo botão** (`core/hear.directive.ts`) e perguntas que leem as opções.
- **Prancha de comunicação** (💬 Falar com figuras, CAA), **Minha agenda** (apoio visual), fases de **sentimentos, brincar com um amigo e pedir ajuda**.
- **Faixas de idade** (3–5, 6–9, 10+) que ajustam ajuda, velocidade da voz e desafios.
- **Jogar juntos** no mesmo aparelho (as crianças se revezam) e **salas online**.
- **Símbolos de inclusão** (infinito colorido, quebra-cabeça, girassol, acesso, Libras...) e a fase *Amigos de todos os jeitos*.
- **Semana explícita**: o painel dos pais monta a semana; o mapa mostra "Hoje" e "Amanhã"; fase *Ontem, hoje e amanhã* com o dia de verdade.
- **Eco com 7 vozes** (coelho, monstro, esquilo, robô, alienígena, dragão, pintinho) e jogo de imitar os bichos.
- **Várias crianças** no mesmo aparelho, cada uma com o próprio progresso, e botão para **recomeçar as fases**.
- **Painel dos pais** (🔐): cadastro, PIN de 4 números, botão para **sair do perfil dos pais** (e tranca sozinho depois de 3 minutos), crianças, relatório, plano, privacidade, **base científica** e exportar/apagar dados.

## Base científica

A aba **Ciência** do painel dos pais lista as práticas com evidência (NCAEP 2020) que o jogo usa e onde cada uma aparece, com as fontes e os cuidados. O jogo **complementa** terapeutas e a família, não os substitui.

## Nuvem e salas online (opcional)

Login com Google (só dos pais), cópia dos dados da família e **salas online** (crianças em aparelhos diferentes, cada uma na sua rotina, se falando por figuras e emojis). Vem **desligado**: siga `docs/SUPABASE.md` (cria o projeto, roda `supabase/schema.sql` e cola a URL e a chave em `src/app/core/cloud-config.ts`). O desenho e os cuidados de segurança estão em `docs/SALA-ONLINE.md`.

## Personagens 3D próprios

Copie o `.fbx` (padrão Mixamo) para `src/assets/models/` e liste o nome em `src/app/scenes/custom-models.ts` (`vovo`, `titia`, `professora`).

## Configuração do produto

Tudo o que muda antes de publicar está em `src/app/core/app-config.ts`: nome do app, e-mail de contato, nome de quem publica, e a chave de cobrança.

## Cobrança no futuro

Hoje o jogo é **100% gratuito**: `billingEnabled: false` em `app-config.ts` e nenhuma tela de pagamento aparece. O código já está preparado:

- `core/plan.service.ts` decide o que é grátis ou Premium (`plan.can('recurso')`); com a cobrança desligada, tudo é liberado.
- `FREE_FEATURES` e `freeMaxChildren` em `app-config.ts` dizem o que continua grátis.
- Pagamento só pode acontecer dentro do Painel dos pais, nunca no caminho da criança.

O que falta fazer quando decidirem cobrar (não está pronto):

1. **Conta e servidor**: hoje o cadastro dos pais fica só no aparelho (não dá para recuperar o PIN por e-mail nem usar o mesmo plano em dois aparelhos). Para cobrar é preciso um servidor com login (por exemplo Firebase, Supabase ou um back-end próprio) e guardar o plano na conta.
2. **Pagamento**: escolher o meio (Pix/cartão com Mercado Pago, Stripe ou Pagar.me na web; Google Play Billing e Apple In-App Purchase nas lojas). Nas lojas, apps infantis têm regras próprias (portão parental, sem compras diretas à criança).
3. **LGPD** (art. 14, dados de crianças): rever os textos de `core/legal.ts` com um(a) advogado(a), definir a base legal, e pedir novo consentimento se passarem a guardar dados na nuvem.
4. Trocar o `supportEmail` e o `publisher` de exemplo em `app-config.ts`.

## Estrutura

```
src/app/
  core/        serviços: motor 3D (game-engine), progresso e crianças, plano, voz, áudio, textos legais
  scenes/      fases, ações, roupas, efeitos, catálogo
  components/  telas: início, mapa, história, jogo (HUD), fim da fase, ajustes, painel dos pais, cantinho da risada...
public/ e src/assets/   modelos 3D (.glb/.fbx), ícones
```

## Qualidade

- `npm run build` precisa passar sem erros.
- Antes de publicar, teste em um celular de verdade: voz, som, toque, câmera e microfone.
