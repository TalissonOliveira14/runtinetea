import { ROOMS as BASE_ROOMS, WORLDS as BASE_WORLDS, RoomDef } from './rooms';
import { EXTRA_ROOMS, EXTRA_WORLDS } from './rooms-extra';

/** Os mundos do jogo, na ordem do mapa */
export const WORLDS = [...BASE_WORLDS, ...EXTRA_WORLDS];

/** Ordem das fases no jogo (a criança destrava uma depois da outra) */
const ORDER = [
  'quarto', 'banheiro', 'cozinha',
  'rua', 'escola', 'recreio', 'dias-semana', 'ontem-hoje-amanha', 'fim-de-semana',
  'sala', 'lanche', 'licao', 'jantar', 'noite',
  'mercado', 'padaria', 'dentista', 'cabeleireiro', 'festa', 'biblioteca', 'sentimentos', 'brincar-junto', 'pedir-ajuda', 'amigos-todos-os-jeitos',
  'caminho-titia', 'casa-titia', 'titia-brincar', 'volta-titia',
  'caminho-vovo', 'casa-vovo', 'vovo-tarde', 'jardim-vovo',
];

const ALL = [...BASE_ROOMS, ...EXTRA_ROOMS];
export const ROOMS: RoomDef[] = [
  ...ORDER.map((id) => ALL.find((r) => r.id === id)).filter((r): r is RoomDef => !!r),
  ...ALL.filter((r) => !ORDER.includes(r.id)), // qualquer fase esquecida na lista entra no fim
];

/** Idade mínima (em anos) de cada fase. Fase que não está na lista vale desde os 3 anos. */
const MIN_AGE: Record<string, number> = {
  licao: 5, biblioteca: 4, 'dias-semana': 5, 'ontem-hoje-amanha': 5, 'fim-de-semana': 4, mercado: 4,
  'amigos-todos-os-jeitos': 4, 'caminho-titia': 4, 'caminho-vovo': 4,
};
export const minAgeOf = (id: string): number => MIN_AGE[id] ?? 3;
/** A fase serve para essa idade? (meio ano de folga, para quem está quase lá) */
export const fitsAge = (id: string, age: number): boolean => age + 0.5 >= minAgeOf(id);

/** Fases do plano gratuito (as rotinas do dia a dia). Todas as outras são do Premium. */
export const FREE_ROOMS = ['quarto', 'banheiro', 'cozinha', 'rua', 'escola', 'recreio', 'sala', 'lanche', 'jantar', 'noite'];
export const isFreeRoom = (id: string): boolean => FREE_ROOMS.includes(id);

/**
 * Fase liberada: a primeira sempre; as outras quando a anterior tem ao menos 1 estrela.
 * A primeira fase de cada mundo (ex.: a viagem até a casa da titia) abre quando a criança
 * já terminou alguma fase do mundo anterior, para não precisar completar tudo antes.
 * Com `age`, as fases que ainda não servem para a idade são puladas; com `premium = false`,
 * as fases do plano Premium também são puladas (e ficam fechadas).
 */
export function isUnlocked(index: number, stars: (id: string) => number, age?: number, premium = true): boolean {
  const vis = (i: number) => (age === undefined || fitsAge(ROOMS[i].id, age)) && (premium || isFreeRoom(ROOMS[i].id));
  if (!vis(index)) return false;
  let prev = index - 1;
  while (prev >= 0 && !vis(prev)) prev--;
  if (prev < 0) return true;
  if (stars(ROOMS[prev].id) >= 1) return true;
  const w = ROOMS[index].world;
  const firstOfWorld = ROOMS.findIndex((r, i) => r.world === w && vis(i));
  if (firstOfWorld === index) return ROOMS.some((r, i) => r.world === w - 1 && vis(i) && stars(r.id) >= 1);
  return false;
}

/** Próxima fase da lista que serve para a idade e para o plano (-1 se não houver) */
export function nextIndex(index: number, age?: number, premium = true): number {
  for (let i = index + 1; i < ROOMS.length; i++) {
    if ((age === undefined || fitsAge(ROOMS[i].id, age)) && (premium || isFreeRoom(ROOMS[i].id))) return i;
  }
  return -1;
}
