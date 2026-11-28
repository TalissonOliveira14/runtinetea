/**
 * A semana da criança, bem explícita: o que acontece em cada dia.
 * Os pais montam a semana no painel (aba "Semana"); sem nada marcado, segunda a sexta é escola e sábado e domingo são descanso.
 * Textos do jogo podem usar {ontem}, {hoje}, {amanha} (nomes dos dias) e {plano-1}, {plano0}, {plano1} (o que tem em cada dia).
 */
export const DAY_NAMES = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

export interface Activity {
  e: string;
  n: string;
}

export const ACTIVITIES: Activity[] = [
  { e: '🏫', n: 'escola' }, { e: '🏊', n: 'natação' }, { e: '🧑‍⚕️', n: 'terapia' }, { e: '🩺', n: 'médico' },
  { e: '📚', n: 'reforço' }, { e: '⚽', n: 'esporte' }, { e: '🎨', n: 'arte' }, { e: '🎵', n: 'música' },
  { e: '👵', n: 'vovó' }, { e: '💛', n: 'titia' }, { e: '🌳', n: 'passeio' }, { e: '🛒', n: 'mercado' },
  { e: '🎂', n: 'festa' }, { e: '⛪', n: 'igreja' }, { e: '🏠', n: 'em casa' },
];

export type Week = Record<string, string[]>;

/** estado global lido pelas fases (preenchido pelo ProgressService) */
export const weekState: { week: Week } = { week: {} };

export function setWeek(w: Week | undefined): void {
  weekState.week = w ?? {};
}

export function dayIndex(offset = 0): number {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.getDay();
}

export function dayName(offset = 0): string {
  return DAY_NAMES[dayIndex(offset)];
}

/** os emojis planejados para o dia (ou o padrão: escola de segunda a sexta, descanso no fim de semana) */
export function planIcons(week: Week, day: number): string[] {
  const own = week[String(day)];
  if (own && own.length) return own;
  return day === 0 || day === 6 ? ['🏠'] : ['🏫'];
}

export function planSentence(week: Week, day: number): string {
  const icons = planIcons(week, day);
  const names = icons.map((e) => ACTIVITIES.find((a) => a.e === e)?.n).filter((n): n is string => !!n);
  const school = icons.includes('🏫');
  if (!school && (day === 0 || day === 6)) {
    const extra = names.filter((n) => n !== 'em casa');
    return extra.length ? `Não tem aula. Tem: ${join(extra)}` : 'Não tem aula. É dia de descansar e brincar';
  }
  if (!school) return `Não tem aula. Tem: ${join(names)}`;
  const others = names.filter((n) => n !== 'escola');
  return others.length ? `Tem escola. Depois tem: ${join(others)}` : 'Tem escola';
}

function join(l: string[]): string {
  return l.length <= 1 ? (l[0] ?? '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
}

/** troca os marcadores de dia pelo texto de hoje */
export function dayTokens(t: string): string {
  if (!t.includes('{')) return t;
  return t
    .replace(/\{ontem\}/g, dayName(-1))
    .replace(/\{hoje\}/g, dayName(0))
    .replace(/\{amanha\}/g, dayName(1))
    .replace(/\{plano-1\}/g, planSentence(weekState.week, dayIndex(-1)))
    .replace(/\{plano0\}/g, planSentence(weekState.week, dayIndex(0)))
    .replace(/\{plano1\}/g, planSentence(weekState.week, dayIndex(1)));
}
