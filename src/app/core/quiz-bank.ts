/** Desafios curtos depois de cada fase (aprendizado sem erro: errou, tenta de novo com dica). */
export interface Question {
  say: string; // o que a voz lê
  show?: string; // figura grande (emojis)
  opts: { label: string; read?: string; correct?: boolean }[];
  hint: string;
  /** Educação: habilidade treinada (ex.: 'pt.letras'), usada para adaptar e medir o desenvolvimento */
  skill?: string;
  lvl?: number;
  /** a figura de `show` some depois de `hideAfter` ms (jogos de memória); aí a voz faz a pergunta `ask` */
  hideAfter?: number;
  ask?: string;
  /** a voz não lê as opções (treino de leitura): ela só fala a opção escolhida */
  silentOpts?: boolean;
}

const o = (label: string, correct = false, read?: string) => ({ label, correct, read });

const BANK: Record<string, Question[]> = {
  quarto: [
    { say: 'Conte os ursinhos. Quantos ursinhos tem?', show: '🧸🧸🧸', opts: [o('2'), o('3', true), o('4')], hint: 'Toque em cada ursinho e conte: um, dois, três.' },
    { say: 'O que fazemos primeiro de manhã?', opts: [o('☀️ Acordar', true, 'Acordar'), o('🌙 Dormir', false, 'Dormir')], hint: 'De manhã o sol aparece. A gente acorda!' },
    { say: 'Qual destas é a cor azul?', opts: [o('🔴', false, 'vermelho'), o('🔵', true, 'azul'), o('🟢', false, 'verde')], hint: 'O céu e o mar são azuis.' },
  ],
  banheiro: [
    { say: 'O que usamos para escovar os dentes?', opts: [o('🪥', true, 'escova de dentes'), o('🍴', false, 'garfo'), o('🧦', false, 'meia')], hint: 'A escova tem cerdinhas macias.' },
    { say: 'Conte as bolhas de sabão. Quantas bolhas?', show: '🫧🫧🫧🫧', opts: [o('3'), o('4', true), o('5')], hint: 'Conte devagar: um, dois, três, quatro.' },
    { say: 'Com qual letra começa a palavra BANHO?', show: 'BANHO', opts: [o('B', true), o('P'), o('D')], hint: 'Banho começa com o som BÊ.' },
  ],
  cozinha: [
    { say: 'Qual destes é uma fruta?', opts: [o('🍎', true, 'maçã'), o('🚗', false, 'carro'), o('🧦', false, 'meia')], hint: 'Fruta é gostosa e a gente come!' },
    { say: 'Uma maçã mais duas maçãs. Quantas maçãs?', show: '🍎 + 🍎🍎', opts: [o('2'), o('3', true), o('4')], hint: 'Conte todas juntas: um, dois, três.' },
    { say: 'Qual é uma comida saudável?', opts: [o('🍬', false, 'bala'), o('🥕', true, 'cenoura'), o('🍭', false, 'pirulito')], hint: 'Os legumes e as frutas fazem bem para o corpo.' },
  ],
  rua: [
    { say: 'O sinal está vermelho. O que a gente faz?', show: '🔴', opts: [o('✋ Parar', true, 'Parar'), o('🏃 Correr', false, 'Correr')], hint: 'Vermelho quer dizer pare!' },
    { say: 'Qual cor do sinal quer dizer siga?', opts: [o('🔴', false, 'vermelho'), o('🟡', false, 'amarelo'), o('🟢', true, 'verde')], hint: 'Verde é para seguir, com cuidado.' },
    { say: 'Por onde atravessamos a rua?', opts: [o('🦓 Faixa de pedestres', true, 'Pela faixa de pedestres'), o('🚗 No meio dos carros', false, 'No meio dos carros')], hint: 'A faixa listrada é o lugar seguro.' },
  ],
  escola: [
    { say: 'Conte os lápis. Quantos lápis tem?', show: '✏️✏️✏️✏️✏️', opts: [o('4'), o('5', true), o('6')], hint: 'Conte um por um: um, dois, três, quatro, cinco.' },
    { say: 'Quando queremos falar na sala, o que fazemos?', opts: [o('🙋 Levantar a mão', true, 'Levantar a mão'), o('😠 Gritar', false, 'Gritar')], hint: 'A professora vê a mãozinha levantada.' },
    { say: 'Qual é a primeira letra do seu nome?', show: '{inicial}', opts: [], hint: 'É a letra que vem primeiro no seu nome.' },
  ],
  recreio: [
    { say: 'Uma bola mais duas bolas. Quantas bolas?', show: '⚽ + ⚽⚽', opts: [o('2'), o('3', true), o('4')], hint: 'Junte todas e conte: um, dois, três.' },
    { say: 'Um amigo quer brincar com você. O que você pode fazer?', opts: [o('🤝 Brincar junto', true, 'Brincar junto'), o('🙅 Não deixar', false, 'Não deixar')], hint: 'Brincar junto é mais divertido!' },
    { say: 'Quem corre atrás da bola?', opts: [o('🐶', true, 'o cachorro'), o('🐟', false, 'o peixe')], hint: 'Ele late: au au!' },
  ],
  sala: [
    { say: 'Qual destas formas é um círculo?', opts: [o('🔺', false, 'triângulo'), o('⚪', true, 'círculo'), o('🟥', false, 'quadrado')], hint: 'O círculo é redondinho.' },
    { say: 'Onde guardamos os brinquedos?', opts: [o('📦 Na caixa', true, 'Na caixa'), o('🛏️ Na cama', false, 'Na cama')], hint: 'A caixa de brinquedos é o lugar deles.' },
    { say: 'Conte as plantinhas. Quantas plantinhas?', show: '🪴🪴', opts: [o('1'), o('2', true), o('3')], hint: 'Um, dois.' },
  ],
  mercado: [
    { say: 'Um pão custa 3 reais e um leite custa 2 reais. Quanto custa tudo?', show: '🍞 3 + 🥛 2', opts: [o('4'), o('5', true), o('6')], hint: 'Conte nos dedos: três e mais dois.' },
    { say: 'O que podemos comprar no mercado?', opts: [o('🛒🍎', true, 'frutas'), o('🛒🚗', false, 'um carro')], hint: 'No mercado tem comida e coisas de casa.' },
    { say: 'Conte as maçãs. Quantas maçãs?', show: '🍎🍎🍎🍎', opts: [o('3'), o('4', true), o('5')], hint: 'Um, dois, três, quatro.' },
  ],
  dentista: [
    { say: 'O dentista cuida de quê?', opts: [o('🦷', true, 'dos dentes'), o('👀', false, 'dos olhos')], hint: 'Ele deixa os dentinhos limpos e fortes.' },
    { say: 'Quando sentimos medo, o que ajuda?', opts: [o('🫧 Respirar fundo', true, 'Respirar fundo'), o('😡 Gritar', false, 'Gritar')], hint: 'Respirar devagar acalma o corpo.' },
    { say: 'Quantas vezes por dia escovamos os dentes? Escolha a melhor resposta.', opts: [o('0'), o('1'), o('3', true)], hint: 'Depois de comer, escovamos os dentes.' },
  ],
  noite: [
    { say: 'O que vemos no céu à noite?', opts: [o('🌙', true, 'a lua'), o('☀️', false, 'o sol')], hint: 'À noite o céu fica escuro, com lua e estrelas.' },
    { say: 'Conte as estrelas. Quantas estrelas?', show: '⭐⭐⭐⭐⭐', opts: [o('4'), o('5', true), o('6')], hint: 'Um, dois, três, quatro, cinco.' },
    { say: 'Para dormir, a luz fica...', opts: [o('💡 Apagada', true, 'Apagada'), o('✨ Muito acesa', false, 'Muito acesa')], hint: 'No escuro é mais fácil dormir.' },
  ],
  'dias-semana': [
    { say: 'Sábado tem aula?', opts: [o('😌 Não tem', true, 'Não tem'), o('🏫 Tem', false, 'Tem')], hint: 'No sábado a escola está fechada, para todo mundo descansar.' },
    { say: 'Quantos dias de escola tem na semana?', show: '🏫🏫🏫🏫🏫', opts: [o('4'), o('5', true), o('7')], hint: 'De segunda até sexta, são cinco dias.' },
    { say: 'Depois do domingo, qual dia vem?', opts: [o('🏫 Segunda', true, 'Segunda-feira'), o('😌 Sábado', false, 'Sábado')], hint: 'Depois do domingo a escola abre de novo.' },
  ],
  'fim-de-semana': [
    { say: 'No domingo tem aula?', opts: [o('😌 Não', true, 'Não'), o('🏫 Sim', false, 'Sim')], hint: 'No domingo a gente descansa.' },
    { say: 'No fim de semana, o que podemos fazer?', opts: [o('🪁 Brincar e passear', true, 'Brincar e passear'), o('🏫 Ir à escola', false, 'Ir à escola')], hint: 'Fim de semana é dia de descanso e de ficar com a família.' },
    { say: 'No domingo à noite, o que arrumamos?', opts: [o('🎒 A mochila', true, 'A mochila'), o('🛁 A banheira', false, 'A banheira')], hint: 'Amanhã é segunda-feira e tem escola.' },
  ],
  'titia-brincar': [
    { say: 'Na foto, o que a gente faz?', opts: [o('😁 Sorrir', true, 'Sorrir'), o('😠 Fazer careta brava', false, 'Careta brava')], hint: 'Sorrir deixa a foto bonita.' },
    { say: 'O que demos de presente para a titia?', opts: [o('🖍️ Um desenho', true, 'Um desenho'), o('🧦 Uma meia', false, 'Uma meia')], hint: 'Foi um desenho feito com carinho.' },
    { say: 'Quando dançamos com a titia, como nos sentimos?', opts: [o('😄 Alegres', true, 'Alegres'), o('😴 Com sono', false, 'Com sono')], hint: 'Dançar é divertido.' },
  ],
  'vovo-tarde': [
    { say: 'No jogo da memória, quem joga primeiro?', opts: [o('🤝 Cada um na sua vez', true, 'Cada um na sua vez'), o('🏃 Só eu', false, 'Só eu')], hint: 'Esperar a vez é legal.' },
    { say: 'O que a vovó usa para fazer tricô?', opts: [o('🧶 Lã', true, 'Lã'), o('🥕 Cenoura', false, 'Cenoura')], hint: 'A lã é macia.' },
    { say: 'No fim da tarde, o que damos na vovó?', opts: [o('🤗 Um abraço', true, 'Um abraço'), o('🙈 Nada', false, 'Nada')], hint: 'Um abraço mostra carinho.' },
  ],
  sentimentos: [
    { say: 'O seu amigo está triste. O que podemos perguntar?', opts: [o('🤗 Quer um abraço?', true, 'Quer um abraço?'), o('😛 Fazer careta', false, 'Fazer careta')], hint: 'Quando alguém está triste, a gente pode ajudar com carinho.' },
    { say: 'Qual carinha é de quem está feliz?', opts: [o('😀', true, 'Feliz'), o('😢', false, 'Triste'), o('😠', false, 'Brava')], hint: 'Quem está feliz sorri.' },
    { say: 'Quando estou agitado, o que me ajuda a acalmar?', opts: [o('🌸 Respirar devagar', true, 'Respirar devagar'), o('🏃 Correr gritando', false, 'Correr gritando')], hint: 'Cheira a flor, sopra a pena.' },
  ],
  'brincar-junto': [
    { say: 'Para começar a brincar, o que eu digo?', opts: [o('👋 Oi!', true, 'Oi'), o('🙈 Nada', false, 'Nada')], hint: 'Um oi começa a amizade.' },
    { say: 'O amigo está no balanço. O que eu faço?', opts: [o('⏳ Espero a minha vez', true, 'Espero a minha vez'), o('😠 Empurro', false, 'Empurro')], hint: 'Cada um espera a sua vez.' },
    { say: 'Depois de brincar juntos, o que eu falo?', opts: [o('🙏 Obrigado', true, 'Obrigado'), o('🤐 Nada', false, 'Nada')], hint: 'Agradecer deixa o amigo feliz.' },
  ],
  'pedir-ajuda': [
    { say: 'Eu não consigo pegar o brinquedo. O que eu faço?', opts: [o('🙋 Peço ajuda', true, 'Peço ajuda'), o('😭 Desisto e choro', false, 'Desisto e choro')], hint: 'Pedir ajuda é inteligente.' },
    { say: 'A quem eu posso pedir ajuda?', opts: [o('👩‍🏫 A um adulto de confiança', true, 'A um adulto de confiança'), o('🧸 Ao ursinho', false, 'Ao ursinho')], hint: 'Professora, mamãe, papai, vovó.' },
    { say: 'Quando alguém me ajuda, o que eu digo?', opts: [o('🙏 Obrigado', true, 'Obrigado'), o('🙅 Nada', false, 'Nada')], hint: 'Obrigado é uma palavra mágica.' },
  ],
  'ontem-hoje-amanha': [
    { say: 'Depois de hoje, qual dia vem?', opts: [o('⏩ Amanhã', true, 'Amanhã'), o('⏪ Ontem', false, 'Ontem')], hint: 'Amanhã é o dia que vem depois de hoje.' },
    { say: 'O que é ontem?', opts: [o('⏪ O dia que já passou', true, 'O dia que já passou'), o('⏩ O dia que vai chegar', false, 'O dia que vai chegar')], hint: 'Ontem já aconteceu.' },
    { say: 'Para o dia mudar, o que a gente faz?', opts: [o('😴 Dorme', true, 'Dorme'), o('🏃 Corre', false, 'Corre')], hint: 'Quando a gente dorme, o dia muda.' },
  ],
  'amigos-todos-os-jeitos': [
    { say: 'Como dizemos oi para quem é surdo?', opts: [o('🤟 Em Libras, com as mãos', true, 'Em Libras, com as mãos'), o('📣 Gritando', false, 'Gritando')], hint: 'Libras é a língua de sinais do Brasil.' },
    { say: 'Um amigo usa abafador de barulho. O que eu faço?', opts: [o('🤫 Falo baixinho', true, 'Falo baixinho'), o('📣 Grito perto dele', false, 'Grito perto dele')], hint: 'Barulho alto incomoda alguns amigos.' },
    { say: 'Quem usa cadeira de rodas pode brincar com a gente?', opts: [o('✅ Sim, todos podem', true, 'Sim, todos podem'), o('❌ Não', false, 'Não')], hint: 'Todo mundo pode brincar junto.' },
  ],
  lanche: [
    { say: 'Antes de comer, o que fazemos com as mãos?', opts: [o('🧼 Lavar', true, 'Lavar'), o('🙈 Nada', false, 'Nada')], hint: 'Com água e sabonete, as mãos ficam limpinhas.' },
    { say: 'Conte os pedaços de bolo. Quantos pedaços?', show: '🍰🍰🍰', opts: [o('2'), o('3', true), o('4')], hint: 'Um, dois, três.' },
    { say: 'Depois de receber o lanche, o que a gente fala?', opts: [o('🙏 Obrigado', true, 'Obrigado'), o('🤐 Nada', false, 'Nada')], hint: 'Obrigado é uma palavra mágica.' },
  ],
  licao: [
    { say: 'Quando temos uma dúvida na lição, o que fazemos?', opts: [o('🙋 Pedir ajuda', true, 'Pedir ajuda'), o('😠 Ficar bravo', false, 'Ficar bravo')], hint: 'Pedir ajuda é uma boa ideia.' },
    { say: 'Quantos lápis tem aqui?', show: '✏️✏️✏️✏️', opts: [o('3'), o('4', true), o('5')], hint: 'Um, dois, três, quatro.' },
    { say: 'Onde guardamos o caderno no final?', opts: [o('🎒 Na mochila', true, 'Na mochila'), o('🛁 Na banheira', false, 'Na banheira')], hint: 'A mochila carrega o material.' },
  ],
  jantar: [
    { say: 'Quem janta junto com você?', opts: [o('👨‍👩‍👧 A família', true, 'A família'), o('🚗 Um carro', false, 'Um carro')], hint: 'A família senta junto à mesa.' },
    { say: 'Quantos pratos tem na mesa?', show: '🍽️🍽️🍽️', opts: [o('2'), o('3', true), o('4')], hint: 'Um, dois, três.' },
    { say: 'No final do jantar, o que dizemos?', opts: [o('🙏 Obrigado', true, 'Obrigado'), o('🙅 Não gostei', false, 'Não gostei')], hint: 'Agradecer é muito educado.' },
  ],
  padaria: [
    { say: 'Na padaria, o que fazemos quando tem fila?', opts: [o('⏳ Esperar a vez', true, 'Esperar a vez'), o('🏃 Furar a fila', false, 'Furar a fila')], hint: 'Cada um espera a sua vez.' },
    { say: 'Qual destes é um pão?', opts: [o('🥖', true, 'pão'), o('🚲', false, 'bicicleta'), o('🧦', false, 'meia')], hint: 'O pão é gostoso e quentinho.' },
    { say: 'Dois pães mais um pão. Quantos pães?', show: '🥖🥖 + 🥖', opts: [o('2'), o('3', true), o('4')], hint: 'Junte todos e conte.' },
  ],
  cabeleireiro: [
    { say: 'O corte de cabelo dói?', opts: [o('🙂 Não dói', true, 'Não dói'), o('😭 Dói muito', false, 'Dói muito')], hint: 'A tesoura corta só o cabelo, e não dói.' },
    { say: 'O que ajuda a ficar paradinho?', opts: [o('🫧 Respirar devagar', true, 'Respirar devagar'), o('🤸 Pular', false, 'Pular')], hint: 'Respirar devagar acalma.' },
    { say: 'Qual destes é uma tesoura?', opts: [o('✂️', true, 'tesoura'), o('🍎', false, 'maçã'), o('📚', false, 'livros')], hint: 'A tesoura corta.' },
  ],
  festa: [
    { say: 'Na festa, o que cantamos para o aniversariante?', opts: [o('🎶 Parabéns', true, 'Parabéns'), o('😴 Boa noite', false, 'Boa noite')], hint: 'Parabéns pra você!' },
    { say: 'Quantos balões tem aqui?', show: '🎈🎈🎈🎈', opts: [o('3'), o('4', true), o('5')], hint: 'Um, dois, três, quatro.' },
    { say: 'O bolo ainda não chegou na sua vez. O que fazemos?', opts: [o('⏳ Esperar', true, 'Esperar'), o('😠 Pegar na hora', false, 'Pegar na hora')], hint: 'Esperar com calma é bom.' },
  ],
  biblioteca: [
    { say: 'Na biblioteca, como falamos?', opts: [o('🤫 Baixinho', true, 'Baixinho'), o('📣 Gritando', false, 'Gritando')], hint: 'Shhh, fale baixinho.' },
    { say: 'Conte os livros. Quantos livros?', show: '📕📗📘', opts: [o('2'), o('3', true), o('4')], hint: 'Um, dois, três.' },
    { say: 'Depois de ler, o que fazemos com o livro?', opts: [o('📚 Devolver', true, 'Devolver'), o('🗑️ Jogar fora', false, 'Jogar fora')], hint: 'O livro volta para a estante.' },
  ],
  'caminho-titia': [
    { say: 'O sinal de pedestres está vermelho. O que fazemos?', show: '🔴', opts: [o('✋ Esperar', true, 'Esperar'), o('🏃 Atravessar', false, 'Atravessar')], hint: 'Vermelho quer dizer pare.' },
    { say: 'Por onde atravessamos a rua?', opts: [o('🦓 Pela faixa', true, 'Pela faixa'), o('🚗 Entre os carros', false, 'Entre os carros')], hint: 'A faixa listrada é o lugar seguro.' },
    { say: 'Quando chegamos na casa de alguém, o que fazemos?', opts: [o('🔔 Tocar a campainha', true, 'Tocar a campainha'), o('🚪 Entrar correndo', false, 'Entrar correndo')], hint: 'Primeiro avisamos que chegamos.' },
  ],
  'casa-titia': [
    { say: 'Quando encontramos a titia, o que falamos?', opts: [o('👋 Oi, titia', true, 'Oi, titia'), o('🙈 Nada', false, 'Nada')], hint: 'Um oi deixa todo mundo feliz.' },
    { say: 'Onde deixamos os sapatos na casa da titia?', opts: [o('👟 Na sapateira', true, 'Na sapateira'), o('🍰 Na mesa', false, 'Na mesa')], hint: 'A sapateira guarda os sapatos.' },
    { say: 'Quando brincamos com a prima, o que fazemos?', opts: [o('🤝 Um de cada vez', true, 'Um de cada vez'), o('😠 Só eu', false, 'Só eu')], hint: 'Dividir é mais divertido.' },
  ],
  'volta-titia': [
    { say: 'Ao ir embora, o que falamos para a titia?', opts: [o('👋 Tchau e obrigado', true, 'Tchau e obrigado'), o('🙈 Nada', false, 'Nada')], hint: 'Agradecer e dar tchau é gentil.' },
    { say: 'O que colocamos no carro?', opts: [o('🔒 O cinto', true, 'O cinto'), o('🧸 O ursinho', false, 'O ursinho')], hint: 'O cinto protege a gente.' },
    { say: 'Conte as rodas do carro. Quantas rodas?', show: '🛞🛞🛞🛞', opts: [o('3'), o('4', true), o('5')], hint: 'Um, dois, três, quatro.' },
  ],
  'caminho-vovo': [
    { say: 'Como atravessamos o riacho?', opts: [o('🌉 Pela ponte', true, 'Pela ponte'), o('🌊 Pela água', false, 'Pela água')], hint: 'A ponte é o lugar seguro.' },
    { say: 'Conte os patinhos. Quantos patinhos?', show: '🦆🦆🦆', opts: [o('2'), o('3', true), o('4')], hint: 'Um, dois, três.' },
    { say: 'Depois de passar pelo portão, o que fazemos?', opts: [o('🚪 Fechar o portão', true, 'Fechar o portão'), o('🏃 Deixar aberto', false, 'Deixar aberto')], hint: 'O portão fechado protege os bichinhos.' },
  ],
  'casa-vovo': [
    { say: 'O que pedimos para a vovó quando chegamos?', opts: [o('🙏 A bênção', true, 'A bênção'), o('🍬 Doce', false, 'Doce')], hint: 'Bênção, vovó!' },
    { say: 'Para fazer o bolo, o que usamos?', opts: [o('🥚 Ovos', true, 'Ovos'), o('🧦 Meias', false, 'Meias')], hint: 'Ovos, farinha e açúcar.' },
    { say: 'O bolo está no forno. O que fazemos?', opts: [o('⏳ Esperar', true, 'Esperar'), o('🔥 Abrir o forno', false, 'Abrir o forno')], hint: 'O forno é quente. Esperamos o cheirinho.' },
  ],
  'jardim-vovo': [
    { say: 'O que as galinhas comem?', opts: [o('🌽 Milho', true, 'Milho'), o('🍕 Pizza', false, 'Pizza')], hint: 'As galinhas gostam de milho.' },
    { say: 'O que as plantas precisam para crescer?', opts: [o('💧 Água', true, 'Água'), o('🍬 Bala', false, 'Bala')], hint: 'A água e o sol ajudam.' },
    { say: 'Conte as maçãs na árvore. Quantas maçãs?', show: '🍎🍎🍎🍎🍎', opts: [o('4'), o('5', true), o('6')], hint: 'Um, dois, três, quatro, cinco.' },
  ],
};

/** Letras diferentes da inicial, para as opções erradas */
const ALPHA = 'ABCDEFGHIJLMNOPRSTUV';

export function questionsFor(levelId: string, name: string): Question[] {
  const initial = (name.trim()[0] ?? 'A').toUpperCase();
  const wrong = [...ALPHA].filter((c) => c !== initial);
  const k = initial.charCodeAt(0) % (wrong.length - 2);
  return (BANK[levelId] ?? []).map((q) =>
    q.opts.length
      ? q
      : {
          ...q,
          show: q.show?.replace('{inicial}', initial),
          opts: [o(initial, true, initial), o(wrong[k]), o(wrong[k + 2])],
        }
  );
}