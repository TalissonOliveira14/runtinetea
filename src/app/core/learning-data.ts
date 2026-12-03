/**
 * Currículo educativo do jogo: letras e leitura, números, cognição e emoções.
 *
 * Cada HABILIDADE tem 5 NÍVEIS em ordem didática (do mais simples ao mais difícil) e uma idade de
 * referência por nível (`ageForLevel`). As idades seguem a ordem de aprendizagem da BNCC (Educação
 * Infantil 4–5 anos e alfabetização no 1º e 2º anos do Fundamental) e da pesquisa de prontidão
 * (veja docs/CIENCIA-EDUCACAO.md). São REFERÊNCIAS para adaptar o jogo, nunca um diagnóstico.
 */
import { Question } from './quiz-bank';

export type Domain = 'pt' | 'num' | 'cog' | 'soc';

export interface SkillDef {
  id: string;
  domain: Domain;
  name: string;
  icon: string;
  /** só aparece a partir desta idade */
  minAge: number;
  /** idade (em anos) em que se espera chegar em cada nível 1..5 */
  ageForLevel: [number, number, number, number, number];
  /** o que cada nível treina (aparece no relatório) */
  levels: [string, string, string, string, string];
}

export const DOMAINS: Record<Domain, { name: string; icon: string; bncc: string }> = {
  pt: { name: 'Português: letras e leitura', icon: '🔤', bncc: 'Escuta, fala, pensamento e imaginação' },
  num: { name: 'Números e quantidades', icon: '🔢', bncc: 'Espaços, tempos, quantidades, relações e transformações' },
  cog: { name: 'Cognição: memória, atenção e lógica', icon: '🧠', bncc: 'Espaços, tempos, quantidades, relações e transformações' },
  soc: { name: 'Emoções e convivência', icon: '💛', bncc: 'O eu, o outro e o nós' },
};

export const SKILLS: SkillDef[] = [
  { id: 'pt.letras', domain: 'pt', name: 'Reconhecer letras', icon: '🅰️', minAge: 3, ageForLevel: [3, 4, 5, 6, 7],
    levels: ['Achar a vogal igual', 'Nome das vogais', 'Nome das consoantes', 'Alfabeto todo e minúsculas', 'Letras parecidas (b/d, p/q, m/n)'] },
  { id: 'pt.som', domain: 'pt', name: 'Sons das palavras', icon: '👂', minAge: 3, ageForLevel: [3.5, 4.5, 5, 6, 7],
    levels: ['Letra inicial da palavra', 'Rimas', 'Contar sílabas', 'Primeira sílaba', 'Letra final'] },
  { id: 'pt.palavras', domain: 'pt', name: 'Ler palavras e frases', icon: '📖', minAge: 4, ageForLevel: [4.5, 5.5, 6, 7, 8],
    levels: ['Figura e palavra', 'Completar a letra que falta', 'Juntar sílabas', 'Ler palavra e achar a figura', 'Ler frases curtas'] },
  { id: 'num.contar', domain: 'num', name: 'Contar', icon: '🔢', minAge: 3, ageForLevel: [3, 4, 5, 6, 7],
    levels: ['Contar até 3', 'Contar até 5', 'Contar até 10', 'Contar até 20', 'Antes, depois e de 2 em 2'] },
  { id: 'num.simbolo', domain: 'num', name: 'Conhecer os números', icon: '5️⃣', minAge: 4, ageForLevel: [4, 5, 6, 7, 8],
    levels: ['Número e quantidade (1 a 5)', 'Número e quantidade (1 a 10)', 'O que vem antes e depois', 'Maior e menor', 'Completar sequências'] },
  { id: 'num.operacoes', domain: 'num', name: 'Juntar e tirar', icon: '➕', minAge: 4, ageForLevel: [4.5, 5.5, 6.5, 7.5, 9],
    levels: ['Juntar até 5 com figuras', 'Tirar com figuras', 'Somar até 10', 'Subtrair até 10', 'Até 20 e grupos iguais'] },
  { id: 'cog.memoria', domain: 'cog', name: 'Memória', icon: '🧩', minAge: 3, ageForLevel: [3, 4, 5, 7, 9],
    levels: ['Lembrar 2 figuras', 'Lembrar 3 figuras', 'Lembrar 4 figuras', 'Lembrar 5 figuras', 'Lembrar 6 figuras e a ordem'] },
  { id: 'cog.padrao', domain: 'cog', name: 'Padrões e lógica', icon: '🔷', minAge: 3, ageForLevel: [3.5, 4.5, 5.5, 7, 8.5],
    levels: ['Padrão AB', 'Padrões AAB e ABC', 'Padrões ABB e ABCABC', 'Sequências de números', 'Padrões longos e AABB'] },
  { id: 'cog.categoria', domain: 'cog', name: 'Classificar', icon: '🗂️', minAge: 3, ageForLevel: [3, 4, 5, 6.5, 8],
    levels: ['O que combina', 'O que não combina', 'Características (voa, nada...)', 'Para que serve', 'Duas características ao mesmo tempo'] },
  { id: 'cog.atencao', domain: 'cog', name: 'Atenção', icon: '🔍', minAge: 3, ageForLevel: [3, 4, 5.5, 7, 8.5],
    levels: ['Achar o diferente (poucos)', 'Achar o diferente (muitos)', 'Contar entre distratores', 'Diferenças pequenas', 'Contar com muitos distratores'] },
  { id: 'cog.sequencia', domain: 'cog', name: 'Ordem e planejamento', icon: '📋', minAge: 3, ageForLevel: [3, 4, 5, 6.5, 8],
    levels: ['O que faço primeiro', 'O que vem depois', 'O que faço por último', 'O que vem antes', 'O que vem no meio'] },
  { id: 'soc.emocao', domain: 'soc', name: 'Emoções', icon: '😊', minAge: 3, ageForLevel: [3, 4.5, 6, 7.5, 9],
    levels: ['Reconhecer a carinha', 'Emoção numa situação', 'O que ajuda a se acalmar', 'Sentir com o outro', 'Entender emoções misturadas'] },
];

export const SKILL_BY_ID: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

/** Em que nível uma criança dessa idade costuma estar (0 = ainda não chegou no nível 1) */
export function expectedLevel(s: SkillDef, age: number): number {
  return s.ageForLevel.filter((a) => age >= a).length;
}

// ------------------------------------------------------------------ utilidades
export type Rng = () => number;
const pick = <T>(a: T[], r: Rng): T => a[Math.floor(r() * a.length)];
function shuffle<T>(a: T[], r: Rng): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
const o = (label: string, correct = false, read?: string) => ({ label, correct, read });

export interface Ctx {
  roomId: string;
  name: string;
  r: Rng;
  /** multiplicador do tempo de memorização (adaptações) */
  memMul: number;
  /** passos da rotina que acabou de ser jogada */
  steps: { icon: string; label: string }[];
}

const LETTER_NAME: Record<string, string> = {
  A: 'á', B: 'bê', C: 'cê', D: 'dê', E: 'é', F: 'éfe', G: 'gê', H: 'agá', I: 'i', J: 'jota', K: 'cá', L: 'éle', M: 'ême',
  N: 'ene', O: 'ó', P: 'pê', Q: 'quê', R: 'érre', S: 'ésse', T: 'tê', U: 'u', V: 'vê', W: 'dáblio', X: 'xis', Y: 'ípsilon', Z: 'zê',
};
export const letterRead = (c: string) => LETTER_NAME[c.toUpperCase()] ?? c;
export const NUM_NAMES = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove', 'vinte'];
const VOWELS = ['A', 'E', 'I', 'O', 'U'];
const COMMON = ['B', 'C', 'D', 'F', 'L', 'M', 'P', 'S', 'T'];
const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

// ------------------------------------------------------------------ palavras
interface Word {
  w: string;
  e: string;
  s: string[];
  rooms?: string[];
}
const W = (w: string, e: string, s: string, rooms?: string[]): Word => ({ w, e, s: s.split('-'), rooms });
const WORDS: Word[] = [
  W('GATO', '🐱', 'GA-TO'), W('PATO', '🦆', 'PA-TO', ['jardim-vovo']), W('SAPO', '🐸', 'SA-PO'), W('BOLA', '⚽', 'BO-LA', ['recreio']),
  W('CASA', '🏠', 'CA-SA', ['sala']), W('LUA', '🌙', 'LU-A', ['noite']), W('SOL', '☀️', 'SOL', ['quarto']), W('FLOR', '🌸', 'FLOR', ['jardim-vovo']),
  W('UVA', '🍇', 'U-VA', ['cozinha', 'mercado']), W('BOLO', '🎂', 'BO-LO', ['festa', 'padaria', 'casa-vovo', 'lanche']), W('MALA', '🧳', 'MA-LA'),
  W('PEIXE', '🐟', 'PEI-XE'), W('URSO', '🐻', 'UR-SO', ['quarto']), W('VACA', '🐮', 'VA-CA', ['jardim-vovo']), W('LEITE', '🥛', 'LEI-TE', ['cozinha', 'mercado', 'lanche']),
  W('PÃO', '🍞', 'PÃO', ['padaria', 'cozinha', 'lanche']), W('MAÇÃ', '🍎', 'MA-ÇÃ', ['cozinha', 'mercado', 'lanche']), W('BANANA', '🍌', 'BA-NA-NA', ['cozinha', 'mercado']),
  W('SAPATO', '👟', 'SA-PA-TO', ['quarto', 'casa-titia']), W('CAMA', '🛏️', 'CA-MA', ['quarto', 'noite']), W('ESTRELA', '⭐', 'ES-TRE-LA', ['noite']),
  W('CARRO', '🚗', 'CAR-RO', ['rua', 'volta-titia']), W('TREM', '🚆', 'TREM', ['rua']), W('AVIÃO', '✈️', 'A-VI-ÃO'), W('LIVRO', '📚', 'LI-VRO', ['escola', 'biblioteca', 'licao']),
  W('LÁPIS', '✏️', 'LÁ-PIS', ['escola', 'licao']), W('DENTE', '🦷', 'DEN-TE', ['banheiro', 'dentista']), W('SABÃO', '🧼', 'SA-BÃO', ['banheiro']),
  W('RATO', '🐭', 'RA-TO'), W('CADEIRA', '🪑', 'CA-DEI-RA', ['sala']), W('PORTA', '🚪', 'POR-TA', ['casa-titia', 'casa-vovo']), W('CHAVE', '🔑', 'CHA-VE'),
  W('RELÓGIO', '⏰', 'RE-LÓ-GIO', ['dias-semana', 'ontem-hoje-amanha']), W('TESOURA', '✂️', 'TE-SOU-RA', ['cabeleireiro']), W('BALÃO', '🎈', 'BA-LÃO', ['festa']),
  W('SORVETE', '🍦', 'SOR-VE-TE', ['festa']), W('OVO', '🥚', 'O-VO', ['cozinha', 'casa-vovo']), W('QUEIJO', '🧀', 'QUEI-JO', ['mercado', 'cozinha']),
  W('CENOURA', '🥕', 'CE-NOU-RA', ['cozinha', 'mercado']), W('TOMATE', '🍅', 'TO-MA-TE', ['cozinha', 'mercado']), W('MILHO', '🌽', 'MI-LHO', ['jardim-vovo']),
  W('GALINHA', '🐔', 'GA-LI-NHA', ['jardim-vovo']), W('CAVALO', '🐴', 'CA-VA-LO'), W('MACACO', '🐵', 'MA-CA-CO'), W('COELHO', '🐰', 'CO-E-LHO'),
  W('CACHORRO', '🐶', 'CA-CHOR-RO'), W('ÁRVORE', '🌳', 'ÁR-VO-RE', ['jardim-vovo']), W('NUVEM', '☁️', 'NU-VEM'), W('CHUVA', '🌧️', 'CHU-VA'),
  W('BICICLETA', '🚲', 'BI-CI-CLE-TA', ['recreio']), W('ÔNIBUS', '🚌', 'Ô-NI-BUS', ['rua']), W('SINAL', '🚦', 'SI-NAL', ['rua']), W('ESCOLA', '🏫', 'ES-CO-LA', ['escola']),
  W('MOCHILA', '🎒', 'MO-CHI-LA', ['escola', 'licao']), W('PIPOCA', '🍿', 'PI-PO-CA', ['festa']), W('MEIA', '🧦', 'MEI-A', ['quarto']), W('CAMISA', '👕', 'CA-MI-SA', ['quarto']),
  W('BOTA', '🥾', 'BO-TA'), W('FOGO', '🔥', 'FO-GO'), W('ÁGUA', '💧', 'Á-GUA', ['banheiro', 'jardim-vovo']), W('MÃO', '✋', 'MÃO', ['banheiro']), W('BEBÊ', '👶', 'BE-BÊ'),
  W('FADA', '🧚', 'FA-DA'), W('CASTELO', '🏰', 'CAS-TE-LO'), W('BALA', '🍬', 'BA-LA'), W('JOGO', '🎮', 'JO-GO'), W('RUA', '🛣️', 'RU-A', ['rua']),
  W('CÃO', '🐕', 'CÃO'), W('LEÃO', '🦁', 'LE-ÃO'),
];
const wordsFor = (ctx: Ctx, min = 1, max = 9, minSyl = 1): Word[] => {
  const ok = WORDS.filter((x) => x.w.length >= min && x.w.length <= max && x.s.length >= minSyl);
  const themed = ok.filter((x) => x.rooms?.includes(ctx.roomId));
  return themed.length && ctx.r() < 0.7 ? themed : ok;
};
const RHYMES: string[][] = [['GATO', 'PATO', 'RATO'], ['MÃO', 'PÃO', 'CÃO'], ['BALÃO', 'SABÃO', 'LEÃO'], ['LUA', 'RUA'], ['MALA', 'BALA'], ['FOGO', 'JOGO'], ['CHUVA', 'UVA']];
const wordObj = (w: string): Word => WORDS.find((x) => x.w === w)!;
const syl = (w: Word) => w.s.join('-');

const SENTENCES: { s: string; q: string; a: [string, string]; d: [string, string][]; rooms?: string[] }[] = [
  { s: 'O GATO BEBE LEITE.', q: 'O que o gato bebe?', a: ['🥛', 'leite'], d: [['🍞', 'pão'], ['🍎', 'maçã']] },
  { s: 'O PATO NADA NA ÁGUA.', q: 'Quem nada na água?', a: ['🦆', 'o pato'], d: [['🐱', 'o gato'], ['🐮', 'a vaca']], rooms: ['jardim-vovo'] },
  { s: 'A MENINA ESCOVA OS DENTES.', q: 'O que a menina escova?', a: ['🦷', 'os dentes'], d: [['👟', 'o sapato'], ['🍎', 'a maçã']], rooms: ['banheiro'] },
  { s: 'O MENINO COME UMA MAÇÃ.', q: 'O que o menino come?', a: ['🍎', 'uma maçã'], d: [['🚗', 'um carro'], ['👟', 'um sapato']], rooms: ['cozinha', 'lanche'] },
  { s: 'A VACA DÁ LEITE.', q: 'O que a vaca dá?', a: ['🥛', 'leite'], d: [['🍞', 'pão'], ['🥚', 'ovo']], rooms: ['jardim-vovo'] },
  { s: 'O SOL ESTÁ NO CÉU.', q: 'O que está no céu?', a: ['☀️', 'o sol'], d: [['🐟', 'o peixe'], ['🍞', 'o pão']], rooms: ['quarto'] },
  { s: 'EU LEIO UM LIVRO.', q: 'O que eu leio?', a: ['📚', 'um livro'], d: [['🍎', 'uma maçã'], ['🧦', 'uma meia']], rooms: ['biblioteca', 'escola', 'licao'] },
  { s: 'A GALINHA COME MILHO.', q: 'O que a galinha come?', a: ['🌽', 'milho'], d: [['🍕', 'pizza'], ['🍫', 'chocolate']], rooms: ['jardim-vovo'] },
  { s: 'O BEBÊ DORME NA CAMA.', q: 'Onde o bebê dorme?', a: ['🛏️', 'na cama'], d: [['🛁', 'na banheira'], ['🚗', 'no carro']], rooms: ['noite', 'quarto'] },
  { s: 'A MAMÃE FAZ O BOLO.', q: 'O que a mamãe faz?', a: ['🎂', 'o bolo'], d: [['⚽', 'a bola'], ['🚗', 'o carro']], rooms: ['casa-vovo', 'cozinha'] },
];

const COUNT_ICON: Record<string, string> = {
  quarto: '🧸', banheiro: '🫧', cozinha: '🍎', escola: '✏️', recreio: '⚽', mercado: '🛒', festa: '🎈', noite: '⭐', rua: '🚗', sala: '🧩',
  lanche: '🍪', licao: '📘', jantar: '🍽️', padaria: '🥖', biblioteca: '📕', 'jardim-vovo': '🌻', dentista: '🦷',
};
const countIcon = (ctx: Ctx) => COUNT_ICON[ctx.roomId] ?? ['🍎', '⭐', '🐟', '🌸'][Math.floor(ctx.r() * 4)];
const rep = (e: string, n: number, perLine = 0): string => {
  const a = Array.from({ length: n }, () => e);
  if (!perLine) return a.join('');
  const rows: string[] = [];
  for (let i = 0; i < n; i += perLine) rows.push(a.slice(i, i + perLine).join(''));
  return rows.join('\n');
};

/** opções numéricas: a certa mais duas perto dela (sem repetir e sem números negativos) */
function numOpts(ans: number, r: Rng, min = 0, spread = 1): ReturnType<typeof o>[] {
  const set = new Set<number>([ans]);
  const cand = [ans - spread, ans + spread, ans - spread * 2, ans + spread * 2, ans + 3].filter((n) => n >= min);
  for (const c of shuffle(cand, r)) {
    if (set.size >= 3) break;
    set.add(c);
  }
  return shuffle([...set], r).map((n) => o(String(n), n === ans));
}

// ------------------------------------------------------------------ geradores
type Gen = (lvl: number, ctx: Ctx) => Question;

const genLetras: Gen = (lvl, c) => {
  const r = c.r;
  if (lvl <= 1) {
    const t = pick(VOWELS, r);
    const others = shuffle(VOWELS.filter((v) => v !== t), r).slice(0, 2);
    return { say: 'Qual letra é igual a esta?', show: t, opts: shuffle([t, ...others], r).map((x) => o(x, x === t, letterRead(x))), hint: 'Procure a letra com o mesmo desenho.' };
  }
  if (lvl === 2) {
    const t = pick(VOWELS, r);
    const others = shuffle(VOWELS.filter((v) => v !== t), r).slice(0, 2);
    return { say: `Qual é a letra ${letterRead(t)}?`, opts: shuffle([t, ...others], r).map((x) => o(x, x === t, letterRead(x))), hint: `A letra ${letterRead(t)} é a ${t}.` };
  }
  if (lvl === 3) {
    const t = pick(COMMON, r);
    const others = shuffle(COMMON.filter((v) => v !== t), r).slice(0, 2);
    return { say: `Qual é a letra ${letterRead(t)}?`, opts: shuffle([t, ...others], r).map((x) => o(x, x === t, letterRead(x))), hint: `A letra ${letterRead(t)} é a ${t}.` };
  }
  if (lvl === 4) {
    const t = pick(ALPHABET, r);
    if (r() < 0.5) {
      const others = shuffle(ALPHABET.filter((v) => v !== t), r).slice(0, 2);
      return { say: `Qual é a letra ${letterRead(t)}?`, opts: shuffle([t, ...others], r).map((x) => o(x, x === t, letterRead(x))), hint: `A letra ${letterRead(t)} é a ${t}.` };
    }
    const low = t.toLowerCase();
    const others = shuffle(ALPHABET.filter((v) => v !== t), r).slice(0, 2).map((x) => x.toLowerCase());
    return { say: `Qual é a letra minúscula da letra ${letterRead(t)}?`, show: t, opts: shuffle([low, ...others], r).map((x) => o(x, x === low, letterRead(x))), hint: `A minúscula é um desenho pequeno: ${low}.` };
  }
  const sets = [['b', 'd', 'p', 'q'], ['m', 'n', 'u'], ['f', 't', 'l'], ['a', 'o', 'e'], ['i', 'j', 'l']];
  const set = pick(sets, r);
  const t = pick(set, r);
  const others = shuffle(set.filter((v) => v !== t), r).slice(0, 2);
  return { say: `Qual é a letra ${letterRead(t)}?`, opts: shuffle([t, ...others], r).map((x) => o(x, x === t, letterRead(x))), hint: `Olhe com calma. A letra ${letterRead(t)} é a ${t}.` };
};

const genSom: Gen = (lvl, c) => {
  const r = c.r;
  if (lvl <= 1) {
    const w = pick(wordsFor(c, 3, 8), r);
    const ini = w.w[0];
    const pool = ALPHABET.filter((x) => x !== ini);
    return { say: `Com qual letra começa a palavra ${w.w.toLowerCase()}?`, show: w.e, opts: shuffle([ini, ...shuffle(pool, r).slice(0, 2)], r).map((x) => o(x, x === ini, letterRead(x))), hint: `${w.w.toLowerCase()} começa com o som da letra ${letterRead(ini)}.` };
  }
  if (lvl === 2) {
    const g = pick(RHYMES, r);
    const a = wordObj(pick(g, r));
    const b = wordObj(pick(g.filter((x) => x !== a.w), r));
    const others = shuffle(WORDS.filter((x) => !g.includes(x.w) && x.w.length <= 6), r).slice(0, 2);
    return { say: `Qual rima com ${a.w.toLowerCase()}?`, show: a.e, opts: shuffle([b, ...others], r).map((x) => o(x.e, x.w === b.w, x.w.toLowerCase())), hint: `${a.w.toLowerCase()} e ${b.w.toLowerCase()} terminam com o mesmo som.` };
  }
  if (lvl === 3) {
    const w = pick(WORDS.filter((x) => x.s.length <= 3), r);
    return { say: `Quantas sílabas, ou palmas, tem a palavra ${w.w.toLowerCase()}?`, show: w.e, opts: shuffle([1, 2, 3], r).map((n) => o(String(n), n === w.s.length)), hint: `Bata palmas: ${syl(w)}.` };
  }
  if (lvl === 4) {
    const w = pick(WORDS.filter((x) => x.s.length >= 2), r);
    const first = w.s[0];
    const wrong = shuffle([...new Set(WORDS.flatMap((x) => x.s.slice(0, 1)).filter((x) => x !== first && x.length <= 3))], r).slice(0, 2);
    return { say: `Qual é a primeira sílaba da palavra ${w.w.toLowerCase()}?`, show: w.e, opts: shuffle([first, ...wrong], r).map((x) => o(x, x === first, x.toLowerCase())), hint: `${syl(w)}. Começa com ${first.toLowerCase()}.` };
  }
  const w = pick(WORDS.filter((x) => x.w.length >= 3), r);
  const last = w.w[w.w.length - 1];
  const pool = ALPHABET.filter((x) => x !== last);
  return { say: `Com qual letra termina a palavra ${w.w.toLowerCase()}?`, show: w.e, opts: shuffle([last, ...shuffle(pool, r).slice(0, 2)], r).map((x) => o(x, x === last, letterRead(x))), hint: `Ouça o final: ${w.w.toLowerCase()}.` };
};

const genPalavras: Gen = (lvl, c) => {
  const r = c.r;
  if (lvl <= 1) {
    const w = pick(wordsFor(c, 3, 6), r);
    const others = shuffle(WORDS.filter((x) => x.w[0] !== w.w[0] && x.w.length <= 6), r).slice(0, 2);
    return { say: 'Qual palavra combina com a figura?', show: w.e, silentOpts: true, opts: shuffle([w, ...others], r).map((x) => o(x.w, x.w === w.w, x.w.toLowerCase())), hint: `A palavra é ${w.w.toLowerCase()}.` };
  }
  if (lvl === 2) {
    const w = pick(wordsFor(c, 4, 7).filter((x) => /[AEIOU]/.test(x.w.slice(1))), r);
    const idxs = [...w.w].map((ch, i) => (i > 0 && VOWELS.includes(ch) ? i : -1)).filter((i) => i >= 0);
    const i = pick(idxs, r);
    const ans = w.w[i];
    const masked = w.w.slice(0, i) + '_' + w.w.slice(i + 1);
    const others = shuffle(VOWELS.filter((v) => v !== ans), r).slice(0, 2);
    return { say: 'Qual letra falta na palavra?', show: `${w.e}\n${masked}`, silentOpts: true, opts: shuffle([ans, ...others], r).map((x) => o(x, x === ans, letterRead(x))), hint: `A palavra é ${w.w.toLowerCase()}.` };
  }
  if (lvl === 3) {
    const w = pick(wordsFor(c, 4, 6).filter((x) => x.s.length === 2), r);
    const rev = w.s[1] + w.s[0];
    const alt = pick(WORDS.filter((x) => x.s.length === 2 && x.w !== w.w), r).w;
    const set = [...new Set([w.w, rev, alt])];
    return { say: 'Juntando as sílabas, qual palavra aparece?', show: w.s.join(' + '), silentOpts: true, opts: shuffle(set, r).map((x) => o(x, x === w.w, x.toLowerCase())), hint: `${w.s[0].toLowerCase()} e ${w.s[1].toLowerCase()} formam ${w.w.toLowerCase()}.` };
  }
  if (lvl === 4) {
    const w = pick(wordsFor(c, 3, 9), r);
    const others = shuffle(WORDS.filter((x) => x.w !== w.w), r).slice(0, 2);
    return { say: 'Leia a palavra e toque na figura certa.', show: w.w, silentOpts: true, opts: shuffle([w, ...others], r).map((x) => o(x.e, x.w === w.w, x.w.toLowerCase())), hint: `A palavra é ${w.w.toLowerCase()}.` };
  }
  const themed = SENTENCES.filter((s) => s.rooms?.includes(c.roomId));
  const t = themed.length && r() < 0.7 ? pick(themed, r) : pick(SENTENCES, r);
  return { say: `Leia a frase. ${t.q}`, show: t.s, opts: shuffle([t.a, ...t.d], r).map((x) => o(x[0], x === t.a, x[1])), hint: `A frase diz: ${t.s.toLowerCase()}` };
};

const genContar: Gen = (lvl, c) => {
  const r = c.r;
  const e = countIcon(c);
  if (lvl <= 1) {
    const n = 1 + Math.floor(r() * 3);
    return { say: 'Conte. Quantos tem?', show: rep(e, n), opts: numOpts(n, r, 1), hint: `Toque em cada um e conte: ${Array.from({ length: n }, (_, i) => i + 1).join(', ')}.` };
  }
  if (lvl === 2) {
    const n = 2 + Math.floor(r() * 4);
    return { say: 'Conte. Quantos tem?', show: rep(e, n), opts: numOpts(n, r, 1), hint: `Conte devagar até ${n}.` };
  }
  if (lvl === 3) {
    const n = 5 + Math.floor(r() * 6);
    return { say: 'Conte. Quantos tem?', show: rep(e, n, 5), opts: numOpts(n, r, 1), hint: `Conte uma fileira de cada vez. São ${n}.` };
  }
  if (lvl === 4) {
    const n = 11 + Math.floor(r() * 10);
    return { say: 'Conte. Quantos tem?', show: rep(e, n, 10), opts: numOpts(n, r, 1), hint: `Uma fileira tem 10. Conte o resto. São ${n}.` };
  }
  if (r() < 0.5) {
    const n = 1 + Math.floor(r() * 18);
    const after = r() < 0.5;
    const ans = after ? n + 1 : n;
    return { say: after ? `Que número vem depois do ${n}?` : `Que número vem antes do ${n + 1}?`, show: after ? `${n}  ➜  ❔` : `❔  ➜  ${n + 1}`, opts: numOpts(ans, r, 1), hint: `Conte: ${n}, ${n + 1}.` };
  }
  const start = 2 * (1 + Math.floor(r() * 4));
  const seq = [start, start + 2, start + 4];
  const ans = start + 6;
  return { say: 'Contando de 2 em 2, qual número vem agora?', show: `${seq.join(', ')}, ❔`, opts: numOpts(ans, r, 1, 2), hint: `Pule de 2 em 2: ${seq.join(', ')}, ${ans}.` };
};

const genSimbolo: Gen = (lvl, c) => {
  const r = c.r;
  const e = countIcon(c);
  if (lvl <= 2) {
    const max = lvl <= 1 ? 5 : 10;
    const n = 1 + Math.floor(r() * max);
    const opts = numOpts(n, r, 1, lvl <= 1 ? 1 : 2).map((x) => o(rep(e, +x.label), x.correct, ''));
    return { say: `Qual grupo tem ${n}?`, show: String(n), silentOpts: true, opts, hint: `Conte cada grupo. O certo tem ${n}.` };
  }
  if (lvl === 3) {
    const n = 1 + Math.floor(r() * 9);
    const after = r() < 0.5;
    return { say: after ? `Que número vem depois do ${n}?` : `Que número vem antes do ${n + 1}?`, show: after ? `${n}  ➜  ❔` : `❔  ➜  ${n + 1}`, opts: numOpts(after ? n + 1 : n, r, 1), hint: `${n}, ${n + 1}.` };
  }
  if (lvl === 4) {
    const set = new Set<number>();
    while (set.size < 3) set.add(1 + Math.floor(r() * 20));
    const arr = [...set];
    const big = r() < 0.5;
    const ans = big ? Math.max(...arr) : Math.min(...arr);
    return { say: big ? 'Qual número é o maior?' : 'Qual número é o menor?', opts: arr.map((n) => o(String(n), n === ans)), hint: big ? `O maior é o ${ans}.` : `O menor é o ${ans}.` };
  }
  const step = pick([1, 10, 5], r);
  const start = step === 10 ? 10 * (1 + Math.floor(r() * 3)) : 1 + Math.floor(r() * 6);
  const seq = [start, start + step, start + 2 * step, start + 3 * step];
  const miss = 1 + Math.floor(r() * 2);
  const ans = seq[miss];
  const shown = seq.map((n, i) => (i === miss ? '❔' : String(n))).join(', ');
  return { say: 'Qual número falta na sequência?', show: shown, opts: numOpts(ans, r, 1, step), hint: `A sequência pula de ${step} em ${step}.` };
};

const genOperacoes: Gen = (lvl, c) => {
  const r = c.r;
  const e = countIcon(c);
  if (lvl <= 1) {
    const a = 1 + Math.floor(r() * 3);
    const b = 1 + Math.floor(r() * (5 - a));
    return { say: `Tinha ${a}. Chegaram mais ${b}. Quantos ficaram ao todo?`, show: `${rep(e, a)}  ➕  ${rep(e, b)}`, opts: numOpts(a + b, r, 1), hint: `Junte tudo e conte: ${a + b}.` };
  }
  if (lvl === 2) {
    const a = 2 + Math.floor(r() * 4);
    const b = 1 + Math.floor(r() * (a - 1));
    return { say: `Tinha ${a}. ${b} foram embora. Quantos sobraram?`, show: rep(e, a - b) + rep('❌', b), opts: numOpts(a - b, r, 0), hint: `Tire ${b} de ${a}: sobram ${a - b}.` };
  }
  if (lvl === 3) {
    const a = 1 + Math.floor(r() * 8);
    const b = 1 + Math.floor(r() * (10 - a));
    return { say: `Quanto é ${a} mais ${b}?`, show: `${a} + ${b} = ❔`, opts: numOpts(a + b, r, 0), hint: `Conte nos dedos: ${a} e mais ${b} é ${a + b}.` };
  }
  if (lvl === 4) {
    const a = 3 + Math.floor(r() * 8);
    const b = 1 + Math.floor(r() * (a - 1));
    return { say: `Quanto é ${a} menos ${b}?`, show: `${a} − ${b} = ❔`, opts: numOpts(a - b, r, 0), hint: `Volte ${b} números a partir do ${a}: ${a - b}.` };
  }
  const t = r();
  if (t < 0.4) {
    const a = 8 + Math.floor(r() * 8);
    const b = 2 + Math.floor(r() * (20 - a - 1));
    return { say: `Quanto é ${a} mais ${b}?`, show: `${a} + ${b} = ❔`, opts: numOpts(a + b, r, 0), hint: `Comece do ${a} e conte mais ${b}.` };
  }
  if (t < 0.7) {
    const a = 10 + Math.floor(r() * 10);
    const b = 2 + Math.floor(r() * 8);
    return { say: `Quanto é ${a} menos ${b}?`, show: `${a} − ${b} = ❔`, opts: numOpts(a - b, r, 0), hint: `Comece do ${a} e volte ${b}.` };
  }
  const g = 2 + Math.floor(r() * 3);
  const n = 2 + Math.floor(r() * 3);
  return { say: `${g} grupos com ${n} em cada um. Quantos ao todo?`, show: Array.from({ length: g }, () => rep(e, n)).join('  '), opts: numOpts(g * n, r, 1, n), hint: `Conte os grupos juntos: ${g * n}.` };
};

const SHAPE_SET = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠'];
const ANIMALS = ['🐶', '🐱', '🐸', '🐮', '🐰', '🐼'];
const genMemoria: Gen = (lvl, c) => {
  const r = c.r;
  const n = Math.min(6, lvl + 1);
  const pool = shuffle(r() < 0.5 ? ANIMALS.concat(['🐵', '🦁']) : ['🍎', '🍌', '🍇', '🍓', '🍊', '🥕', '🍉', '🍋'], r);
  const items = pool.slice(0, n);
  const rest = pool.slice(n);
  const ms = Math.round((1200 * n + 1500) * c.memMul);
  if (lvl >= 5) {
    const last = items[items.length - 1];
    return { say: 'Olhe bem as figuras e a ordem delas. Vou esconder!', ask: 'Qual figura era a última?', show: items.join(' '), hideAfter: ms, opts: shuffle([last, ...items.slice(0, 2)], r).map((x) => o(x, x === last)), hint: `A última figura era ${last}.` };
  }
  if (lvl >= 4 && r() < 0.5) {
    const odd = rest[0];
    return { say: 'Olhe bem as figuras. Vou esconder!', ask: 'Qual figura NÃO estava?', show: items.join(' '), hideAfter: ms, opts: shuffle([odd, items[0], items[1]], r).map((x) => o(x, x === odd)), hint: `A figura ${odd} não estava.` };
  }
  const ans = pick(items, r);
  return { say: 'Olhe bem as figuras. Vou esconder!', ask: 'Qual figura estava aqui?', show: items.join(' '), hideAfter: ms, opts: shuffle([ans, rest[0], rest[1]], r).map((x) => o(x, x === ans)), hint: `Estava a figura ${ans}.` };
};

const genPadrao: Gen = (lvl, c) => {
  const r = c.r;
  if (lvl === 4) {
    const step = pick([1, 2, 3, 5], r);
    const start = step === 1 ? 1 : step;
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    const ans = start + 4 * step;
    return { say: 'Que número vem agora?', show: `${seq.join(', ')}, ❔`, opts: numOpts(ans, r, 1, step), hint: `Cada número cresce ${step}.` };
  }
  const pats = lvl <= 1 ? ['AB'] : lvl === 2 ? ['AAB', 'ABC'] : lvl === 3 ? ['ABB', 'ABCABC'.slice(0, 3)] : ['AABB', 'ABBC', 'ABCD'];
  const pat = pick(pats, r);
  const kinds = r() < 0.5 ? SHAPE_SET : ['🍎', '🍌', '🍇', '🍓', '⭐', '🌙'];
  const map: Record<string, string> = {};
  const picks = shuffle(kinds, r);
  [...new Set(pat)].forEach((ch, i) => (map[ch] = picks[i]));
  const total = pat.length * 2 + (lvl <= 1 ? 1 : 0);
  const seq = Array.from({ length: total }, (_, i) => map[pat[i % pat.length]]);
  const ans = map[pat[total % pat.length]];
  const wrong = shuffle(kinds.filter((x) => x !== ans), r).slice(0, 2);
  return { say: 'Qual figura vem agora?', show: seq.join(' ') + ' ❔', opts: shuffle([ans, ...wrong], r).map((x) => o(x, x === ans)), hint: 'Veja o que se repete. A figura certa continua o desenho.' };
};

const CATS: Record<string, string[]> = {
  frutas: ['🍎', '🍌', '🍇', '🍓', '🍊'], animais: ['🐶', '🐱', '🐮', '🐴', '🐸'], transportes: ['🚗', '🚌', '🚲', '✈️', '🚆'],
  roupas: ['👕', '🧦', '👟', '🧢', '👖'], escola: ['✏️', '📚', '🎒', '✂️', '📏'],
};
const CATNAME: Record<string, string> = { frutas: 'frutas', animais: 'bichos', transportes: 'transportes', roupas: 'roupas', escola: 'coisas da escola' };
const PROPS: { q: string; yes: string[]; no: string[]; hint: string }[] = [
  { q: 'Qual deles voa?', yes: ['🦅', '🦆', '🦋', '✈️'], no: ['🐶', '🐟', '🚗', '🐢'], hint: 'Voar é ir pelo ar, com asas.' },
  { q: 'Qual deles vive na água?', yes: ['🐟', '🐙', '🐬', '🐢'], no: ['🐶', '🐱', '🦁', '🐮'], hint: 'Os peixes nadam na água.' },
  { q: 'Qual deles tem rodas?', yes: ['🚗', '🚲', '🚌', '🛴'], no: ['🍎', '🐟', '🏠', '🌳'], hint: 'As rodas giram para andar.' },
  { q: 'Qual deles a gente pode comer?', yes: ['🍎', '🍞', '🥕', '🧀'], no: ['🧦', '🚗', '📚', '✏️'], hint: 'Comida vai na boca e é gostosa.' },
  { q: 'Qual deles usamos para vestir?', yes: ['👕', '🧦', '👟', '🧢'], no: ['🍎', '📚', '🚗', '🐶'], hint: 'Vestimos no corpo.' },
];
const FUNCS: { q: string; a: string; n: string; d: string[] }[] = [
  { q: 'Qual coisa usamos para escovar os dentes?', a: '🪥', n: 'escova', d: ['🍴', '✂️', '🧦'] },
  { q: 'Qual coisa usamos para cortar papel?', a: '✂️', n: 'tesoura', d: ['🪥', '🍴', '☂️'] },
  { q: 'Qual coisa usamos para comer?', a: '🍴', n: 'garfo', d: ['🪥', '🔑', '☂️'] },
  { q: 'Qual coisa usamos para abrir a porta?', a: '🔑', n: 'chave', d: ['🍴', '✂️', '🧦'] },
  { q: 'Qual coisa usamos para saber as horas?', a: '⏰', n: 'relógio', d: ['🍴', '🪥', '🔑'] },
  { q: 'Qual coisa nos protege da chuva?', a: '☂️', n: 'guarda-chuva', d: ['🧦', '🍴', '🔑'] },
  { q: 'Qual coisa usamos para lavar as mãos?', a: '🧼', n: 'sabonete', d: ['🍴', '👟', '🔑'] },
];
const COLORSHAPES = [
  { e: '🟡', c: 'amarelo', f: 'redondo' }, { e: '🟨', c: 'amarelo', f: 'quadrado' }, { e: '🔴', c: 'vermelho', f: 'redondo' }, { e: '🟥', c: 'vermelho', f: 'quadrado' },
  { e: '🔵', c: 'azul', f: 'redondo' }, { e: '🟦', c: 'azul', f: 'quadrado' }, { e: '🟢', c: 'verde', f: 'redondo' }, { e: '🟩', c: 'verde', f: 'quadrado' },
];
const genCategoria: Gen = (lvl, c) => {
  const r = c.r;
  const keys = Object.keys(CATS);
  if (lvl <= 1) {
    const k = pick(keys, r);
    const items = shuffle(CATS[k], r);
    const ok = items[3];
    const other = shuffle(keys.filter((x) => x !== k), r).slice(0, 2).map((x) => pick(CATS[x], r));
    return { say: `Estas figuras são ${CATNAME[k]}. Qual combina com elas?`, show: items.slice(0, 3).join(' '), opts: shuffle([ok, ...other], r).map((x) => o(x, x === ok)), hint: `Procure outra figura que também é de ${CATNAME[k]}.` };
  }
  if (lvl === 2) {
    const k = pick(keys, r);
    const two = shuffle(CATS[k], r).slice(0, 2);
    const k2 = pick(keys.filter((x) => x !== k), r);
    const odd = pick(CATS[k2], r);
    return { say: 'Qual destas figuras NÃO combina com as outras?', opts: shuffle([two[0], two[1], odd], r).map((x) => o(x, x === odd)), hint: `Duas são ${CATNAME[k]}. A outra é diferente.` };
  }
  if (lvl === 3) {
    const p = pick(PROPS, r);
    const ans = pick(p.yes, r);
    const wrong = shuffle(p.no, r).slice(0, 2);
    return { say: p.q, opts: shuffle([ans, ...wrong], r).map((x) => o(x, x === ans)), hint: p.hint };
  }
  if (lvl === 4) {
    const f = pick(FUNCS, r);
    return { say: f.q, opts: shuffle([f.a, ...shuffle(f.d, r).slice(0, 2)], r).map((x) => o(x, x === f.a, x === f.a ? f.n : undefined)), hint: `Usamos ${f.n} para isso.` };
  }
  const t = pick(COLORSHAPES, r);
  const same = shuffle(COLORSHAPES.filter((x) => x !== t && (x.c === t.c || x.f === t.f)), r).slice(0, 2);
  return { say: `Qual é ${t.c} e ${t.f}?`, opts: shuffle([t, ...same], r).map((x) => o(x.e, x === t, `${x.c} ${x.f}`)), hint: `Precisa ser ${t.c} E ${t.f} ao mesmo tempo.` };
};

const genAtencao: Gen = (lvl, c) => {
  const r = c.r;
  const sets = [['🐶', '🐱'], ['🍎', '🍌'], ['⭐', '🌙'], ['🚗', '🚌'], ['🔴', '🔵']];
  const near = [['🟢', '🟩'], ['🔴', '🟥'], ['🍎', '🍅'], ['🌕', '🟡'], ['🔵', '🟦']];
  if (lvl <= 2) {
    const [base, odd] = pick(sets, r);
    const n = lvl <= 1 ? 4 : 8;
    const at = Math.floor(r() * n);
    const items = Array.from({ length: n }, (_, i) => (i === at ? odd : base));
    const wrong = pick(sets.filter((s) => s[0] !== base), r)[0];
    return { say: 'Qual figura é diferente das outras?', show: n > 4 ? rep('', 0) + items.slice(0, 4).join(' ') + '\n' + items.slice(4).join(' ') : items.join(' '), opts: shuffle([odd, base, wrong], r).map((x) => o(x, x === odd)), hint: `A figura diferente é ${odd}.` };
  }
  if (lvl === 4) {
    const [base, odd] = pick(near, r);
    const n = 8;
    const at = Math.floor(r() * n);
    const items = Array.from({ length: n }, (_, i) => (i === at ? odd : base));
    return { say: 'Olhe bem! Qual figura é um pouquinho diferente?', show: items.slice(0, 4).join(' ') + '\n' + items.slice(4).join(' '), opts: shuffle([odd, base, '❓'], r).map((x) => o(x, x === odd)), hint: `A diferente é ${odd}.` };
  }
  const [a, b] = pick(sets, r);
  const total = lvl <= 3 ? 8 : 12;
  const target = 2 + Math.floor(r() * (lvl <= 3 ? 3 : 5));
  const items = shuffle([...Array(target).fill(b), ...Array(total - target).fill(a)], r);
  return { say: `Quantos ${b} você vê?`, show: items.slice(0, total / 2).join(' ') + '\n' + items.slice(total / 2).join(' '), opts: numOpts(target, r, 1), hint: `Conte só os ${b}. São ${target}.` };
};

const genSequencia: Gen = (lvl, c) => {
  const r = c.r;
  const st = c.steps;
  if (st.length < 2) return genCategoria(1, c);
  const lab = (s: { icon: string; label: string }) => `${s.icon} ${s.label}`;
  const opt = (s: { icon: string; label: string }, ok: boolean) => o(lab(s), ok, s.label);
  const others = (excl: number[]) => shuffle(st.map((s, i) => ({ s, i })).filter((x) => !excl.includes(x.i)), r).map((x) => x.s);
  if (lvl <= 1 || st.length < 3) {
    return { say: 'Nesta rotina, o que fazemos primeiro?', opts: shuffle([opt(st[0], true), opt(st[st.length - 1], false)], r), hint: `Primeiro: ${st[0].label}.` };
  }
  if (lvl === 2) {
    const i = Math.floor(r() * (st.length - 1));
    const ans = st[i + 1];
    const w = others([i, i + 1]).slice(0, 2);
    return { say: `Depois de "${st[i].label}", o que vem?`, opts: shuffle([opt(ans, true), ...w.map((x) => opt(x, false))], r), hint: `Depois vem: ${ans.label}.` };
  }
  if (lvl === 3) {
    const last = st[st.length - 1];
    const w = others([st.length - 1]).slice(0, 2);
    return { say: 'Nesta rotina, o que fazemos por último?', opts: shuffle([opt(last, true), ...w.map((x) => opt(x, false))], r), hint: `Por último: ${last.label}.` };
  }
  if (lvl === 4) {
    const i = 1 + Math.floor(r() * (st.length - 1));
    const ans = st[i - 1];
    const w = others([i - 1, i]).slice(0, 2);
    return { say: `O que vem antes de "${st[i].label}"?`, opts: shuffle([opt(ans, true), ...w.map((x) => opt(x, false))], r), hint: `Antes vem: ${ans.label}.` };
  }
  const i = 1 + Math.floor(r() * (st.length - 2));
  const w = others([i - 1, i, i + 1]).slice(0, 2);
  return { say: `O que vem entre "${st[i - 1].label}" e "${st[i + 1].label}"?`, opts: shuffle([opt(st[i], true), ...w.map((x) => opt(x, false))], r), hint: `No meio vem: ${st[i].label}.` };
};

const FACES: { e: string; n: string }[] = [{ e: '😀', n: 'Feliz' }, { e: '😢', n: 'Triste' }, { e: '😠', n: 'Bravo' }, { e: '😨', n: 'Com medo' }, { e: '😴', n: 'Cansado' }, { e: '😮', n: 'Surpreso' }];
const SITU: { s: string; a: string; d: string[] }[] = [
  { s: 'Perdi o meu brinquedo preferido.', a: 'Triste', d: ['Feliz', 'Cansado'] }, { s: 'Ganhei um presente de aniversário.', a: 'Feliz', d: ['Triste', 'Bravo'] },
  { s: 'Alguém pegou o meu lanche sem pedir.', a: 'Bravo', d: ['Feliz', 'Cansado'] }, { s: 'Ouvi um trovão bem forte.', a: 'Com medo', d: ['Feliz', 'Bravo'] },
  { s: 'Brinquei o dia todo e já é de noite.', a: 'Cansado', d: ['Bravo', 'Com medo'] }, { s: 'Abri uma caixa e saiu uma surpresa.', a: 'Surpreso', d: ['Triste', 'Cansado'] },
];
const CALM: { s: string; a: string; d: string[] }[] = [
  { s: 'Estou muito bravo. O que ajuda?', a: '🫧 Respirar devagar', d: ['💥 Bater', '📣 Gritar'] }, { s: 'Estou com medo do escuro. O que ajuda?', a: '🤗 Pedir um abraço', d: ['🏃 Correr', '🙈 Esconder o medo'] },
  { s: 'Estou triste. O que ajuda?', a: '💬 Contar para alguém', d: ['🚪 Fechar tudo', '📣 Gritar'] }, { s: 'Estou muito agitado. O que ajuda?', a: '🧘 Respirar e descansar', d: ['🏃 Correr mais', '📣 Gritar'] },
];
const OTHERS: { s: string; a: string; d: string[] }[] = [
  { s: 'Meu amigo caiu e chorou. O que posso fazer?', a: '🤝 Perguntar se ele está bem', d: ['😂 Rir dele', '🚶 Ir embora'] }, { s: 'Uma criança está sozinha no recreio. O que posso fazer?', a: '👋 Convidar para brincar', d: ['🙈 Fingir que não vi', '😠 Reclamar'] },
  { s: 'Meu colega está com medo do dentista. O que posso dizer?', a: '💛 Eu fico com você', d: ['😆 Que bobo!', '🙊 Nada'] },
];
const MIXED: { s: string; a: string; d: string[] }[] = [
  { s: 'Meu irmão ganhou um presente e eu não. Como eu posso me sentir?', a: 'Com um pouco de ciúme', d: ['Só feliz', 'Com sono'] },
  { s: 'Vou para a escola nova. Como posso me sentir?', a: 'Animado e com um pouco de medo', d: ['Só bravo', 'Só cansado'] },
  { s: 'Perdi o jogo, mas me diverti. Como posso me sentir?', a: 'Um pouco triste e feliz', d: ['Só com raiva', 'Surpreso'] },
];
const genEmocao: Gen = (lvl, c) => {
  const r = c.r;
  if (lvl <= 1) {
    const f = pick(FACES.slice(0, 4), r);
    const w = shuffle(FACES.slice(0, 4).filter((x) => x.n !== f.n), r).slice(0, 2);
    return { say: 'Como esta carinha está se sentindo?', show: f.e, opts: shuffle([f, ...w], r).map((x) => o(x.n, x.n === f.n)), hint: `Esta carinha está ${f.n.toLowerCase()}.` };
  }
  const bank = lvl === 2 ? SITU : lvl === 3 ? CALM : lvl === 4 ? OTHERS : MIXED;
  const t = pick(bank, r);
  const face = lvl === 2 ? FACES.find((x) => x.n === t.a)?.e : undefined;
  return { say: t.s, show: face, opts: shuffle([t.a, ...t.d], r).map((x) => o(x, x === t.a, x.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim())), hint: `A melhor resposta é: ${t.a.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim()}.` };
};

export const GENERATORS: Record<string, Gen> = {
  'pt.letras': genLetras, 'pt.som': genSom, 'pt.palavras': genPalavras,
  'num.contar': genContar, 'num.simbolo': genSimbolo, 'num.operacoes': genOperacoes,
  'cog.memoria': genMemoria, 'cog.padrao': genPadrao, 'cog.categoria': genCategoria, 'cog.atencao': genAtencao, 'cog.sequencia': genSequencia,
  'soc.emocao': genEmocao,
};

/** Frases curtas de apoio por nível, usadas pela família no dia a dia (aparecem no relatório) */
export const HOME_TIPS: Record<string, string> = {
  'pt.letras': 'Mostre as letras do nome da criança em rótulos e embalagens e brinque de "achar a letra". Letras e sons ensinados juntos funcionam melhor.',
  'pt.som': 'Brinque de rimas e de bater palmas nas sílabas dos nomes da família. Aqui a criança treina a consciência fonológica, um dos melhores preditores de leitura.',
  'pt.palavras': 'Leia juntos todos os dias, apontando as palavras com o dedo, e deixe a criança "ler" as figuras primeiro.',
  'num.contar': 'Conte degraus, passos e talheres no dia a dia, tocando em cada objeto (um número para cada coisa).',
  'num.simbolo': 'Use dados, jogos de trilha e o calendário para ligar o número escrito à quantidade.',
  'num.operacoes': 'Brinque de "tinha 5, comi 2": use objetos reais para juntar e tirar antes dos números.',
  'cog.memoria': 'Jogos como "o que sumiu da bandeja?" e repetir sequências de 2 a 4 palavras treinam a memória de trabalho.',
  'cog.padrao': 'Monte colares, fileiras de blocos e músicas com repetição, e peça para continuar o padrão.',
  'cog.categoria': 'Arrume juntos as compras e os brinquedos por grupos (frutas, bichos, roupas) e converse sobre o motivo.',
  'cog.atencao': 'Livros de "ache o diferente" e jogos de achar objetos em uma cena ajudam a sustentar a atenção.',
  'cog.sequencia': 'Use o quadro de rotina com figuras: conversem sobre "primeiro, depois, por último" antes de cada atividade.',
  'soc.emocao': 'Nomeie as emoções em voz alta durante o dia ("você parece chateado") e pratique respirar juntos antes de reagir.',
};
