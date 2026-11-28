# Salas online (crianças juntas, cada uma no seu aparelho)

**Situação hoje:** não existe. O jogo não tem banco de dados nem servidor: tudo fica no aparelho (`localStorage`). O que já existe é o **"Jogar juntos" no mesmo aparelho**: 2 a 4 crianças se revezam, passa a vez a cada passo e todas ganham as estrelas da fase.

**É possível fazer online?** Sim. Precisa de um serviço em tempo real (o Supabase Realtime serve) e de cuidado extra com privacidade, porque são crianças. Não dá para testar sem dois aparelhos reais.

## Ideia da sala

- Uma família ou terapeuta cria uma sala e recebe um **código** (ex.: `GATO-472`). Quem tem o código entra. Não existe lista pública, busca de amigos nem sala aberta.
- Na sala, 2 a 4 crianças fazem **a mesma rotina**, se revezando (mesma lógica do "Jogar juntos" de hoje). Cada uma vê o personagem das outras e quem está na vez.
- Para se comunicar, só **figuras e frases prontas** (a prancha de CAA) e reações com emojis. **Sem chat de texto, sem voz, sem vídeo, sem fotos.**

## Arquitetura sugerida (Supabase)

| Peça | Para quê |
|---|---|
| **Auth** (e-mail) | Conta dos pais/terapeutas. A criança nunca tem conta própria. |
| **Postgres** | Tabelas `parents`, `children` (apelido, avatar, faixa de idade), `rooms`, `room_members`, e o plano (`plans`). |
| **Realtime: Presence** | Quem está na sala agora. |
| **Realtime: Broadcast** | Eventos da rotina: `step_done`, `turn_changed`, `phrase_said`, `emoji`. |
| **RLS (Row Level Security)** | Só quem é membro da sala lê e escreve nela. Regras obrigatórias, nunca ficam só no aplicativo. |

O estado da sala é pequeno: fase atual, passo atual, de quem é a vez. O jogo 3D roda em cada aparelho, e só os eventos viajam pela rede (leve, funciona em 4G).

## Passos de implementação

1. **Contas** de pais com o Supabase Auth, no lugar do cadastro só no aparelho (`progress.service.ts` e `plan.service.ts` já separam a camada de dados). Isso também resolve a recuperação do PIN e o plano em mais de um aparelho.
2. **Salas por código**: criar, entrar, sair, fechar. Expirar sozinha (ex.: 4 horas).
3. **Sincronizar a rotina**: reaproveitar `routine.together` e `engine.nextTurn()`; no lugar de trocar o personagem no mesmo aparelho, enviar `turn_changed` para os outros.
4. **Prancha e emojis** em Broadcast, sem texto livre.
5. **Painel dos pais**: autorizar a criança a entrar em salas, ver o histórico, sair e apagar.
6. **Testes** com 2 ou 3 aparelhos reais e com conexão ruim (cair e voltar para a sala).

## Segurança e lei (importante)

- **LGPD, art. 14**: tratamento de dados de crianças deve ser no melhor interesse delas e com **consentimento específico de um dos pais/responsável**. Guardar na nuvem muda o que está em `src/app/core/legal.ts`: revise com um(a) advogado(a) antes de lançar.
- Se o jogo for usado nos EUA, vale conferir também a **COPPA**; lojas de aplicativos (Google Play e App Store) têm regras próprias para apps infantis.
- **Minimizar dados**: apelido e avatar, sem sobrenome, foto, localização ou áudio. Definir quanto tempo cada dado fica guardado e permitir apagar tudo.
- **Sem contato com desconhecidos**: salas só por código combinado entre adultos, com botão de sair/denunciar acessível aos pais.
- Falar com a equipe terapêutica: sala com a criança e o terapeuta pode ser o uso mais valioso (treino de turnos e conversa com apoio de adulto).

## Custo e esforço

Depende do número de salas simultâneas. Confira os limites e preços atuais do plano gratuito do Supabase no site deles antes de decidir. Pelo tamanho do trabalho (contas, salas, sincronização, testes e revisão legal), conte como um projeto de várias semanas, não como um ajuste.
