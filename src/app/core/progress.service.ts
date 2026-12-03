import { DEFAULT_FAMILY, Family, setFamily } from './family';
import { Week, setWeek } from './week';
import { Injectable, computed, effect, signal } from '@angular/core';
import { APP_CONFIG } from './app-config';

export type MoodId = 'feliz' | 'calmo' | 'cansado' | 'triste' | 'bravo' | 'medo';

export interface Settings {
  music: boolean;
  sfx: boolean;
  voice: boolean;
  quality: 'auto' | 'alta' | 'leve';
  calmMotion: boolean; // menos brilhos e confete
  freeOrder: boolean; // criança escolhe a ordem (nas fases em que dá)
  surprises: boolean; // bichinhos engraçados que passeiam ao terminar uma etapa
  topColor: number; // cor favorita da camisa (0 = padrão)
}

/** Condições informadas pelos pais (opcional, dado sensível: só serve para adaptar o jogo e o relatório) */
export type Condition = 'tea' | 'tdah' | 'down' | 'linguagem' | 'dI' | 'visual' | 'auditiva' | 'dislexia' | 'outra';
/** Nível de suporte do autismo (DSM-5): 0 = não informado; 1, 2 ou 3 */
export type AutismLevel = 0 | 1 | 2 | 3;

/** Estado de uma habilidade educativa (letras, números, memória...) */
export interface SkillState {
  lvl: number; // nível atual (1 a 5)
  tot: number; // respostas no total
  ok: number; // acertos de primeira
  streak: number; // acertos de primeira seguidos neste nível
  miss: number; // erros seguidos de primeira neste nível
  last: number; // última vez que treinou
}

/** Uma resposta num desafio: serve para o relatório (últimas 600 por criança) */
export interface AnswerEvent {
  t: number;
  s: string; // habilidade
  l: number; // nível em que foi feita
  ok: 0 | 1; // acertou de primeira?
  k: number; // tentativas até acertar
  ms: number; // tempo até acertar
}

export interface LevelResult {
  stars: number;
  plays: number;
  helps: number; // quantas vezes pediu ajuda na última vez
  secs: number;
}

/** peq = 3 a 5 anos (mais ajuda, voz mais lenta, 2 opções) · med = 6 a 9 · gra = 10 anos ou mais (menos ajuda, mais desafio) */
export type AgeBand = 'peq' | 'med' | 'gra';

export interface Profile {
  avatar: 'menino' | 'menina';
  pets: string[];
  levels: Record<string, LevelResult>;
  stickers: string[];
  quizRight: number;
  quizWrong: number;
  prompt: number; // 3 = muita ajuda ... 0 = sozinho
  moods: { t: number; m: MoodId }[];
  streak: number;
  lastDay: string;
  totalSecs: number;
  storiesHeard: string[]; // histórias de dormir que a mamãe já contou
  family: Family; // nomes da titia, da vovó e do primo/prima
  ageBand: AgeBand; // faixa de idade: ajusta ajuda, ritmo da voz e desafios
  week: Week; // o que tem em cada dia da semana (0 = domingo)
  ageAt: number; // idade (em anos) quando os pais informaram; 0 = não informada
  ageSetAt: number; // momento em que a idade foi informada (a idade "anda" sozinha com o tempo)
  conditions: Condition[];
  autismLevel: AutismLevel;
  healthConsentAt: number; // quando os pais aceitaram guardar a condição (0 = não aceitou)
  ageFilter: boolean; // mostrar só as fases certas para a idade
  skills: Record<string, SkillState>;
  events: AnswerEvent[];
}

const YEAR_MS = 365.25 * 86400000;
const BAND_AGE: Record<AgeBand, number> = { peq: 4, med: 7.5, gra: 11 };
/** Idade em anos (com casa decimal). Sem idade informada, usa o meio da faixa. */
export function ageOf(p: Pick<Profile, 'ageAt' | 'ageSetAt' | 'ageBand'>): number {
  if (!p.ageAt) return BAND_AGE[p.ageBand] ?? 7.5;
  return p.ageAt + Math.max(0, Date.now() - p.ageSetAt) / YEAR_MS;
}
export const bandForAge = (age: number): AgeBand => (age < 6 ? 'peq' : age < 10 ? 'med' : 'gra');

/** Uma criança que joga neste aparelho (cada uma tem o seu progresso) */
export interface ChildRec {
  id: string;
  name: string;
  profile: Profile;
}

/** Cadastro dos pais (guardado só neste aparelho; o PIN é guardado embaralhado) */
export interface ParentRec {
  name: string;
  email: string;
  salt: string;
  pinHash: string;
  createdAt: number;
  consentAt: number;
  legalVersion: number;
  wantsNews: boolean;
}

export interface PlanRec {
  tier: 'free' | 'premium';
  since: number;
  waitlist: boolean; // pediu para ser avisado quando houver plano pago
}

/** Pacote que vai para a nuvem (família inteira, sem a criança ativa deste aparelho) */
export interface CloudBlob {
  v: 3;
  savedAt: number;
  settings: Settings;
  children: ChildRec[];
  parent: ParentRec | null;
  plan: PlanRec;
}

interface Store {
  v: 3;
  savedAt?: number;
  settings: Settings;
  children: ChildRec[];
  activeId: string;
  parent: ParentRec | null;
  plan: PlanRec;
}

const KEY_V3 = 'runtinetea.v3';
const KEY_V2 = 'runtinetea.v2'; // versão antiga (uma criança só): é convertida sozinha
const NAME_KEY = 'runtinetea.nome';

const DEFAULT_SETTINGS: Settings = { music: true, sfx: true, voice: true, quality: 'auto', calmMotion: false, freeOrder: false, surprises: true, topColor: 0 };
const DEFAULT_PROFILE: Profile = {
  avatar: 'menino', pets: ['cachorro'], levels: {}, stickers: [], quizRight: 0, quizWrong: 0,
  prompt: 3, moods: [], streak: 0, lastDay: '', totalSecs: 0, storiesHeard: [], family: { ...DEFAULT_FAMILY }, ageBand: 'med', week: {},
  ageAt: 0, ageSetAt: 0, conditions: [], autismLevel: 0, healthConsentAt: 0, ageFilter: true, skills: {}, events: [],
};
const DEFAULT_PLAN: PlanRec = { tier: 'free', since: Date.now(), waitlist: false };

const freshProfile = (over: Partial<Profile> = {}): Profile => ({
  ...DEFAULT_PROFILE, levels: {}, stickers: [], moods: [], storiesHeard: [], pets: ['cachorro'], family: { ...DEFAULT_FAMILY }, conditions: [], skills: {}, events: [], ...over,
});
const mergeProfile = (p?: Partial<Profile>): Profile => ({ ...freshProfile(), ...(p ?? {}), family: { ...DEFAULT_FAMILY, ...(p?.family ?? {}) } });

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Progresso salvo no aparelho (localStorage): várias crianças (cada uma com estrelas, figurinhas e
 * nomes da família), ajustes, cadastro dos pais e plano. Nada sai do aparelho.
 * `profile` é sempre o progresso da criança que está jogando agora.
 */
@Injectable({ providedIn: 'root' })
export class ProgressService {
  readonly settings = signal<Settings>({ ...DEFAULT_SETTINGS });
  readonly profile = signal<Profile>(freshProfile());
  readonly children = signal<ChildRec[]>([]);
  readonly activeId = signal('');
  readonly parent = signal<ParentRec | null>(null);
  readonly plan = signal<PlanRec>({ ...DEFAULT_PLAN });

  readonly activeName = computed(() => this.children().find((c) => c.id === this.activeId())?.name ?? '');
  readonly totalStars = computed(() => Object.values(this.profile().levels).reduce((a, l) => a + l.stars, 0));

  constructor() {
    this.load();
    setFamily(this.profile().family);
    effect(() => setWeek(this.profile().week)); // as fases leem a semana da criança que está jogando
    setWeek(this.profile().week);
    if (this.activeId()) this.touchDay();
  }

  // ------------------------------------------------------------------ salvar e carregar
  private load(): void {
    try {
      const raw = localStorage.getItem(KEY_V3);
      if (raw) {
        const d = JSON.parse(raw) as Partial<Store>;
        this.settings.set({ ...DEFAULT_SETTINGS, ...d.settings });
        const kids = (d.children ?? []).map((c) => ({ ...c, profile: mergeProfile(c.profile) }));
        this.children.set(kids);
        this.parent.set(d.parent ?? null);
        this.plan.set({ ...DEFAULT_PLAN, ...(d.plan ?? {}) });
        this.savedAt = d.savedAt ?? 0;
        const active = kids.find((c) => c.id === d.activeId) ?? kids[0];
        if (active) {
          this.activeId.set(active.id);
          this.profile.set(active.profile);
        }
        return;
      }
      const old = localStorage.getItem(KEY_V2);
      if (old) {
        // versão antiga: uma criança só. Vira a primeira criança da lista.
        const d = JSON.parse(old);
        this.settings.set({ ...DEFAULT_SETTINGS, ...d.s });
        const name = (localStorage.getItem(NAME_KEY) ?? '').trim() || 'Criança';
        const rec: ChildRec = { id: newId(), name, profile: mergeProfile(d.p) };
        this.children.set([rec]);
        this.activeId.set(rec.id);
        this.profile.set(rec.profile);
        this.persist();
      }
    } catch {
      /* sem armazenamento: segue sem salvar */
    }
  }

  /** momento do último salvamento local (a nuvem compara com este número) */
  savedAt = 0;
  /** a nuvem se registra aqui para ser avisada a cada salvamento */
  onSaved?: (blob: CloudBlob) => void;

  exportBlob(): CloudBlob {
    return { v: 3, savedAt: this.savedAt, settings: this.settings(), children: this.children(), parent: this.parent(), plan: this.plan() };
  }

  /** Troca os dados deste aparelho pelos da nuvem (mantém a criança ativa, se ela ainda existir) */
  importBlob(b: CloudBlob): void {
    if (!b || b.v !== 3 || !Array.isArray(b.children) || !b.children.length) return;
    const keep = this.activeId();
    this.children.set(b.children.map((c) => ({ ...c, profile: mergeProfile(c.profile) })));
    this.parent.set(b.parent ?? null);
    this.plan.set(b.plan ?? this.plan());
    this.settings.set({ ...this.settings(), ...(b.settings ?? {}) });
    const id = this.children().some((c) => c.id === keep) ? keep : this.children()[0].id;
    this.activeId.set(id);
    this.profile.set(this.children().find((c) => c.id === id)!.profile);
    setFamily(this.profile().family);
    const bak = this.onSaved;
    this.onSaved = undefined; // não devolver à nuvem o que acabou de vir dela
    this.persist();
    this.savedAt = b.savedAt;
    this.onSaved = bak;
  }

  private persist(): void {
    // o progresso da criança ativa vive em `profile`; copia para a lista antes de salvar
    const id = this.activeId();
    if (id) this.children.update((list) => list.map((c) => (c.id === id ? { ...c, profile: this.profile() } : c)));
    try {
      this.savedAt = Date.now();
      const store: Store = { v: 3, savedAt: this.savedAt, settings: this.settings(), children: this.children(), activeId: id, parent: this.parent(), plan: this.plan() };
      localStorage.setItem(KEY_V3, JSON.stringify(store));
      this.onSaved?.(this.exportBlob());
    } catch {
      /* ignora */
    }
  }

  setSetting<K extends keyof Settings>(k: K, v: Settings[K]): void {
    this.settings.update((s) => ({ ...s, [k]: v }));
    this.persist();
  }

  patchProfile(p: Partial<Profile>): void {
    this.profile.update((x) => ({ ...x, ...p }));
    this.persist();
  }

  // ------------------------------------------------------------------ crianças
  /** Cria uma criança nova e já passa a jogar com ela */
  addChild(name: string, avatar: 'menino' | 'menina', pets: string[] = ['cachorro'], band: AgeBand = 'med', age = 0): string {
    this.persist();
    if (age > 0) band = bandForAge(age);
    const rec: ChildRec = { id: newId(), name: name.trim() || 'Criança', profile: freshProfile({ avatar, pets, ageBand: band, prompt: band === 'gra' ? 1 : 3, ageAt: age > 0 ? age : 0, ageSetAt: age > 0 ? Date.now() : 0 }) };
    this.children.update((l) => [...l, rec]);
    this.activeId.set(rec.id);
    this.profile.set(rec.profile);
    setFamily(rec.profile.family);
    this.touchDay();
    this.persist();
    return rec.id;
  }

  /** Troca a criança que está jogando */
  switchChild(id: string): void {
    const c = this.children().find((x) => x.id === id);
    if (!c) return;
    this.persist(); // guarda o progresso de quem estava jogando
    this.activeId.set(id);
    this.profile.set(c.profile);
    setFamily(c.profile.family);
    this.touchDay();
    this.persist();
  }

  renameChild(id: string, name: string): void {
    const n = name.trim();
    if (!n) return;
    this.children.update((l) => l.map((c) => (c.id === id ? { ...c, name: n } : c)));
    this.persist();
  }

  /** Apaga uma criança (e todo o progresso dela) */
  deleteChild(id: string): void {
    this.persist();
    const rest = this.children().filter((c) => c.id !== id);
    this.children.set(rest);
    if (this.activeId() === id) {
      const next = rest[0];
      this.activeId.set(next?.id ?? '');
      this.profile.set(next ? next.profile : freshProfile());
      setFamily(this.profile().family);
    }
    this.persist();
  }

  /** Recomeça todas as fases de uma criança (mantém o nome, o personagem e os bichinhos) */
  resetChild(id: string): void {
    this.persist();
    const c = this.children().find((x) => x.id === id);
    if (!c) return;
    const q = c.profile;
    const fresh = freshProfile({
      avatar: q.avatar, pets: [...q.pets], family: q.family, ageBand: q.ageBand, prompt: q.ageBand === 'gra' ? 1 : 3,
      ageAt: q.ageAt, ageSetAt: q.ageSetAt, conditions: [...q.conditions], autismLevel: q.autismLevel, healthConsentAt: q.healthConsentAt,
      ageFilter: q.ageFilter, skills: q.skills, events: q.events, // o histórico de aprendizagem (relatório) continua
    });
    this.children.update((l) => l.map((x) => (x.id === id ? { ...x, profile: fresh } : x)));
    if (this.activeId() === id) this.profile.set(fresh);
    this.persist();
  }

  /** Recomeça as fases de todas as crianças */
  resetAllChildren(): void {
    this.children().forEach((c) => this.resetChild(c.id));
  }

  /** Mantido por compatibilidade: recomeça a criança que está jogando */
  reset(): void {
    if (this.activeId()) this.resetChild(this.activeId());
  }

  childStars(c: ChildRec): number {
    const p = c.id === this.activeId() ? this.profile() : c.profile;
    return Object.values(p.levels).reduce((a, l) => a + l.stars, 0);
  }

  // ------------------------------------------------------------------ cadastro dos pais
  /** Cria o cadastro dos pais (guardado só neste aparelho). Devolve um texto de erro, ou '' se deu certo. */
  async registerParent(name: string, email: string, pin: string, wantsNews: boolean, consent: boolean): Promise<string> {
    const n = name.trim();
    const e = email.trim().toLowerCase();
    if (n.length < 2) return 'Escreva o seu nome.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Esse e-mail parece estar errado.';
    if (!/^\d{4}$/.test(pin)) return 'O PIN precisa ter 4 números.';
    if (!consent) return 'Para continuar, aceite os termos e a política de privacidade.';
    const salt = newId();
    const pinHash = await sha256(salt + pin);
    this.parent.set({ name: n, email: e, salt, pinHash, createdAt: Date.now(), consentAt: Date.now(), legalVersion: APP_CONFIG.legalVersion, wantsNews });
    this.persist();
    return '';
  }

  async verifyPin(pin: string): Promise<boolean> {
    const p = this.parent();
    if (!p) return false;
    return (await sha256(p.salt + pin)) === p.pinHash;
  }

  async changePin(pin: string): Promise<string> {
    const p = this.parent();
    if (!p) return 'Faça o cadastro primeiro.';
    if (!/^\d{4}$/.test(pin)) return 'O PIN precisa ter 4 números.';
    const salt = newId();
    this.parent.set({ ...p, salt, pinHash: await sha256(salt + pin) });
    this.persist();
    return '';
  }

  setWantsNews(v: boolean): void {
    const p = this.parent();
    if (!p) return;
    this.parent.set({ ...p, wantsNews: v });
    this.persist();
  }

  removeParent(): void {
    this.parent.set(null);
    this.persist();
  }

  /** A nuvem (admin) pode liberar o plano Pro para esta família */
  setTier(tier: 'free' | 'premium'): void {
    if (this.plan().tier === tier) return;
    this.plan.update((x) => ({ ...x, tier, since: Date.now() }));
    this.persist();
  }

  setWaitlist(v: boolean): void {
    this.plan.update((x) => ({ ...x, waitlist: v }));
    this.persist();
  }

  /** Pais informam idade, condições e nível de suporte (opcional). `age` em anos. */
  setChildInfo(id: string, info: { age?: number; conditions?: Condition[]; autismLevel?: AutismLevel; ageFilter?: boolean }): void {
    this.persist();
    const apply = (p: Profile): Profile => {
      const n: Profile = { ...p };
      if (info.age !== undefined && info.age > 0) {
        n.ageAt = info.age;
        n.ageSetAt = Date.now();
        n.ageBand = bandForAge(info.age);
      }
      if (info.conditions) {
        n.conditions = [...info.conditions];
        n.healthConsentAt = info.conditions.length || info.autismLevel ? Date.now() : 0;
        if (!info.conditions.includes('tea')) n.autismLevel = 0;
      }
      if (info.autismLevel !== undefined && (n.conditions.includes('tea') || info.autismLevel === 0)) n.autismLevel = info.autismLevel;
      if (info.ageFilter !== undefined) n.ageFilter = info.ageFilter;
      return n;
    };
    this.children.update((l) => l.map((c) => (c.id === id ? { ...c, profile: apply(c.profile) } : c)));
    if (this.activeId() === id) this.profile.update(apply);
    this.persist();
  }

  /** Guarda uma resposta de desafio e atualiza a habilidade (escada: sobe com 3 acertos, desce com 2 erros) */
  logAnswer(skill: string, level: number, firstTry: boolean, tries: number, ms: number, maxLevel = 5, minLevel = 1): void {
    this.profile.update((p) => {
      const old = p.skills[skill] ?? { lvl: level, tot: 0, ok: 0, streak: 0, miss: 0, last: 0 };
      const st: SkillState = { ...old, tot: old.tot + 1, ok: old.ok + (firstTry ? 1 : 0), last: Date.now() };
      if (firstTry) {
        st.streak = old.streak + 1;
        st.miss = 0;
      } else {
        st.miss = old.miss + 1;
        st.streak = 0;
      }
      if (st.streak >= 3 && st.lvl < maxLevel) {
        st.lvl += 1;
        st.streak = 0;
      } else if (st.miss >= 2 && st.lvl > minLevel) {
        st.lvl -= 1;
        st.miss = 0;
      }
      const ev: AnswerEvent = { t: Date.now(), s: skill, l: level, ok: firstTry ? 1 : 0, k: tries, ms: Math.min(ms, 120000) };
      return { ...p, skills: { ...p.skills, [skill]: st }, events: [...p.events.slice(-599), ev] };
    });
    this.persist();
  }

  // ------------------------------------------------------------------ jogo
  stars(id: string): number {
    return this.profile().levels[id]?.stars ?? 0;
  }

  /** Fase liberada: a primeira sempre; as outras quando a anterior tem ao menos 1 estrela */
  unlocked(index: number, ids: string[]): boolean {
    return index === 0 || this.stars(ids[index - 1]) >= 1;
  }

  /** Define o que tem num dia da semana (day 0 = domingo) para a criança que está jogando */
  setWeekDay(day: number, items: string[]): void {
    const week = { ...this.profile().week, [String(day)]: items.slice(0, 4) };
    this.patchProfile({ week });
  }

  /** O responsável leu e aceitou a versão atual dos termos e da privacidade */
  acceptLegal(): void {
    const p = this.parent();
    if (!p) return;
    this.parent.set({ ...p, legalVersion: APP_CONFIG.legalVersion, consentAt: Date.now() });
    this.persist();
  }

  /** Muda a faixa de idade de uma criança */
  setAgeBand(id: string, band: AgeBand): void {
    this.persist();
    this.children.update((l) => l.map((c) => (c.id === id ? { ...c, profile: { ...c.profile, ageBand: band } } : c)));
    if (this.activeId() === id) this.profile.update((p) => ({ ...p, ageBand: band }));
    this.persist();
  }

  /** Dá o resultado de uma fase a outra criança (quando jogam juntas no mesmo aparelho) */
  recordForChild(id: string, levelId: string, stars: number, secs: number): void {
    if (id === this.activeId()) return;
    this.children.update((l) =>
      l.map((c) => {
        if (c.id !== id) return c;
        const old = c.profile.levels[levelId];
        return { ...c, profile: { ...c.profile, levels: { ...c.profile.levels, [levelId]: { stars: Math.max(old?.stars ?? 0, stars), plays: (old?.plays ?? 0) + 1, helps: 0, secs } }, totalSecs: c.profile.totalSecs + secs } };
      })
    );
    this.persist();
  }

  recordLevel(id: string, stars: number, helps: number, secs: number): void {
    const old = this.profile().levels[id];
    const best = Math.max(old?.stars ?? 0, stars);
    this.profile.update((p) => ({
      ...p,
      levels: { ...p.levels, [id]: { stars: best, plays: (old?.plays ?? 0) + 1, helps, secs } },
      totalSecs: p.totalSecs + secs,
    }));
    this.persist();
  }

  addSticker(id: string): boolean {
    if (this.profile().stickers.includes(id)) return false;
    this.profile.update((p) => ({ ...p, stickers: [...p.stickers, id] }));
    this.persist();
    return true;
  }

  /** Guarda os nomes da família (titia, vovó, primo/prima) */
  saveFamily(f: Partial<Family>): void {
    const next = { ...this.profile().family, ...f };
    this.profile.update((p) => ({ ...p, family: next }));
    setFamily(next);
    this.persist();
  }

  addStoryHeard(id: string): void {
    if (this.profile().storiesHeard.includes(id)) return;
    this.profile.update((p) => ({ ...p, storiesHeard: [...p.storiesHeard, id] }));
    this.persist();
  }

  logQuiz(right: boolean): void {
    this.profile.update((p) => ({ ...p, quizRight: p.quizRight + (right ? 1 : 0), quizWrong: p.quizWrong + (right ? 0 : 1) }));
    this.persist();
  }

  logMood(m: MoodId): void {
    this.profile.update((p) => ({ ...p, moods: [...p.moods.slice(-29), { t: Date.now(), m }] }));
    this.persist();
  }

  /** Ajuda que vai diminuindo (ou aumentando) conforme a criança vai bem */
  adjustPrompt(delta: number): void {
    this.profile.update((p) => ({ ...p, prompt: Math.max(0, Math.min(3, p.prompt + delta)) }));
    this.persist();
  }

  private touchDay(): void {
    const p = this.profile();
    const t = today();
    if (p.lastDay === t) return;
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    this.profile.update((x) => ({ ...x, streak: x.lastDay === y ? x.streak + 1 : 1, lastDay: t }));
    this.persist();
  }

  /** Texto do relatório para pais e terapeutas */
  report(name: string, levelNames: Record<string, string>): string {
    const p = this.profile();
    const lines = [`Relatório - ${name || 'criança'} (${new Date().toLocaleDateString('pt-BR')})`, ''];
    lines.push(`Sequência de dias: ${p.streak} | Estrelas: ${this.totalStars()} | Figurinhas: ${p.stickers.length}`);
    lines.push(`Histórias de dormir ouvidas: ${p.storiesHeard.length}`);
    lines.push(`Tempo total jogado: ${Math.round(p.totalSecs / 60)} min`);
    const lv = ['Muita ajuda', 'Ajuda média', 'Pouca ajuda', 'Sozinho(a)'];
    lines.push(`Nível de ajuda atual: ${lv[3 - p.prompt]}`);
    const tot = p.quizRight + p.quizWrong;
    lines.push(`Desafios: ${p.quizRight} acertos em ${tot} tentativas${tot ? ` (${Math.round((p.quizRight / tot) * 100)}%)` : ''}`);
    lines.push('', 'Fases:');
    for (const [id, r] of Object.entries(p.levels)) {
      lines.push(`- ${levelNames[id] ?? id}: ${r.stars} estrela(s), jogou ${r.plays}x, pedidos de ajuda na última vez: ${r.helps}`);
    }
    lines.push('', 'Como estava se sentindo (últimos registros):');
    p.moods.slice(-7).forEach((m) => lines.push(`- ${new Date(m.t).toLocaleDateString('pt-BR')}: ${m.m}`));
    return lines.join('\n');
  }
}