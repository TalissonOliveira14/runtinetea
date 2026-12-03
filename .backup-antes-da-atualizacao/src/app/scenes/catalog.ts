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

/**
 * Fase liberada: a primeira sempre; as outras quando a anterior tem ao menos 1 estrela.
 * A primeira fase de cada mundo (ex.: a viagem até a casa da titia) abre quando a criança
 * já terminou alguma fase do mundo anterior, para não precisar completar tudo antes.
 */
export function isUnlocked(index: number, stars: (id: string) => number): boolean {
  if (index === 0) return true;
  if (stars(ROOMS[index - 1].id) >= 1) return true;
  const w = ROOMS[index].world;
  if (ROOMS.findIndex((r) => r.world === w) === index) {
    return ROOMS.some((r) => r.world === w - 1 && stars(r.id) >= 1);
  }
  return false;
}
