import { DatePipe } from '@angular/common';
import { Component, EventEmitter, OnDestroy, Output, inject, signal } from '@angular/core';
import { APP_CONFIG, PLANS } from '../../core/app-config';
import { PRIVACY, TERMS } from '../../core/legal';
import { PlanService } from '../../core/plan.service';
import { AgeBand, ChildRec, ProgressService } from '../../core/progress.service';
import { CAVEATS, EVIDENCE, SOURCES } from '../../core/science';
import { ROOMS } from '../../scenes/catalog';
import { CloudService } from '../../core/cloud.service';
import { ACTIVITIES, DAY_NAMES, planIcons } from '../../core/week';
import { RoomService } from '../../core/room.service';
import { RoutineService } from '../../core/routine.service';
import { GameEngineService } from '../../core/game-engine';

type View = 'gate' | 'register' | 'panel' | 'forgot' | 'consent';
type Tab = 'kids' | 'week' | 'report' | 'science' | 'cloud' | 'account' | 'plan' | 'privacy';

/**
 * Painel dos pais: cadastro, PIN, várias crianças, recomeçar as fases, plano e privacidade.
 * Fica protegido por um PIN de 4 números, para a criança não apagar nada sem querer.
 * (Sem HearDirective de propósito: o teclado do PIN nunca pode "falar" os números.)
 */
@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './parent.html',
  styleUrl: './parent.scss',
})
export class ParentComponent implements OnDestroy {
  readonly progress = inject(ProgressService);
  readonly plans = PLANS;
  readonly cfg = APP_CONFIG;
  readonly terms = TERMS;
  readonly privacy = PRIVACY;
  readonly planSvc = inject(PlanService);
  readonly cloud = inject(CloudService);
  readonly room = inject(RoomService);
  readonly weekDays = [1, 2, 3, 4, 5, 6, 0];
  readonly activities = ACTIVITIES;
  readonly dayNames = DAY_NAMES;
  joinCode = signal('');
  copiedCode = signal(false);
  readonly evidence = EVIDENCE;
  readonly sources = SOURCES;
  readonly caveats = CAVEATS;
  readonly bands: { id: AgeBand; icon: string; label: string }[] = [
    { id: 'peq', icon: '🧸', label: '3 a 5 anos' },
    { id: 'med', icon: '🎒', label: '6 a 9 anos' },
    { id: 'gra', icon: '🎧', label: '10 anos ou mais' },
  ];
  private routine = inject(RoutineService);
  private engine = inject(GameEngineService);

  @Output() closed = new EventEmitter<void>();

  view = signal<View>(this.progress.parent() ? 'gate' : 'register');
  tab = signal<Tab>('kids');
  msg = signal('');
  ok = signal('');
  confirm = signal('');
  shake = signal(false);

  // ---- cadastro
  rName = signal('');
  rEmail = signal('');
  rPin = signal('');
  rPin2 = signal('');
  rConsent = signal(false);
  rNews = signal(false);
  legalOpen = signal(false);

  // ---- PIN
  pin = signal('');
  forgotEmail = signal('');

  // ---- crianças
  newName = signal('');
  newAvatar = signal<'menino' | 'menina'>('menino');
  newBand = signal<AgeBand>('med');
  copied = signal(false);
  private idle?: number;
  renaming = signal<string>('');
  renameText = signal('');

  // ---- conta
  newPin = signal('');

  type(sig: { set(v: string): void }, ev: Event, max = 40): void {
    sig.set((ev.target as HTMLInputElement).value.slice(0, max));
  }

  // ===================================================================== cadastro e PIN
  async register(): Promise<void> {
    this.msg.set('');
    if (this.rPin() !== this.rPin2()) {
      this.msg.set('Os dois PINs precisam ser iguais.');
      return;
    }
    const err = await this.progress.registerParent(this.rName(), this.rEmail(), this.rPin(), this.rNews(), this.rConsent());
    if (err) {
      this.msg.set(err);
      return;
    }
    this.enter();
  }

  key(d: string): void {
    this.msg.set('');
    if (this.pin().length >= 4) return;
    this.pin.update((p) => p + d);
    if (this.pin().length === 4) void this.tryPin();
  }

  back(): void {
    this.pin.update((p) => p.slice(0, -1));
  }

  private async tryPin(): Promise<void> {
    if (await this.progress.verifyPin(this.pin())) {
      this.pin.set('');
      this.enter();
      return;
    }
    this.msg.set('PIN errado. Tente de novo.');
    this.shake.set(true);
    window.setTimeout(() => {
      this.shake.set(false);
      this.pin.set('');
    }, 500);
  }

  /** "Esqueci o PIN": sem servidor não dá para recuperar por e-mail; confirmar o e-mail do cadastro libera um novo cadastro */
  forgot(): void {
    const p = this.progress.parent();
    if (!p || this.forgotEmail().trim().toLowerCase() !== p.email) {
      this.msg.set('Esse e-mail não é o do cadastro.');
      return;
    }
    this.progress.removeParent();
    this.rName.set(p.name);
    this.rEmail.set(p.email);
    this.msg.set('');
    this.view.set('register');
  }

  // ===================================================================== crianças
  playAs(c: ChildRec): void {
    this.progress.switchChild(c.id);
    this.engine.applyProfile();
    if (this.routine.screen() === 'start') this.engine.begin();
    this.closed.emit();
  }

  addChild(): void {
    this.msg.set('');
    const n = this.newName().trim();
    if (!n) {
      this.msg.set('Escreva o nome da criança.');
      return;
    }
    if (!this.planSvc.canAddChild(this.progress.children().length)) {
      this.msg.set('Você chegou no limite de crianças do plano gratuito.');
      return;
    }
    this.progress.addChild(n, this.newAvatar(), ['cachorro'], this.newBand());
    this.engine.applyProfile();
    this.newName.set('');
    this.ok.set(`${n} foi adicionado(a). Agora é a vez dessa criança jogar.`);
  }

  startRename(c: ChildRec): void {
    this.renaming.set(c.id);
    this.renameText.set(c.name);
  }

  saveRename(): void {
    this.progress.renameChild(this.renaming(), this.renameText());
    if (this.renaming() === this.progress.activeId()) this.routine.setName(this.progress.activeName());
    this.renaming.set('');
  }

  ask(key: string): boolean {
    if (this.confirm() === key) {
      this.confirm.set('');
      return true;
    }
    this.confirm.set(key);
    window.setTimeout(() => this.confirm() === key && this.confirm.set(''), 4000);
    return false;
  }

  resetChild(c: ChildRec): void {
    if (!this.ask('reset:' + c.id)) return;
    this.progress.resetChild(c.id);
    this.ok.set(`As fases de ${c.name} recomeçaram do zero.`);
  }

  deleteChild(c: ChildRec): void {
    if (!this.ask('del:' + c.id)) return;
    this.progress.deleteChild(c.id);
    this.engine.applyProfile();
    this.ok.set(`${c.name} foi apagado(a).`);
  }

  resetAll(): void {
    if (!this.ask('resetAll')) return;
    this.progress.resetAllChildren();
    this.ok.set('As fases de todas as crianças recomeçaram do zero.');
  }

  stars(c: ChildRec): number {
    return this.progress.childStars(c);
  }

  // ===================================================================== conta, plano e privacidade
  async changePin(): Promise<void> {
    const err = await this.progress.changePin(this.newPin());
    this.msg.set(err);
    if (!err) {
      this.ok.set('PIN trocado.');
      this.newPin.set('');
    }
  }

  deleteAccount(): void {
    if (!this.ask('delAcc')) return;
    this.progress.removeParent();
    this.view.set('register');
  }

  exportData(): void {
    const parent = this.progress.parent();
    const data = {
      exportadoEm: new Date().toISOString(),
      app: APP_CONFIG.appName,
      pais: parent ? { nome: parent.name, email: parent.email, cadastradoEm: new Date(parent.createdAt).toISOString() } : null,
      plano: this.progress.plan(),
      criancas: this.progress.children().map((c) => ({ nome: c.name, avatar: c.profile.avatar, estrelasPorFase: c.profile.levels, figurinhas: c.profile.stickers, historiasOuvidas: c.profile.storiesHeard })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'meus-dados-minha-rotina.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  wipeDevice(): void {
    if (!this.ask('wipe')) return;
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('runtinetea'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignora */
    }
    location.reload();
  }

  // ===================================================================== entrar, sair e trancar sozinho
  private enter(): void {
    const p = this.progress.parent();
    // os termos mudaram desde o cadastro: pede para ler e aceitar de novo
    this.view.set(p && p.legalVersion < APP_CONFIG.legalVersion ? 'consent' : 'panel');
    this.touch();
  }

  acceptLegal(): void {
    this.progress.acceptLegal();
    this.view.set('panel');
  }

  /** qualquer toque dentro do painel reinicia a contagem para trancar sozinho (3 minutos sem mexer) */
  touch(): void {
    window.clearTimeout(this.idle);
    if (this.view() === 'panel') this.idle = window.setTimeout(() => this.logout(), 180000);
  }

  /** Sair do perfil dos pais: o painel fecha e volta a pedir o PIN na próxima vez */
  logout(): void {
    window.clearTimeout(this.idle);
    this.pin.set('');
    this.view.set(this.progress.parent() ? 'gate' : 'register');
    this.closed.emit();
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.idle);
  }

  report(): string {
    const names: Record<string, string> = {};
    ROOMS.forEach((r) => (names[r.id] = r.name));
    return this.progress.report(this.progress.activeName(), names);
  }

  async copyReport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.report());
      this.copied.set(true);
      window.setTimeout(() => this.copied.set(false), 2500);
    } catch {
      /* sem permissão: o texto está na tela para copiar à mão */
    }
  }

  async createRoom(): Promise<void> {
    this.msg.set('');
    if (!(await this.room.create())) this.msg.set(this.room.error());
  }

  async joinRoom(): Promise<void> {
    this.msg.set('');
    if (!(await this.room.join(this.joinCode()))) this.msg.set(this.room.error());
    else this.joinCode.set('');
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.room.code());
      this.copiedCode.set(true);
      window.setTimeout(() => this.copiedCode.set(false), 2500);
    } catch {
      /* sem permissão */
    }
  }

  async deleteCloud(): Promise<void> {
    if (!this.ask('delCloud')) return;
    this.ok.set((await this.cloud.deleteCloudData()) ? 'Os dados da nuvem foram apagados.' : 'Não consegui apagar agora.');
  }

  /** emojis do dia (o padrão, se os pais ainda não escolheram nada) */
  dayItems(d: number): string[] {
    return planIcons(this.progress.profile().week, d);
  }

  toggleAct(d: number, e: string): void {
    const cur = this.progress.profile().week[String(d)] ?? [];
    const base = cur.length ? cur : [];
    const next = base.includes(e) ? base.filter((x) => x !== e) : base.length < 4 ? [...base, e] : base;
    this.progress.setWeekDay(d, next);
  }

  resetDay(d: number): void {
    this.progress.setWeekDay(d, []);
  }

  has(d: number, e: string): boolean {
    return (this.progress.profile().week[String(d)] ?? []).includes(e);
  }

  setBand(c: ChildRec, b: AgeBand): void {
    this.progress.setAgeBand(c.id, b);
  }

  close(): void {
    window.clearTimeout(this.idle);
    this.closed.emit();
  }
}
