import { Injectable, inject } from '@angular/core';
import { adaptFor } from './adapt';
import { Ctx, Domain, GENERATORS, NUM_NAMES, SKILLS, SKILL_BY_ID, SkillDef, expectedLevel, letterRead } from './learning-data';
import { ProgressService, ageOf } from './progress.service';
import { Question } from './quiz-bank';
import { ROOMS } from '../scenes/catalog';

/**
 * Escolhe os desafios depois de cada rotina: uma habilidade de português, uma de números e uma de
 * cognição (mais emoções ou um desafio da própria rotina). O nível de cada habilidade é adaptado:
 * começa um pouco abaixo do esperado para a idade (aprendizagem sem erro), sobe com 3 acertos de
 * primeira e desce com 2 erros seguidos.
 */
@Injectable({ providedIn: 'root' })
export class LearningService {
  private progress = inject(ProgressService);

  age(): number {
    return ageOf(this.progress.profile());
  }

  adapt() {
    return adaptFor(this.progress.profile());
  }

  eligible(domain: Domain): SkillDef[] {
    const age = this.age();
    return SKILLS.filter((s) => s.domain === domain && age + 0.25 >= s.minAge);
  }

  /** nível atual, mínimo e máximo permitido para essa criança */
  range(sk: SkillDef): { lvl: number; max: number } {
    const p = this.progress.profile();
    const ad = adaptFor(p);
    const exp = expectedLevel(sk, this.age());
    const shift = ad.shift + (sk.domain === 'pt' ? ad.ptShift : 0);
    const start = Math.max(1, Math.min(5, exp - 1 - shift));
    const max = Math.max(start, Math.min(5, exp + 2));
    const cur = p.skills[sk.id]?.lvl ?? start;
    return { lvl: Math.max(1, Math.min(max, cur)), max };
  }

  private chooseSkill(domain: Domain, steps: number): SkillDef | undefined {
    const p = this.progress.profile();
    let list = this.eligible(domain);
    if (steps < 2) list = list.filter((s) => s.id !== 'cog.sequencia');
    if (!list.length) return undefined;
    // quem treinou há mais tempo (ou nunca) vai primeiro; empate sorteia
    const scored = list.map((s) => ({ s, k: (p.skills[s.id]?.last ?? 0) + Math.random() }));
    scored.sort((a, b) => a.k - b.k);
    return scored[0].s;
  }

  /** Monta os desafios da rotina que acabou. `contextual` são as perguntas antigas dessa fase. */
  build(roomId: string, name: string, contextual: Question[]): Question[] {
    const ad = this.adapt();
    const room = ROOMS.find((r) => r.id === roomId);
    const steps = (room?.steps ?? []).map((s) => ({ icon: s.icon, label: s.label }));
    const ctx: Ctx = { roomId, name, r: Math.random, memMul: ad.memMul, steps };
    const order: ('pt' | 'num' | 'cog' | 'ctx' | 'soc')[] = ['pt', 'num', 'cog', 'ctx', 'soc'];
    const out: Question[] = [];
    for (const slot of order) {
      if (out.length >= ad.nQuestions) break;
      if (slot === 'ctx') {
        if (contextual.length) out.push(contextual[Math.floor(Math.random() * contextual.length)]);
        continue;
      }
      const sk = this.chooseSkill(slot, steps.length);
      if (!sk) continue;
      const { lvl } = this.range(sk);
      try {
        const q = GENERATORS[sk.id](lvl, ctx);
        if (out.some((x) => x.say === q.say)) continue;
        out.push({ ...q, skill: sk.id, lvl });
      } catch {
        /* se um gerador falhar, a rotina segue sem esse desafio */
      }
    }
    return out;
  }

  /** Registra a resposta certa (depois de `tries` tentativas) */
  record(q: Question, tries: number, ms: number): void {
    if (!q.skill || !q.lvl) return;
    const sk = SKILL_BY_ID[q.skill];
    if (!sk) return;
    this.progress.logAnswer(q.skill, q.lvl, tries === 1, tries, ms, this.range(sk).max, 1);
  }

  /** A palavra-chave de uma etapa (ex.: "Escovar os dentes" vira DENTES) */
  keyword(label: string): { word: string; first: string; rest: string } | null {
    const w = label.replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter((x) => x.length > 2).pop();
    if (!w) return null;
    const word = w.toUpperCase();
    return { word, first: word[0], rest: word.slice(1) };
  }

  /** O que aparece e é falado DURANTE a rotina: número do passo, palavra-chave e a letra que ela começa */
  stepLearning(roomId: string, idx: number): { n: number; total: number; word: string; first: string; rest: string; say: string } | null {
    const room = ROOMS.find((r) => r.id === roomId);
    const st = room?.steps[idx];
    if (!room || !st) return null;
    const k = this.keyword(st.label);
    if (!k) return null;
    const total = room.steps.length;
    const say = `${k.word.toLowerCase()}. Começa com a letra ${letterRead(k.first)}. Esse é o passo ${NUM_NAMES[idx + 1] ?? idx + 1} de ${NUM_NAMES[total] ?? total}.`;
    return { n: idx + 1, total, ...k, say };
  }

  /** Uma frase curta, depois de cada etapa, que ensina uma letra, um número ou uma contagem */
  stepTip(roomId: string, idx: number): string {
    if (this.age() >= 8) return '';
    const room = ROOMS.find((r) => r.id === roomId);
    const st = room?.steps[idx];
    if (!room || !st) return '';
    const k = this.keyword(st.label);
    const total = room.steps.length;
    const kind = idx % 3;
    if (kind === 1 || !k) return `Esse foi o passo ${NUM_NAMES[idx + 1] ?? idx + 1} de ${NUM_NAMES[total] ?? total}.`;
    if (kind === 0) return `${k.word.toLowerCase()} começa com a letra ${letterRead(k.first)}.`;
    return `A palavra ${k.word.toLowerCase()} tem ${NUM_NAMES[k.word.length] ?? k.word.length} letras.`;
  }
}
