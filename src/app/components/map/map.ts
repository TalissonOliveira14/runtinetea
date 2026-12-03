import { HearDirective } from '../../core/hear.directive';
import { FunnyComponent } from '../funny/funny';
import { LaughComponent } from '../laugh/laugh';
import { ParentComponent } from '../parent/parent';
import { AacComponent } from '../aac/aac';
import { AgendaComponent } from '../agenda/agenda';
import { InclusionComponent } from '../inclusion/inclusion';
import { ACTIVITIES, dayIndex, planIcons, planSentence, weekState } from '../../core/week';
import { Component, inject, signal } from '@angular/core';
import { ROOMS, WORLDS, fitsAge, isFreeRoom, isUnlocked } from '../../scenes/catalog';
import { PlanService } from '../../core/plan.service';
import { ageOf } from '../../core/progress.service';
import { RoutineService } from '../../core/routine.service';
import { ProgressService, MoodId } from '../../core/progress.service';
import { GameEngineService } from '../../core/game-engine';
import { VoiceService } from '../../core/voice.service';
import { family } from '../../core/family';

@Component({
  selector: 'app-map',
  standalone: true,
  imports: [HearDirective, FunnyComponent, LaughComponent, ParentComponent, AacComponent, AgendaComponent, InclusionComponent],
  templateUrl: './map.html',
  styleUrl: './map.scss'
})
export class MapComponent {
  routine = inject(RoutineService);
  progress = inject(ProgressService);
  private engine = inject(GameEngineService);
  private voice = inject(VoiceService);
  private plan = inject(PlanService);

  /** só os mundos que têm alguma fase para a idade da criança */
  get worlds() {
    return WORLDS.filter((w) => this.levelsOf(w.id).length > 0);
  }
  /** idade usada para escolher as fases (indefinido = mostrar todas) */
  private age(): number | undefined {
    const p = this.progress.profile();
    return p.ageFilter ? ageOf(p) : undefined;
  }
  rooms = ROOMS;
  moodOpen = signal(!this.routine.moodAsked());
  albumOpen = signal(false);
  funnyOpen = signal(false);
  laughOpen = signal(false);
  parentOpen = signal(false);
  aacOpen = signal(false);
  inclOpen = signal(false);
  agendaOpen = signal(false);

  // ---- jogar juntos (as crianças se revezam no mesmo aparelho)
  togetherOpen = signal(false);
  sel = signal<string[]>([]);

  openTogether(): void {
    this.sel.set(this.routine.together().length ? [...this.routine.together()] : []);
    this.togetherOpen.set(true);
  }

  toggleTog(id: string): void {
    this.sel.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < 4 ? [...l, id] : l));
  }

  startTogether(): void {
    if (this.sel().length < 2) return;
    this.engine.setTogether(this.sel());
    this.togetherOpen.set(false);
    this.voice.speak(`Vamos jogar juntos! Primeiro é a vez de ${this.progress.activeName()}.`);
  }

  stopTogether(): void {
    this.engine.setTogether([]);
    this.engine.applyProfile();
  }

  togetherNames(): string {
    const kids = this.progress.children();
    return this.routine.together().map((id) => kids.find((c) => c.id === id)?.name ?? '').join(' + ');
  }

  /** Que dia é hoje? (ajuda a criança a entender quando tem escola e quando não tem) */
  readonly today = (() => {
    const d = new Date().getDay();
    const names = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
    return { name: names[d], weekend: d === 0 || d === 6, short: d === 0 ? 'no domingo' : d === 6 ? 'no sábado' : '' };
  })();

  /** "Hoje: 🏫🏊 · Amanhã: 🏠": a semana da criança, bem explícita */
  planLine(): string {
    const hoje = planIcons(this.progress.profile().week, dayIndex(0)).join(' ');
    const amanha = planIcons(this.progress.profile().week, dayIndex(1)).join(' ');
    return `Hoje: ${hoje}  ·  Amanhã: ${amanha}`;
  }

  speakPlan(): void {
    const w = this.progress.profile().week;
    this.voice.speak(`Hoje é ${this.today.name}. ${planSentence(w, dayIndex(0))}. Amanhã é ${['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'][dayIndex(1)]}. ${planSentence(w, dayIndex(1))}.`);
  }

  speakToday(): void {
    const t = this.today;
    this.voice.speak(
      t.weekend
        ? `Hoje é ${t.name}. Não tem aula, porque a escola está fechada para todo mundo descansar. Hoje é dia de brincar, passear e ficar com a família. Na segunda-feira a escola abre de novo.`
        : `Hoje é ${t.name}. É dia de escola. A gente se arruma, vai para a escola, aprende e brinca com os amigos. No sábado e no domingo não tem aula.`
    );
  }

  // ---- nomes da família (titia, vovó, primo/prima), pedidos antes das fases de visita
  familyOpen = signal(false);
  private pendingLevel: number | null = null;
  fTitia = signal(family.titia);
  fVovo = signal(family.vovo);
  fPrimo = signal(family.primo);
  fMenino = signal(family.primoMenino);
  fProf = signal(family.professora);

  openFamily(pending: number | null = null): void {
    this.pendingLevel = pending;
    this.fTitia.set(family.titia);
    this.fVovo.set(family.vovo);
    this.fPrimo.set(family.primo);
    this.fMenino.set(family.primoMenino);
    this.fProf.set(family.professora);
    this.familyOpen.set(true);
    this.voice.speak('Como se chamam a sua titia, a sua vovó, o seu primo e a sua professora? Escreva os nomes, ou toque em pular.');
  }

  saveFamily(skip = false): void {
    this.progress.saveFamily(
      skip
        ? { asked: true }
        : { titia: this.fTitia().trim(), vovo: this.fVovo().trim(), primo: this.fPrimo().trim(), primoMenino: this.fMenino(), professora: this.fProf().trim(), asked: true }
    );
    this.familyOpen.set(false);
    if (this.pendingLevel !== null) {
      const i = this.pendingLevel;
      this.pendingLevel = null;
      this.engine.startLevel(i);
    }
  }

  onType(which: 'titia' | 'vovo' | 'primo' | 'prof', ev: Event): void {
    const v = (ev.target as HTMLInputElement).value.slice(0, 22);
    if (which === 'titia') this.fTitia.set(v);
    else if (which === 'vovo') this.fVovo.set(v);
    else if (which === 'prof') this.fProf.set(v);
    else this.fPrimo.set(v);
  }

  moods: { id: MoodId; e: string; l: string }[] = [
    { id: 'feliz', e: '😀', l: 'Feliz' },
    { id: 'calmo', e: '😌', l: 'Calmo' },
    { id: 'cansado', e: '🥱', l: 'Cansado' },
    { id: 'triste', e: '😢', l: 'Triste' },
    { id: 'bravo', e: '😠', l: 'Bravo' },
    { id: 'medo', e: '😰', l: 'Com medo' },
  ];

  constructor() {
    if (this.moodOpen()) this.voice.speak(this.fmt('Oi, {nome}! Como você está se sentindo hoje? Toque na carinha.'));
  }

  private fmt(t: string): string {
    return t.replace(/\{nome\}/g, this.routine.childName() || 'amiguinho');
  }

  levelsOf(world: number): { r: (typeof ROOMS)[number]; i: number }[] {
    const age = this.age();
    return ROOMS.map((r, i) => ({ r, i })).filter((x) => x.r.world === world && (age === undefined || fitsAge(x.r.id, age)));
  }

  unlocked(i: number): boolean {
    return isUnlocked(i, (id) => this.progress.stars(id), this.age(), this.plan.allRooms());
  }

  stars(i: number): number {
    return this.progress.stars(ROOMS[i].id);
  }

  hasSticker(id: string): boolean {
    return this.progress.profile().stickers.includes(id);
  }

  /** fase do plano Premium que este plano ainda não tem */
  premiumLocked(i: number): boolean {
    return !this.plan.allRooms() && !isFreeRoom(ROOMS[i].id);
  }

  play(i: number): void {
    if (this.premiumLocked(i)) {
      this.voice.speak('Esta fase é do plano Premium. Peça para um adulto abrir o painel dos pais.');
      return;
    }
    if (!this.unlocked(i)) {
      this.voice.speak('Termine a fase anterior para abrir esta.');
      return;
    }
    // antes da primeira visita, pergunta os nomes da titia, da vovó e do primo/prima
    if (ROOMS[i].world >= 6 && !family.asked) {
      this.openFamily(i);
      return;
    }
    // fase da escola em fim de semana: explica com calma que hoje não tem aula, e deixa treinar
    if (this.today.weekend && ['rua', 'escola', 'recreio'].includes(ROOMS[i].id)) {
      this.voice.speak(`Hoje é ${this.today.name} e não tem aula. Mas vamos treinar a rotina da escola!`);
    }
    this.engine.startLevel(i);
  }

  hear(text: string): void {
    this.voice.speak(this.fmt(text));
  }

  pickMood(m: MoodId): void {
    this.progress.logMood(m);
    this.routine.moodAsked.set(true);
    this.moodOpen.set(false);
    const say: Record<MoodId, string> = {
      feliz: 'Que bom que você está feliz, {nome}! Vamos jogar!',
      calmo: 'Que bom, {nome}! Vamos jogar com calma.',
      cansado: 'Tudo bem ficar cansado. Vamos com calma, no seu tempo.',
      triste: 'Eu estou aqui com você, {nome}. Vamos respirar juntos.',
      bravo: 'Tudo bem sentir raiva. Vamos respirar fundo juntos.',
      medo: 'Você está seguro, {nome}. Vamos respirar devagarzinho.',
    };
    this.voice.speak(this.fmt(say[m]));
    if (m === 'triste' || m === 'bravo' || m === 'medo') window.setTimeout(() => this.routine.calmOpen.set(true), 1800);
  }

  openCalm(): void {
    this.routine.calmOpen.set(true);
  }

  openSettings(): void {
    this.routine.settingsOpen.set(true);
  }
}