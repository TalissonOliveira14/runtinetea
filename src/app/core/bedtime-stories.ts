/**
 * Histórias que a mamãe conta na hora de dormir.
 *
 * Todas são originais, curtas, previsíveis e com final tranquilo (nada assustador):
 * ajudam a criança a se acalmar e, no meio, ensinam algo útil (respirar, pedir ajuda,
 * lidar com mudança de planos, com barulho alto, com o escuro...).
 *
 * Cada página aparece na tela e é lida em voz alta, uma de cada vez.
 * Use {nome} para o nome da criança.
 */
export interface StoryPage {
  icon: string;
  text: string;
}

export interface BedStory {
  id: string;
  title: string;
  icon: string;
  /** o que a história ensina (aparece para os pais) */
  lesson: string;
  pages: StoryPage[];
}

export const BEDTIME_STORIES: BedStory[] = [
  {
    id: 'coelhinho',
    title: 'O Coelhinho Soneca',
    icon: '🐰',
    lesson: 'Respirar devagar para relaxar o corpo',
    pages: [
      { icon: '🌙', text: 'Era uma vez um coelhinho chamado Totó. Era noite, e todos os bichinhos da floresta já estavam na caminha.' },
      { icon: '🐰', text: 'Mas Totó ainda não estava com sono. Ele fechava os olhinhos, abria os olhinhos... e nada de dormir.' },
      { icon: '🌛', text: 'A lua apareceu na janela e disse bem baixinho: “Totó, vamos respirar juntos?”' },
      { icon: '🌸', text: 'Primeiro, cheira a flor: puxa o ar devagar pelo nariz. Um, dois, três.' },
      { icon: '🪶', text: 'Depois, sopra a pena: solta o ar devagarzinho pela boca. Um, dois, três.' },
      { icon: '🌸', text: 'Totó cheirou a flor... e soprou a pena. Cheirou a flor... e soprou a pena.' },
      { icon: '🌊', text: 'A barriguinha dele subia e descia, subia e descia, como as ondinhas do mar.' },
      { icon: '🧸', text: 'Os bracinhos ficaram molinhos. As orelhinhas ficaram molinhas. Os pezinhos ficaram molinhos.' },
      { icon: '😴', text: 'E Totó, quentinho na sua caminha, fechou os olhinhos e dormiu. Boa noite, Totó.' },
    ],
  },
  {
    id: 'estrelinha',
    title: 'A Estrelinha que Perdeu o Brilho',
    icon: '⭐',
    lesson: 'Contar o que sente e pedir ajuda',
    pages: [
      { icon: '⭐', text: 'Era uma vez uma estrelinha chamada Lia, que morava no céu, bem pertinho da lua.' },
      { icon: '✨', text: 'Toda noite, Lia brilhava para as crianças dormirem tranquilas.' },
      { icon: '😢', text: 'Mas, numa noite, Lia ficou triste, e o brilho dela ficou fraquinho, fraquinho.' },
      { icon: '🌛', text: 'A lua chegou pertinho e disse: “Tudo bem ficar triste, Lia. Todo mundo fica triste às vezes.”' },
      { icon: '☁️', text: 'Uma nuvem fofa deu um abraço macio. Um passarinho cantou uma música bem suave.' },
      { icon: '💬', text: 'Lia respirou fundo e contou o que estava sentindo. Falar deixou o peitinho mais leve.' },
      { icon: '🌟', text: 'Devagarzinho, o brilho foi voltando. Um pouquinho... mais um pouquinho... e pronto! Lia brilhava de novo.' },
      { icon: '🤗', text: 'Lia aprendeu que, quando a gente conta o que sente, quem gosta de nós ajuda.' },
      { icon: '😴', text: 'Lá de cima, ela olhou para as casinhas e sussurrou: “Boa noite, {nome}. Eu brilho para você.”' },
    ],
  },
  {
    id: 'vagalume',
    title: 'O Vagalume e o Escuro',
    icon: '🌟',
    lesson: 'O escuro é só a noite descansando',
    pages: [
      { icon: '🌳', text: 'Era uma vez um vagalume chamado Lu, que morava numa árvore grande e fofinha.' },
      { icon: '🌑', text: 'Lu tinha um pouquinho de medo do escuro. Quando a noite chegava, o coração dele batia: tum, tum, tum.' },
      { icon: '🦉', text: 'A coruja Sabida piscou os olhões e disse: “No escuro, tudo continua no mesmo lugar. Só a luz é que vai embora.”' },
      { icon: '💡', text: 'Lu acendeu a sua lanterninha e olhou em volta com muita calma.' },
      { icon: '🪑', text: 'Aquela sombra grande? Era só uma cadeira. Aquela sombra comprida? Era só um galho.' },
      { icon: '🌳', text: 'A árvore, a pedra, o riacho... tudo estava igualzinho, no lugar de sempre.' },
      { icon: '🌌', text: 'Lu entendeu: o escuro é só a noite descansando, e a luzinha dele ficava linda nele.' },
      { icon: '😌', text: 'O coração de Lu foi ficando devagar, devagarzinho... tum... tum... tum...' },
      { icon: '😴', text: 'E Lu dormiu feliz, com a sua luzinha apagando bem de mansinho. Boa noite, Lu.' },
    ],
  },
  {
    id: 'tartaruga',
    title: 'A Tartaruga Lila e o Seu Tempo',
    icon: '🐢',
    lesson: 'Cada um tem o seu jeito e o seu tempo',
    pages: [
      { icon: '🐢', text: 'Era uma vez uma tartaruga chamada Lila. Ela andava devagar, devagarzinho.' },
      { icon: '🐇', text: 'Os amigos de Lila eram rápidos. O coelho corria e o passarinho voava.' },
      { icon: '🌳', text: 'Um dia, todos foram passear até a lagoa. O coelho chegou primeiro, e o passarinho também.' },
      { icon: '😔', text: 'Lila chegou por último e ficou com um pouquinho de vergonha.' },
      { icon: '🐞', text: 'Mas, no caminho, como ela ia devagar, Lila viu uma joaninha vermelhinha.' },
      { icon: '🌼', text: 'Viu também uma florzinha azul e uma gotinha de orvalho brilhando como um diamante.' },
      { icon: '🎁', text: 'Lila contou tudo o que viu. Os amigos ficaram admirados: “Que lindo! A gente nem percebeu!”' },
      { icon: '💛', text: 'Todo mundo tem o seu tempo e o seu jeito. Ir devagar também é bom, e a gente vê coisas lindas.' },
      { icon: '😴', text: 'Lila sorriu, voltou para o casco, e dormiu bem quentinha. Boa noite, Lila.' },
    ],
  },
  {
    id: 'dragao',
    title: 'O Dragãozinho que Ouvia Tudo',
    icon: '🐉',
    lesson: 'Barulho alto incomoda, e tudo bem pedir ajuda',
    pages: [
      { icon: '🐉', text: 'Era uma vez um dragãozinho chamado Dudu. Ele tinha um jeito muito especial: ouvia tudo bem alto!' },
      { icon: '🔊', text: 'A panela fazia “pléin!”, o trovão fazia “bum!” e a festa fazia “tchan tchan!”. Para o Dudu, era barulho demais.' },
      { icon: '🙉', text: 'Às vezes Dudu tampava os ouvidinhos e se escondia num cantinho.' },
      { icon: '🦉', text: 'A coruja Sabida disse: “Seus ouvidos são especiais, Dudu. Quando o barulho estiver alto demais, é só pedir ajuda.”' },
      { icon: '🍃', text: 'Então os amigos fizeram abafadores de folha bem macios, e Dudu pôde usar quando quisesse.' },
      { icon: '🎉', text: 'Dudu foi à festa com os seus abafadores e ficou lá, feliz, ao lado dos amigos.' },
      { icon: '🦗', text: 'E, na volta, ele ouviu o grilinho cantando bem baixinho. Ninguém mais conseguiu ouvir, só o Dudu!' },
      { icon: '💚', text: 'Dudu aprendeu que precisar de um cantinho quieto é normal, e que o seu jeito de ouvir é um superpoder.' },
      { icon: '😴', text: 'Naquela noite, o silêncio era macio. Dudu se enrolou na cauda e dormiu. Boa noite, Dudu.' },
    ],
  },
  {
    id: 'chuva',
    title: 'O Dia em que a Chuva Mudou o Passeio',
    icon: '☔',
    lesson: 'Quando o plano muda, a gente respira e escolhe um plano B',
    pages: [
      { icon: '🎡', text: 'Era uma vez um menino chamado Pedro. Naquele sábado, ele ia com a mamãe ao parquinho.' },
      { icon: '🛝', text: 'Pedro já tinha pensado em tudo: primeiro o escorregador, depois o balanço.' },
      { icon: '🌧️', text: 'Mas, quando abriu a janela, a chuva começou a cair: plim, plim, plim. Não dava para ir ao parque.' },
      { icon: '😟', text: 'Pedro ficou chateado, e o coração dele bateu rápido. Era difícil mudar o plano.' },
      { icon: '🫧', text: 'A mamãe disse: “Planos podem mudar. Vamos respirar juntos e pensar num plano B.”' },
      { icon: '🌸', text: 'Pedro cheirou a flor e soprou a pena, uma vez, duas vezes, três vezes. O coração foi ficando calmo.' },
      { icon: '⛺', text: 'Então ele teve uma ideia: “Vamos fazer um parquinho dentro de casa!” Eles armaram uma cabana de lençol, com almofadas e lanterna.' },
      { icon: '🎶', text: 'Lá dentro, ouviram a chuva no telhado: tec, tec, tec. Era uma música gostosa.' },
      { icon: '😴', text: 'O plano mudou, mas o dia ficou bom do mesmo jeito. Pedro dormiu sorrindo, na cabana. Boa noite, Pedro.' },
    ],
  },
  {
    id: 'nuvem',
    title: 'A Nuvem Soneca e o Dia de {nome}',
    icon: '☁️',
    lesson: 'Lembrar a rotina do dia e se preparar para descansar',
    pages: [
      { icon: '☁️', text: 'Era uma vez uma nuvem chamada Soneca, que passeava pelo céu e olhava o dia de todo mundo.' },
      { icon: '🌅', text: 'De manhã, a Soneca viu {nome} acordar, arrumar a cama e trocar de roupa.' },
      { icon: '🪥', text: 'Depois, {nome} escovou os dentes, tomou café e pegou a mochila.' },
      { icon: '🚌', text: 'Foi para a escola, olhou a rua com cuidado e esperou o ônibus no ponto.' },
      { icon: '🏫', text: 'Lá, guardou a mochila, aprendeu coisas novas e comeu o lanche com calma.' },
      { icon: '⚽', text: 'No recreio, {nome} brincou, correu e fez carinho no cachorrinho.' },
      { icon: '🏠', text: 'Em casa, guardou os brinquedos, jantou com a família e vestiu o pijama.' },
      { icon: '📖', text: 'E agora alguém que ama você está aqui, pertinho, contando uma história. Que dia bom!' },
      { icon: '😴', text: 'Amanhã vai ter outro dia, e a rotina vai voltar. Agora é hora de descansar. Boa noite, {nome}.' },
    ],
  },
];

/** Frase final que a mamãe fala depois de qualquer história */
export const STORY_ENDING = 'Fim. Eu amo você, {nome}. Agora é hora de dormir. Boa noite.';
