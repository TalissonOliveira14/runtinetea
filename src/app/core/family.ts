/**
 * Nomes da família (titia, vovó e primo/prima), escolhidos pelos pais antes das fases de visita.
 *
 * Os textos do jogo falam "titia", "vovó" e "prima". Em vez de reescrever tudo, `famText`
 * troca essas palavras pelo nome escolhido na hora de mostrar/falar. Sem nome, o texto fica como está.
 */
export interface Family {
  titia: string;
  vovo: string;
  primo: string;
  primoMenino: boolean;
  professora: string;
  asked: boolean; // já mostramos a tela de nomes uma vez
}

export const DEFAULT_FAMILY: Family = { titia: '', vovo: '', primo: '', primoMenino: false, professora: '', asked: false };

/** Valores atuais (lidos pelas fases ao serem montadas) */
export const family: Family = { ...DEFAULT_FAMILY };

export function setFamily(f: Partial<Family>): void {
  Object.assign(family, f);
}

const L = '\\p{L}';
const ART_BOY: Record<string, string> = { a: 'o', da: 'do', 'com a': 'com o', na: 'no', à: 'ao', pela: 'pelo', 'para a': 'para o', 'pra': 'pro' };

/** Palavra para mostrar/falar no lugar de cada parente */
export function famWord(kind: 'titia' | 'vovo' | 'primo' | 'professora'): string {
  if (kind === 'professora') return family.professora.trim() ? `Profª ${family.professora.trim()}` : 'Professora';
  if (kind === 'titia') return family.titia.trim() || 'titia';
  if (kind === 'vovo') return family.vovo.trim() || 'vovó';
  return family.primo.trim() || (family.primoMenino ? 'primo' : 'prima');
}

import { dayTokens } from './week';

export function famText(t: string): string {
  if (!t) return t;
  t = dayTokens(t);
  const hasAny = /titia|vov[óo]|prima|primo|professora/i.test(t);
  if (!hasAny) return t;
  let out = t;
  if (family.titia.trim()) {
    out = out.replace(new RegExp(`(?<![${L}])titia(?![${L}])`, 'giu'), family.titia.trim());
  }
  if (family.vovo.trim()) {
    out = out.replace(new RegExp(`(?<![${L}])vov[óo](?![${L}])`, 'giu'), family.vovo.trim());
  }
  if (family.professora.trim()) {
    out = out.replace(new RegExp(`(?<![${L}])professora(?![${L}])`, 'giu'), `professora ${family.professora.trim()}`);
  }
  // prima/primo: artigos concordam com o gênero escolhido
  if (family.primoMenino || family.primo.trim()) {
    const name = family.primo.trim() || 'primo';
    out = out.replace(new RegExp(`(?<![${L}])(com a|para a|pela|da|na|à|a) prima(?![${L}])`, 'giu'), (_m, art: string) => {
      const a = art.toLowerCase();
      if (family.primoMenino) return `${ART_BOY[a] ?? a} ${name}`;
      return `${a} ${name}`;
    });
    out = out.replace(new RegExp(`(?<![${L}])prim[ao](?![${L}])`, 'giu'), name);
  }
  return out;
}
