import type { Sfx } from './audio.service';

/**
 * Cenas engraçadas SEM piada de palavras: são historinhas visuais bem curtas, com bichinhos fazendo
 * coisas bobas (e sempre gentis, sem susto). Cada cena é narrada em frases curtas e literais e
 * tem os sons dos bichinhos, para a criança entender e rir só de olhar.
 *
 * Posições são em % do palco (x: 0 = esquerda, 100 = direita; y: 0 = topo, 100 = chão).
 */
export interface Actor {
  id: string;
  emoji: string;
  x: number;
  y: number;
  s?: number; // tamanho (1 = normal)
  r?: number; // giro em graus
  o?: number; // 0 = escondido, 1 = visível
  flip?: boolean; // espelhar para olhar para o outro lado
}

export type Move = 'bounce' | 'shake' | 'spin' | 'wobble' | 'grow';

export interface Beat {
  at: number; // milissegundos desde o início
  say?: string;
  sfx?: Sfx;
  set?: Record<string, Partial<Actor>>;
  fx?: Record<string, Move>;
  dur?: number; // duração do movimento (ms)
}

export interface FunnyScene {
  id: string;
  title: string;
  icon: string;
  sky: string; // fundo do céu
  actors: Actor[];
  beats: Beat[];
  end: number; // fim da cena (ms)
}

const SKY = 'linear-gradient(#bae6fd, #e0f2fe)';
const NIGHT = 'linear-gradient(#312e81, #6366f1)';

export const FUNNY_SCENES: FunnyScene[] = [
  {
    id: 'pato', title: 'O pato de botas', icon: '🦆', sky: SKY, end: 12500,
    actors: [
      { id: 'duck', emoji: '🦆', x: -12, y: 70, flip: true },
      { id: 'boots', emoji: '👢', x: 28, y: 80, o: 0, s: 0.6 },
      { id: 'puddle', emoji: '💧', x: 68, y: 84, s: 2.2 },
      { id: 'drops', emoji: '💦', x: 68, y: 66, o: 0, s: 1.4 },
    ],
    beats: [
      { at: 300, say: 'Olha o pato.', set: { duck: { x: 26 } }, fx: { duck: 'bounce' } },
      { at: 2600, say: 'O pato calça as botas.', sfx: 'pop', set: { boots: { o: 1, x: 27 } }, fx: { duck: 'wobble' } },
      { at: 5000, say: 'O pato anda até a poça.', sfx: 'quack', set: { duck: { x: 62 }, boots: { x: 62 } }, fx: { duck: 'bounce' }, dur: 1600 },
      { at: 7600, say: 'Splash! O pato pula na poça.', sfx: 'splash', set: { duck: { y: 60 }, boots: { y: 70 }, drops: { o: 1 } }, fx: { duck: 'spin' } },
      { at: 9400, say: 'O pato ri. Quá, quá!', sfx: 'quack', set: { duck: { y: 70 }, boots: { y: 80 }, drops: { o: 0 } }, fx: { duck: 'bounce' } },
    ],
  },
  {
    id: 'gato', title: 'O gato e a bola', icon: '🐱', sky: SKY, end: 12500,
    actors: [
      { id: 'cat', emoji: '🐱', x: 18, y: 72 },
      { id: 'ball', emoji: '⚽', x: 88, y: 80 },
    ],
    beats: [
      { at: 300, say: 'O gato vê uma bola.', fx: { cat: 'wobble' } },
      { at: 2400, say: 'A bola rola.', sfx: 'whoosh', set: { ball: { x: 58, r: -360 } }, dur: 1600 },
      { at: 4800, say: 'O gato pula na bola.', sfx: 'boing', set: { cat: { x: 56, y: 56 } }, fx: { cat: 'bounce' } },
      { at: 6800, say: 'A bola rola, e o gato escorrega.', sfx: 'slide', set: { cat: { x: 80, y: 74, r: 360 }, ball: { x: 92, r: -720 } }, dur: 1500 },
      { at: 9000, say: 'O gato está feliz.', sfx: 'giggle', set: { cat: { emoji: '😸', r: 0 } }, fx: { cat: 'bounce' } },
    ],
  },
  {
    id: 'elefante', title: 'O elefante e os balões', icon: '🐘', sky: SKY, end: 13000,
    actors: [
      { id: 'ele', emoji: '🐘', x: 40, y: 68, s: 1.3 },
      { id: 'bal', emoji: '🎈', x: 52, y: 48, o: 0, s: 0.5 },
      { id: 'bal2', emoji: '🎈', x: 28, y: 48, o: 0, s: 0.5 },
    ],
    beats: [
      { at: 300, say: 'O elefante tem dois balões.', sfx: 'pop', set: { bal: { o: 1, s: 1.4 }, bal2: { o: 1, s: 1.4 } }, fx: { bal: 'grow', bal2: 'grow' } },
      { at: 3000, say: 'Os balões sobem, e o elefante sobe junto.', sfx: 'whoosh', set: { ele: { y: 26 }, bal: { y: 4 }, bal2: { y: 4 } }, dur: 2200 },
      { at: 6200, say: 'O elefante balança no céu.', sfx: 'giggle', fx: { ele: 'wobble' } },
      { at: 8200, say: 'Ele desce devagarinho.', set: { ele: { y: 68 }, bal: { y: 46 }, bal2: { y: 46 } }, dur: 2400 },
      { at: 10800, say: 'Tum! O elefante chegou no chão.', sfx: 'boing', fx: { ele: 'bounce' } },
    ],
  },
  {
    id: 'cachorro', title: 'O cachorro e o chapéu', icon: '🐶', sky: SKY, end: 13500,
    actors: [
      { id: 'dog', emoji: '🐶', x: 32, y: 72, s: 1.2 },
      { id: 'hat', emoji: '🎩', x: 32, y: -20, o: 1, s: 0.9 },
    ],
    beats: [
      { at: 300, say: 'O chapéu cai do céu.', sfx: 'whoosh', set: { hat: { y: 52 } }, dur: 1200 },
      { at: 2600, say: 'O cachorro usa o chapéu.', sfx: 'bark', fx: { dog: 'bounce' } },
      { at: 4800, say: 'O cachorro balança a cabeça.', set: { hat: { y: 44, r: 40 } }, fx: { dog: 'shake' } },
      { at: 6600, say: 'O chapéu voa para longe.', sfx: 'whoosh', set: { hat: { x: 78, y: 74, r: 720 } }, dur: 1400 },
      { at: 8800, say: 'O cachorro corre atrás.', sfx: 'bark', set: { dog: { x: 74 } }, fx: { dog: 'bounce' }, dur: 1600 },
      { at: 11000, say: 'Ele pegou! O cachorro está feliz.', sfx: 'giggle', set: { hat: { x: 74, y: 52, r: 0 } }, fx: { dog: 'bounce' } },
    ],
  },
  {
    id: 'vaca', title: 'A vaca e a lua', icon: '🐄', sky: NIGHT, end: 12500,
    actors: [
      { id: 'cow', emoji: '🐄', x: 25, y: 72, s: 1.2 },
      { id: 'moon', emoji: '🌙', x: 72, y: 14, s: 1.6 },
      { id: 'st1', emoji: '⭐', x: 15, y: 16, o: 0.4 },
      { id: 'st2', emoji: '⭐', x: 90, y: 40, o: 0.4, s: 0.7 },
    ],
    beats: [
      { at: 300, say: 'A vaca olha para a lua.', fx: { cow: 'wobble', moon: 'grow' } },
      { at: 2600, say: 'A vaca pula bem alto.', sfx: 'boing', set: { cow: { x: 50, y: 40 } }, fx: { cow: 'spin' }, dur: 1400 },
      { at: 4800, say: 'Ela chega pertinho da lua.', sfx: 'sparkle', set: { cow: { x: 68, y: 22 }, st1: { o: 1 }, st2: { o: 1 } }, dur: 1400 },
      { at: 7200, say: 'E desce devagar.', set: { cow: { x: 40, y: 72 } }, dur: 2200 },
      { at: 9800, say: 'Muuu! A vaca está feliz.', sfx: 'giggle', fx: { cow: 'bounce' } },
    ],
  },
  {
    id: 'macaco', title: 'O macaco e a banana', icon: '🐒', sky: SKY, end: 13500,
    actors: [
      { id: 'mk', emoji: '🐒', x: 20, y: 72, s: 1.2 },
      { id: 'ban', emoji: '🍌', x: 32, y: 66, s: 0.9 },
      { id: 'peel', emoji: '🍌', x: 52, y: 84, o: 0, s: 0.8, r: 100 },
      { id: 'hay', emoji: '🧺', x: 86, y: 80, s: 1.3 },
    ],
    beats: [
      { at: 300, say: 'O macaco tem uma banana.', fx: { mk: 'bounce' } },
      { at: 2600, say: 'Ele joga a casca no chão.', sfx: 'pop', set: { ban: { o: 0 }, peel: { o: 1 } }, fx: { mk: 'wobble' } },
      { at: 4800, say: 'O macaco anda... e pisa na casca.', set: { mk: { x: 52 } }, dur: 1600 },
      { at: 7000, say: 'Ui! Ele escorrega.', sfx: 'slide', set: { mk: { x: 84, y: 70, r: 720 } }, dur: 1500 },
      { at: 9200, say: 'Ele cai na cesta macia.', sfx: 'boing', set: { mk: { y: 76, r: 0 } }, fx: { hay: 'wobble' } },
      { at: 11000, say: 'O macaco ri. Hi, hi, hi!', sfx: 'giggle', set: { mk: { emoji: '🐵' } }, fx: { mk: 'bounce' } },
    ],
  },
  {
    id: 'sapo', title: 'O sapo nas folhas', icon: '🐸', sky: SKY, end: 13500,
    actors: [
      { id: 'water', emoji: '🌊', x: 50, y: 86, s: 5, o: 0.6 },
      { id: 'l1', emoji: '🪷', x: 18, y: 80, s: 1.2 },
      { id: 'l2', emoji: '🪷', x: 42, y: 80, s: 1.2 },
      { id: 'l3', emoji: '🪷', x: 66, y: 80, s: 1.2 },
      { id: 'frog', emoji: '🐸', x: 18, y: 66, s: 1.1 },
      { id: 'leaf', emoji: '🍃', x: 90, y: 40, o: 0, s: 0.8 },
    ],
    beats: [
      { at: 300, say: 'O sapo pula na primeira folha.', sfx: 'boing', fx: { frog: 'bounce' } },
      { at: 2400, say: 'Pula na segunda.', sfx: 'boing', set: { frog: { x: 42 } }, fx: { frog: 'bounce' } },
      { at: 4500, say: 'Pula na terceira.', sfx: 'boing', set: { frog: { x: 66 } }, fx: { frog: 'bounce' } },
      { at: 6700, say: 'Splash! O sapo cai na água.', sfx: 'splash', set: { frog: { x: 86, y: 78 } }, fx: { frog: 'spin' } },
      { at: 8800, say: 'Ele sai da água com uma folha na cabeça.', sfx: 'pop', set: { frog: { y: 66 }, leaf: { o: 1, x: 86, y: 52 } } },
      { at: 10800, say: 'Croac! O sapo está feliz.', sfx: 'giggle', fx: { frog: 'bounce', leaf: 'wobble' } },
    ],
  },
  {
    id: 'robo', title: 'O robô dançarino', icon: '🤖', sky: NIGHT, end: 13000,
    actors: [
      { id: 'bot', emoji: '🤖', x: 50, y: 70, s: 1.5 },
      { id: 'n1', emoji: '🎵', x: 28, y: 40, o: 0 },
      { id: 'n2', emoji: '🎶', x: 72, y: 36, o: 0 },
      { id: 'n3', emoji: '✨', x: 50, y: 22, o: 0, s: 1.3 },
    ],
    beats: [
      { at: 300, say: 'O robô começa a música.', sfx: 'chime', set: { n1: { o: 1 }, n2: { o: 1 } } },
      { at: 2400, say: 'O robô balança de um lado.', sfx: 'chime', fx: { bot: 'shake' } },
      { at: 4400, say: 'E do outro lado.', sfx: 'chime', set: { bot: { x: 60 } }, fx: { bot: 'wobble' } },
      { at: 6400, say: 'O robô gira e gira.', sfx: 'whoosh', set: { bot: { x: 40 } }, fx: { bot: 'spin' }, dur: 1400 },
      { at: 8800, say: 'Ele faz uma reverência. Tchan!', sfx: 'fanfare', set: { bot: { x: 50, y: 74 }, n3: { o: 1 } }, fx: { bot: 'bounce' } },
    ],
  },
  {
    id: 'porco', title: 'O porquinho no banho', icon: '🐷', sky: SKY, end: 15000,
    actors: [
      { id: 'pig', emoji: '🐷', x: 14, y: 72, s: 1.3 },
      { id: 'mud', emoji: '🟫', x: 50, y: 86, s: 3 },
      { id: 'drops', emoji: '🟤', x: 52, y: 62, o: 0, s: 1 },
      { id: 'foam', emoji: '🫧', x: 52, y: 58, o: 0, s: 1.6 },
      { id: 'soap', emoji: '🧼', x: 80, y: 82, s: 1 },
      { id: 'sp', emoji: '✨', x: 50, y: 50, o: 0, s: 1.5 },
    ],
    beats: [
      { at: 300, say: 'O porquinho vê a lama.', fx: { pig: 'wobble' } },
      { at: 2400, say: 'Ele pula na lama.', sfx: 'splash', set: { pig: { x: 50, y: 62 }, drops: { o: 1 } }, fx: { pig: 'bounce' }, dur: 1300 },
      { at: 4600, say: 'O porquinho ficou sujinho.', sfx: 'giggle', set: { pig: { y: 72 }, drops: { o: 0 } }, fx: { pig: 'wobble' } },
      { at: 6800, say: 'É hora do banho! Sabonete e bolhas.', sfx: 'pop', set: { soap: { x: 58, y: 70 }, foam: { o: 1 } }, fx: { foam: 'grow' } },
      { at: 9200, say: 'O porquinho esfrega, esfrega, esfrega.', sfx: 'scrub', fx: { pig: 'shake' } },
      { at: 11600, say: 'Limpinho e cheiroso!', sfx: 'sparkle', set: { foam: { o: 0 }, mud: { o: 0.2 }, sp: { o: 1 } }, fx: { pig: 'bounce' } },
    ],
  },
  {
    id: 'galinha', title: 'A galinha e os pintinhos', icon: '🐔', sky: SKY, end: 14000,
    actors: [
      { id: 'hen', emoji: '🐔', x: -10, y: 72, s: 1.3, flip: true },
      { id: 'c1', emoji: '🐥', x: -20, y: 78, flip: true },
      { id: 'c2', emoji: '🐥', x: -28, y: 78, flip: true },
      { id: 'c3', emoji: '🐥', x: -36, y: 78, flip: true },
    ],
    beats: [
      { at: 300, say: 'A galinha passeia com os pintinhos.', sfx: 'cluck', set: { hen: { x: 70 }, c1: { x: 58 }, c2: { x: 46 }, c3: { x: 34 } }, fx: { hen: 'bounce', c1: 'bounce', c2: 'bounce' }, dur: 3600 },
      { at: 4600, say: 'O último pintinho para para olhar uma flor.', set: { c3: { x: 34 } }, fx: { c3: 'wobble' } },
      { at: 6600, say: 'A galinha chama: có, có, có!', sfx: 'cluck', fx: { hen: 'shake' } },
      { at: 8400, say: 'O pintinho corre para alcançar.', sfx: 'cluck', set: { c3: { x: 38 } }, fx: { c3: 'bounce' }, dur: 1200 },
      { at: 10400, say: 'Agora estão todos juntos!', sfx: 'giggle', set: { hen: { x: 78 }, c1: { x: 66 }, c2: { x: 54 }, c3: { x: 42 } }, fx: { hen: 'bounce' }, dur: 1400 },
    ],
  },
  {
    id: 'urso', title: 'O urso e o mel', icon: '🐻', sky: SKY, end: 13500,
    actors: [
      { id: 'bear', emoji: '🐻', x: 16, y: 70, s: 1.4 },
      { id: 'honey', emoji: '🍯', x: 70, y: 80, s: 1.1 },
    ],
    beats: [
      { at: 300, say: 'O urso sente o cheiro de mel.', fx: { bear: 'wobble' } },
      { at: 2400, say: 'Ele anda até o pote.', set: { bear: { x: 56 } }, fx: { bear: 'bounce' }, dur: 1800 },
      { at: 4800, say: 'Nham, nham, nham!', sfx: 'munch', fx: { bear: 'shake' }, set: { honey: { s: 0.7 } } },
      { at: 6600, say: 'A barriga do urso fica redonda.', sfx: 'pop', set: { bear: { s: 1.8 }, honey: { o: 0.3 } }, fx: { bear: 'grow' } },
      { at: 8600, say: 'O urso bate na barriga. Que gostoso!', sfx: 'giggle', fx: { bear: 'bounce' } },
    ],
  },
  {
    id: 'corrida', title: 'A corrida do caracol', icon: '🐌', sky: SKY, end: 15000,
    actors: [
      { id: 'rab', emoji: '🐇', x: 8, y: 74, s: 1.2 },
      { id: 'sn', emoji: '🐌', x: 8, y: 84, s: 1.1 },
      { id: 'zz', emoji: '💤', x: 50, y: 48, o: 0, s: 1.2 },
      { id: 'flag', emoji: '🏁', x: 92, y: 70, s: 1.3 },
    ],
    beats: [
      { at: 300, say: 'O coelho e o caracol vão correr.', sfx: 'chime' },
      { at: 2400, say: 'O coelho corre muito rápido.', sfx: 'whoosh', set: { rab: { x: 50 } }, fx: { rab: 'bounce' }, dur: 1200 },
      { at: 4400, say: 'O coelho está cansado. Ele tira uma soneca.', sfx: 'pop', set: { zz: { o: 1 }, rab: { emoji: '😴' } } },
      { at: 6600, say: 'O caracol vai devagarinho, devagarinho.', set: { sn: { x: 80 } }, dur: 5000 },
      { at: 11800, say: 'O caracol chegou primeiro!', sfx: 'fanfare', set: { sn: { x: 90 }, zz: { o: 0 }, rab: { emoji: '😲', y: 66 } }, fx: { sn: 'bounce', rab: 'shake' } },
    ],
  },
];
