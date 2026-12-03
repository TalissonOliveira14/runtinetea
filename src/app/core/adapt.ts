import { Profile } from './progress.service';

/**
 * Adaptações de APOIO do jogo, conforme a idade e o que os pais informaram (opcional).
 * São ajustes conservadores de acessibilidade (mais tempo, menos opções, voz mais lenta, menos desafios
 * por vez). Não são tratamento e não definem diagnóstico: a criança sempre pode subir de nível.
 */
export interface Adapt {
  /** quantos desafios depois de cada fase */
  nQuestions: number;
  /** máximo de opções por pergunta */
  maxOpts: number;
  /** multiplicador do tempo para memorizar */
  memMul: number;
  /** quantos níveis abaixo do esperado pela idade começa (para ganhar confiança) */
  shift: number;
  /** o mesmo, só para letras e leitura (fala e leitura) */
  ptShift: number;
  /** multiplicador da velocidade da voz */
  voiceRate: number;
  /** ajuda inicial (3 = muita ... 0 = sozinho) */
  startPrompt: number;
}

export function adaptFor(p: Pick<Profile, 'conditions' | 'autismLevel' | 'ageBand'>): Adapt {
  const a: Adapt = { nQuestions: 4, maxOpts: p.ageBand === 'peq' ? 2 : 3, memMul: 1, shift: 0, ptShift: 0, voiceRate: 1, startPrompt: p.ageBand === 'gra' ? 1 : 3 };
  const has = (c: string) => (p.conditions as string[]).includes(c);
  if (has('tea')) {
    if (p.autismLevel === 1) a.memMul = 1.2;
    if (p.autismLevel === 2) Object.assign(a, { shift: 1, maxOpts: 2, memMul: 1.5, voiceRate: 0.92, startPrompt: 3 });
    if (p.autismLevel === 3) Object.assign(a, { shift: 1, maxOpts: 2, memMul: 2, nQuestions: 3, voiceRate: 0.85, startPrompt: 3 });
  }
  if (has('tdah')) {
    a.nQuestions = Math.min(a.nQuestions, 3);
    a.memMul = Math.max(a.memMul, 1.2);
  }
  if (has('down') || has('dI')) {
    a.shift = Math.max(a.shift, 1);
    a.maxOpts = 2;
    a.memMul = Math.max(a.memMul, 1.5);
    a.voiceRate = Math.min(a.voiceRate, 0.92);
    a.startPrompt = 3;
  }
  if (has('linguagem')) {
    a.ptShift = 1;
    a.voiceRate = Math.min(a.voiceRate, 0.9);
  }
  if (has('dislexia')) a.ptShift = Math.max(a.ptShift, 1);
  return a;
}
