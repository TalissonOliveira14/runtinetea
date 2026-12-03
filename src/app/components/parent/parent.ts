import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, EventEmitter, OnDestroy, Output, computed, effect, inject, signal } from '@angular/core';
import { APP_CONFIG, PLANS } from '../../core/app-config';
import { PRIVACY, TERMS } from '../../core/legal';
import { PlanService } from '../../core/plan.service';
import { AgeBand, AutismLevel, ChildRec, Condition, ProgressService, ageOf } from '../../core/progress.service';
import { AUTISM_LEVEL_NAMES, CONDITION_NAMES, DevReport, STATUS_TEXT, Status, buildReport, eventsCsv, reportHtml, reportText } from '../../core/development';
import { adaptFor } from '../../core/adapt';
import { buildReportPdf, toBase64 } from '../../core/pdf';
import { HumanService } from '../../core/human.service';
import { HumanCheckComponent } from '../human/human';
import { SuggestComponent } from '../suggest/suggest';
import { AdminComponent } from '../admin/admin';
import { CAVEATS, EVIDENCE, EVIDENCE_LEARNING, SOURCES, SOURCES_LEARNING } from '../../core/science';
import { ROOMS } from '../../scenes/catalog';
import { CloudService } from '../../core/cloud.service';
import { ACTIVITIES, DAY_NAMES, planIcons } from '../../core/week';
import { RoomService } from '../../core/room.service';
import { RoutineService } from '../../core/routine.service';
import { GameEngineService } from '../../core/game-engine';

type View = 'gate' | 'register' | 'panel' | 'forgot' | 'consent';
type Tab = 'kids' | 'week' | 'report' | 'dev' | 'suggest' | 'science' | 'cloud' | 'account' | 'plan' | 'privacy';

/**
 * Painel dos pais: cadastro, PIN, várias crianças, recomeçar as fases, plano e privacidade.
 * Fica protegido por um PIN de 4 números, para a criança não apagar nada sem querer.
 * (Sem HearDirective de propósito: o teclado do PIN nunca pode "falar" os números.)
 */
@Component({
  selector: 'app-parent',
  standalone: true,
  imports: [DatePipe, DecimalPipe, HumanCheckComponent, SuggestComponent, AdminComponent],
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
  readonly human = inject(HumanService);
  readonly statusText = STATUS_TEXT;
  readonly ageList = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  readonly condList = (Object.keys(CONDITION_NAMES) as Condition[]).map((id) => ({ id, label: CONDITION_NAMES[id] }));
  readonly levelList = [1, 2, 3].map((id) => ({ id: id as AutismLevel, label: AUTISM_LEVEL_NAMES[id] }));
  adminOpen = signal(false);
  newAge = signal(0);
  devId = signal('');
  proStatus = signal('');
  proBusy = signal(false);
  readonly weekDays = [1, 2, 3, 4, 5, 6, 0];
  readonly activities = ACTIVITIES;
  readonly dayNames = DAY_NAMES;
  joinCode = signal('');
  copiedCode = signal(false);
  readonly evidence = [...EVIDENCE_LEARNING, ...EVIDENCE];
  readonly sources = [...SOURCES_LEARNING, ...SOURCES];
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

  constructor() {
    effect(() => {
      const u = this.cloud.user();
      if (u) {
        if (!this.rEmail()) this.rEmail.set(u.email ?? '');
        if (!this.rName()) this.rName.set(u.name ?? '');
      }
    });
    effect(() => {
      if (this.progress.parent() && this.view() === 'register') this.view.set('gate');
    });
    void this.cloud.myProRequest().then((s) => this.proStatus.set(s)).catch(() => undefined);
  }

  type(sig: { set(v: string): void }, ev: Event, max = 40): void {
    sig.set((ev.target as HTMLInputElement).value.slice(0, max));
  }

  // ===================================================================== cadastro e PIN
  async register(): Promise<void> {
    this.msg.set('');
    if (this.cloud.enabled && !this.cloud.user()) {
      this.msg.set('Entre primeiro com a conta Google.');
      return;
    }
    if (!this.human.ok()) {
      this.msg.set('Confirme que você não é um robô.');
      return;
    }
    if (this.rPin() !== this.rPin2()) {
      this.msg.set('Os dois PINs precisam ser iguais.');
      return;
    }
    const err = await this.progress.registerParent(this.rName(), this.rEmail(), this.rPin(), this.rNews(), this.rConsent());
    if (err) {
      this.msg.set(err);
      return;
    }
    this.human.clear();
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
    if (!this.newAge()) {
      this.msg.set('Escolha a idade da criança: as fases e os desafios dependem dela.');
      return;
    }
    this.progress.addChild(n, this.newAvatar(), ['cachorro'], this.newBand(), this.newAge());
    this.newAge.set(0);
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

  // ===================================================================== idade, condição e apoio
  ageYears(c: ChildRec): number {
    return Math.min(12, Math.floor(ageOf(c.profile)));
  }
  setAge(c: ChildRec, a: number): void {
    this.progress.setChildInfo(c.id, { age: a });
    if (c.id === this.progress.activeId()) this.engine.applyProfile();
  }
  hasCond(c: ChildRec, k: Condition): boolean {
    return c.profile.conditions.includes(k);
  }
  toggleCond(c: ChildRec, k: Condition): void {
    const has = this.hasCond(c, k);
    const list = has ? c.profile.conditions.filter((x) => x !== k) : [...c.profile.conditions, k];
    this.progress.setChildInfo(c.id, { conditions: list });
  }
  setAutism(c: ChildRec, l: AutismLevel): void {
    this.progress.setChildInfo(c.id, { autismLevel: c.profile.autismLevel === l ? 0 : l });
  }
  setFilter(c: ChildRec, v: boolean): void {
    this.progress.setChildInfo(c.id, { ageFilter: v });
  }
  adaptText(c: ChildRec): string {
    const a = adaptFor(c.profile);
    const p: string[] = [`${a.nQuestions} desafios por rotina`, `até ${a.maxOpts} opções por pergunta`];
    if (a.memMul > 1) p.push(`mais tempo nos jogos de memória (x${a.memMul})`);
    if (a.voiceRate < 1) p.push('voz mais devagar');
    if (a.shift > 0 || a.ptShift > 0) p.push('começa um nível mais fácil, para ganhar confiança');
    return 'Apoio ligado: ' + p.join(', ') + '. A criança sobe de nível sozinha quando acerta.';
  }

  // ===================================================================== desenvolvimento
  readonly dev = computed<DevReport | null>(() => {
    this.progress.profile(); // recalcula quando a criança joga
    const id = this.devId() || this.progress.activeId();
    const c = this.progress.children().find((x) => x.id === id) ?? this.progress.children()[0];
    return c ? buildReport(c) : null;
  });
  devChild(): ChildRec | undefined {
    const id = this.devId() || this.progress.activeId();
    return this.progress.children().find((x) => x.id === id) ?? this.progress.children()[0];
  }
  pct(x: number | null): string {
    return x === null ? '–' : Math.round(x * 100) + '%';
  }
  statusColor(s: Status): string {
    return { nodata: '#94a3b8', above: '#16a34a', on: '#2563eb', building: '#d97706', support: '#dc2626' }[s];
  }
  printDev(): void {
    const r = this.dev();
    if (!r) return;
    const html = reportHtml(r, APP_CONFIG.developer);
    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
      window.setTimeout(() => w.print(), 500);
    } else this.download(`relatorio-${r.name}.html`, html, 'text/html');
  }
  private pdfFile(): { file: File; r: DevReport } | null {
    const r = this.dev();
    if (!r) return null;
    const bytes = buildReportPdf(r, APP_CONFIG.developer, APP_CONFIG.appName);
    const safe = r.name.replace(/[^\p{L}\p{N}]+/gu, '-');
    return { file: new File([bytes], `relatorio-${safe}.pdf`, { type: 'application/pdf' }), r };
  }
  /** baixa o relatório em PDF */
  downloadPdf(): void {
    const f = this.pdfFile();
    if (!f) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f.file);
    a.download = f.file.name;
    a.click();
    URL.revokeObjectURL(a.href);
    this.ok.set('PDF salvo no aparelho.');
  }
  /** abre a folha de compartilhar do celular com o PDF (WhatsApp, e-mail, Drive...) */
  async sharePdf(): Promise<void> {
    const f = this.pdfFile();
    if (!f) return;
    const text = `Relatório de desenvolvimento de ${f.r.name} (${APP_CONFIG.appName})`;
    try {
      if (navigator.canShare?.({ files: [f.file] })) {
        await navigator.share({ files: [f.file], title: text, text });
        return;
      }
    } catch {
      return; // a pessoa cancelou
    }
    // computador: baixa o PDF e abre o WhatsApp Web para anexar
    this.downloadPdf();
    window.open('https://wa.me/?text=' + encodeURIComponent(text + '. (anexe o PDF que acabou de ser baixado)'), '_blank');
  }
  /** manda o PDF para o e-mail da conta Google (precisa da função send-report) */
  async emailPdf(): Promise<void> {
    const f = this.pdfFile();
    if (!f) return;
    this.msg.set('');
    const bytes = new Uint8Array(await f.file.arrayBuffer());
    const err = await this.cloud.emailReport(toBase64(bytes), f.r.name);
    if (err) this.msg.set(err);
    else this.ok.set('Enviei o PDF para o seu e-mail. 📧');
  }

  copyDev(): void {
    const r = this.dev();
    if (r) void navigator.clipboard?.writeText(reportText(r)).then(() => this.ok.set('Relatório copiado.'));
  }
  csvDev(): void {
    const c = this.devChild();
    if (c) this.download(`respostas-${c.name}.csv`, '\ufeff' + eventsCsv(c), 'text/csv;charset=utf-8');
  }
  private download(name: string, content: string, type: string): void {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ===================================================================== plano Premium
  async askPro(): Promise<void> {
    this.msg.set('');
    if (!this.cloud.user()) {
      this.msg.set('Entre com o Google na aba “Nuvem e sala” para pedir o plano Premium.');
      return;
    }
    if (!this.human.ok()) {
      this.msg.set('Confirme que você não é um robô.');
      return;
    }
    this.proBusy.set(true);
    const err = await this.cloud.requestPro('', this.human.token());
    this.proBusy.set(false);
    this.human.clear();
    if (err) this.msg.set(err);
    else {
      this.proStatus.set('novo');
      this.progress.setWaitlist(true);
      this.ok.set('Pedido enviado! Você será avisado(a) quando o Premium abrir. 💛');
    }
  }
  /** abre o WhatsApp com a mensagem pronta para mandar o comprovante do Pix */
  sendProof(): void {
    const u = this.cloud.user();
    const num = APP_CONFIG.whatsapp.replace(/\D/g, '');
    if (!num) {
      this.msg.set('O WhatsApp do desenvolvedor ainda não foi configurado (app-config.ts).');
      return;
    }
    const code = (u?.id ?? '').slice(0, 8);
    const text = `Olá! Sou ${u?.name ?? ''} (${u?.email ?? ''}). Estou enviando o comprovante do Pix do plano Premium do ${APP_CONFIG.appName}. Código: ${code}`;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank');
    void this.cloud.markPaid().then((ok) => ok && this.proStatus.set('comprovante'));
  }
  copyPix(): void {
    void navigator.clipboard?.writeText(APP_CONFIG.pixKey).then(() => this.ok.set('Chave Pix copiada.'));
  }
  async refreshPlan(): Promise<void> {
    await this.cloud.refreshPlan();
    this.proStatus.set(await this.cloud.myProRequest());
    this.ok.set(this.planSvc.isPremium() ? 'Seu plano é Premium! 🎉' : 'Ainda não foi liberado. Assim que o comprovante for conferido, aparece aqui.');
  }

  /** sair da conta: envia tudo para a nuvem e só então apaga a cópia deste aparelho */
  async leave(): Promise<void> {
    const r = await this.cloud.signOutSafe(false);
    if (r === 'unsynced' && confirm('Não consegui salvar na nuvem agora. Sair mesmo assim apaga o que ainda não foi enviado. Sair?')) await this.cloud.signOutSafe(true);
  }

  async cancelPro(): Promise<void> {
    await this.cloud.cancelProRequest();
    this.proStatus.set('');
  }

  close(): void {
    window.clearTimeout(this.idle);
    this.closed.emit();
  }
}
