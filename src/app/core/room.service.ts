import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AAC_FLAT } from './aac-data';
import { APP_CONFIG } from './app-config';
import { CloudService, SbChannel } from './cloud.service';
import { ProgressService } from './progress.service';
import { RoutineService } from './routine.service';
import { ROOMS } from '../scenes/catalog';

export interface Member {
  key: string;
  name: string;
  avatar: 'menino' | 'menina';
  lv: string; // nome da fase
  icon: string;
  st: number; // passos feitos
  tot: number;
  done: boolean;
  t?: number; // quando entrou (para limitar a sala)
  ri?: number; // índice da fase em que está
}

/** Limite de aparelhos por sala (configurável em app-config.ts); quem passa do limite é avisado e sai */
export const MAX_DEVICES = APP_CONFIG.maxDevices;

export interface Invite {
  from: string;
  ri: number;
  name: string;
  icon: string;
}

export interface Bubble {
  id: number;
  who: string;
  text: string;
  big?: string;
}

export const REACTIONS = ['🎉', '👏', '❤️', '😂', '👍', '🌟', '🤗', '😮'];
const WORDS = ['GATO', 'LUA', 'SOL', 'PATO', 'URSO', 'FLOR', 'SAPO', 'NUVEM', 'ESTRELA', 'COELHO'];

/** Bloqueia links, e-mails e números de telefone no texto livre (que só existe se os pais ligarem) */
export function safeText(t: string): string | null {
  const s = t.trim().slice(0, 80);
  if (!s) return null;
  if (/https?:|www\.|@|\.com|\.br|\d{5,}|(\d\D*){8,}/i.test(s)) return null;
  return s;
}

/**
 * Sala online: crianças em aparelhos diferentes, cada uma na sua rotina, se vendo e se falando.
 * Regras de segurança:
 *  - a sala só existe por código, criado por um adulto logado com o Google; não há lista pública;
 *  - a criança aparece só com o apelido e o avatar;
 *  - mensagens são figuras da prancha (lista fixa) e emojis; texto livre só se os pais ligarem, com filtro;
 *  - qualquer um pode ser silenciado e os pais podem sair da sala a qualquer momento.
 */
@Injectable({ providedIn: 'root' })
export class RoomService {
  private cloud = inject(CloudService);
  private progress = inject(ProgressService);
  private routine = inject(RoutineService);

  readonly code = signal('');
  readonly members = signal<Member[]>([]);
  readonly feed = signal<Bubble[]>([]);
  readonly connected = signal(false);
  readonly error = signal('');
  readonly textAllowed = signal(false);
  readonly muted = signal<string[]>([]);
  readonly myKey = 'k' + Math.random().toString(36).slice(2, 8);

  readonly invite = signal<Invite | null>(null);
  private joinedAt = Date.now();
  private inviteTimer?: number;
  /** progresso do time: todos que estão na MESMA fase que eu (inclusive eu) */
  readonly team = computed(() => {
    const ri = this.routine.roomIndex();
    const mine = this.routine.done();
    const same = this.members().filter((m) => m.ri === ri);
    const st = mine.filter(Boolean).length + same.reduce((a, m) => a + m.st, 0);
    const tot = mine.length + same.reduce((a, m) => a + m.tot, 0);
    const size = same.length + 1;
    const allDone = this.routine.roomDone() && same.every((m) => m.done);
    return { size, st, tot, pct: tot ? Math.round((st / tot) * 100) : 0, allDone };
  });
  private teamCheered = false;

  private ch?: SbChannel;
  private n = 1;
  private wasDone = false;

  constructor() {
    // mantém "o que eu estou fazendo" atualizado para os outros
    effect(() => {
      this.routine.roomIndex();
      this.routine.done();
      this.progress.activeId();
      if (this.connected()) void this.track();
    });
    effect(() => {
      const t = this.team();
      if (this.connected() && t.size >= 2 && t.allDone && !this.teamCheered) {
        this.teamCheered = true;
        this.push('Time', 'Todo o time terminou a rotina juntos!', '🏆');
      }
      if (!t.allDone) this.teamCheered = false;
    });
    effect(() => {
      const d = this.routine.roomDone();
      if (this.connected() && d && !this.wasDone) this.cheer();
      this.wasDone = d;
    });
  }

  get available(): boolean {
    return this.cloud.enabled && !!this.cloud.user();
  }

  private newCode(): string {
    return WORDS[Math.floor(Math.random() * WORDS.length)] + '-' + String(100 + Math.floor(Math.random() * 900));
  }

  async create(): Promise<boolean> {
    const sb = this.cloud.client;
    const u = this.cloud.user();
    if (!sb || !u) return this.fail('Entre com a conta Google primeiro.');
    const code = this.newCode();
    const { error } = await sb.from('rooms').insert({ code, owner: u.id, expires_at: new Date(Date.now() + 4 * 3600 * 1000).toISOString() });
    if (error) return this.fail('Não consegui criar a sala. Confira a configuração da nuvem.');
    return this.connect(code);
  }

  async join(raw: string): Promise<boolean> {
    const sb = this.cloud.client;
    if (!sb || !this.cloud.user()) return this.fail('Entre com a conta Google primeiro.');
    const code = raw.trim().toUpperCase();
    const { data, error } = await sb.from('rooms').select('code,expires_at').eq('code', code).maybeSingle();
    if (error || !data || new Date(data.expires_at).getTime() < Date.now()) return this.fail('Essa sala não existe ou já fechou.');
    return this.connect(code);
  }

  private fail(msg: string): boolean {
    this.error.set(msg);
    return false;
  }

  private connect(code: string): boolean {
    const sb = this.cloud.client;
    if (!sb) return false;
    this.leave();
    this.error.set('');
    const ch = sb.channel('room:' + code, { config: { broadcast: { self: false }, presence: { key: this.myKey } } });
    ch.on('presence', { event: 'sync' }, () => this.syncMembers());
    ch.on('broadcast', { event: 'react' }, (m) => this.onReact(m.payload));
    ch.on('broadcast', { event: 'say' }, (m) => this.onSay(m.payload));
    ch.on('broadcast', { event: 'text' }, (m) => this.onText(m.payload));
    ch.on('broadcast', { event: 'cheer' }, (m) => this.onCheer(m.payload));
    ch.on('broadcast', { event: 'invite' }, (m) => this.onInvite(m.payload));
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        this.joinedAt = Date.now();
        this.connected.set(true);
        this.code.set(code);
        void this.track();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        this.error.set('A sala caiu. Tente entrar de novo.');
        this.connected.set(false);
      }
    });
    this.ch = ch;
    return true;
  }

  leave(): void {
    const sb = this.cloud.client;
    if (this.ch && sb) void sb.removeChannel(this.ch);
    this.ch = undefined;
    this.connected.set(false);
    this.code.set('');
    this.members.set([]);
    this.feed.set([]);
    this.invite.set(null);
  }

  private me(): Member {
    const idx = this.routine.roomIndex();
    const r = ROOMS[idx];
    const done = this.routine.done();
    return {
      key: this.myKey,
      name: this.progress.activeName(),
      avatar: this.progress.profile().avatar,
      lv: r?.name ?? '',
      icon: r?.icon ?? '',
      st: done.filter(Boolean).length,
      tot: done.length,
      done: this.routine.roomDone(),
      t: this.joinedAt,
      ri: idx,
    };
  }

  private async track(): Promise<void> {
    try {
      await this.ch?.track({ ...this.me() });
    } catch {
      /* a presença volta no próximo evento */
    }
  }

  private syncMembers(): void {
    const st = this.ch?.presenceState() ?? {};
    const list: Member[] = [];
    const order: { key: string; t: number }[] = [];
    for (const [key, metas] of Object.entries(st)) {
      const m = metas[metas.length - 1] as unknown as Member;
      if (!m) continue;
      order.push({ key, t: Number(m.t) || 0 });
      if (key !== this.myKey) list.push({ ...m, key });
    }
    // sala cheia: quem chegou depois dos 4 primeiros sai (a ordem é a mesma em todos os aparelhos)
    order.sort((a, b) => a.t - b.t || (a.key < b.key ? -1 : 1));
    const rank = order.findIndex((o) => o.key === this.myKey);
    if (rank >= MAX_DEVICES) {
      this.leave();
      this.error.set(`A sala já tem ${MAX_DEVICES} aparelhos. Peça para alguém sair ou crie outra sala.`);
      return;
    }
    this.members.set(list);
  }

  // ---- enviar
  react(emoji: string): void {
    if (!REACTIONS.includes(emoji)) return;
    void this.ch?.send({ type: 'broadcast', event: 'react', payload: { n: this.progress.activeName(), e: emoji } });
    this.push(this.progress.activeName(), '', emoji);
  }

  say(index: number): void {
    const it = AAC_FLAT[index];
    if (!it) return;
    void this.ch?.send({ type: 'broadcast', event: 'say', payload: { n: this.progress.activeName(), i: index } });
    this.push(this.progress.activeName(), it.s, it.e);
  }

  text(t: string): boolean {
    if (!this.textAllowed()) return false;
    const s = safeText(t);
    if (!s) return false;
    void this.ch?.send({ type: 'broadcast', event: 'text', payload: { n: this.progress.activeName(), t: s } });
    this.push(this.progress.activeName(), s);
    return true;
  }

  /** Chama todos os amigos para jogar a MESMA rotina em que eu estou */
  inviteAll(): void {
    const ri = this.routine.roomIndex();
    if (!ROOMS[ri]) return;
    void this.ch?.send({ type: 'broadcast', event: 'invite', payload: { n: this.progress.activeName(), ri } });
    this.push(this.progress.activeName(), `chamou todos para: ${ROOMS[ri].name}`, '📣');
  }

  private onInvite(p: { n?: string; ri?: number }): void {
    const ri = Number(p?.ri);
    if (!p?.n || !Number.isInteger(ri) || !ROOMS[ri] || this.isMuted(p.n)) return;
    this.invite.set({ from: String(p.n).slice(0, 20), ri, name: ROOMS[ri].name, icon: ROOMS[ri].icon });
    window.clearTimeout(this.inviteTimer);
    this.inviteTimer = window.setTimeout(() => this.invite.set(null), 60000);
  }

  dismissInvite(): void {
    this.invite.set(null);
  }

  private cheer(): void {
    const r = ROOMS[this.routine.roomIndex()];
    void this.ch?.send({ type: 'broadcast', event: 'cheer', payload: { n: this.progress.activeName(), lv: r?.name ?? '' } });
  }

  // ---- receber (tudo validado: só entra o que está na lista permitida)
  private isMuted(name: string): boolean {
    return this.muted().includes(name);
  }

  private onReact(p: { n?: string; e?: string }): void {
    if (!p?.n || !p.e || !REACTIONS.includes(p.e) || this.isMuted(p.n)) return;
    this.push(String(p.n).slice(0, 20), '', p.e);
  }

  private onSay(p: { n?: string; i?: number }): void {
    const it = typeof p?.i === 'number' ? AAC_FLAT[p.i] : undefined;
    if (!p?.n || !it || this.isMuted(p.n)) return;
    this.push(String(p.n).slice(0, 20), it.s, it.e);
  }

  private onText(p: { n?: string; t?: string }): void {
    if (!this.textAllowed() || !p?.n || !p.t || this.isMuted(p.n)) return;
    const s = safeText(String(p.t));
    if (s) this.push(String(p.n).slice(0, 20), s);
  }

  private onCheer(p: { n?: string; lv?: string }): void {
    if (!p?.n || this.isMuted(p.n)) return;
    this.push(String(p.n).slice(0, 20), 'terminou ' + String(p.lv ?? '').slice(0, 30) + '!', '🎉');
  }

  private push(who: string, text: string, big?: string): void {
    const b: Bubble = { id: this.n++, who, text, big };
    this.feed.update((l) => [...l.slice(-3), b]);
    window.setTimeout(() => this.feed.update((l) => l.filter((x) => x.id !== b.id)), 6500);
  }

  toggleMute(name: string): void {
    this.muted.update((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]));
  }
}
