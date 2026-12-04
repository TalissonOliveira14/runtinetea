import { Component, OnDestroy, inject, signal } from '@angular/core';
import { LearningService } from '../../core/learning.service';
import { PlanService } from '../../core/plan.service';
import { DOMAINS, SKILL_BY_ID } from '../../core/learning-data';
import { ageOf } from '../../core/progress.service';
import { RoutineService } from '../../core/routine.service';
import { ProgressService } from '../../core/progress.service';
import { GameEngineService } from '../../core/game-engine';
import { VoiceService } from '../../core/voice.service';
import { FunnyComponent } from '../funny/funny';
import { LaughComponent } from '../laugh/laugh';
import { HearDirective } from '../../core/hear.directive';
import { Question, questionsFor } from '../../core/quiz-bank';
import { ROOMS, isUnlocked, nextIndex } from '../../scenes/catalog';

type Opt = Question['opts'][number];

/** Depois da fase: ganha figurinha, faz um desafio curto (aprendizado sem erro) e vê as estrelas. */
@Component({
  selector: 'app-level-end',
  standalone: true,
  imports: [HearDirective, FunnyComponent, LaughComponent],
  templateUrl: './level-end.html',
  styleUrl: './level-end.scss'
})
export class LevelEndComponent implements OnDestroy {
  routine = inject(RoutineService);
  private progress = inject(ProgressService);
  private engine = inject(GameEngineService);
  private voice = inject(VoiceService);
  private learning = inject(LearningService);
  private plan = inject(PlanService);

  stage = signal<'win' | 'quiz' | 'final'>('win');
  qi = signal(0);
  stars = signal(0);
  newSticker = signal(false);
  funnyOpen = signal(false);
  laughOpen = signal(false);
  wrongNow = signal(0);
  chosen = signal(-1);
  correctNow = signal(false);

  readonly level = this.routine.room();
  /** desafios: 1 de cada área (português, números, cognição), adaptados à idade e ao nível da criança */
  questions: Question[] = this.learning.build(this.level.id, this.routine.childName(), questionsFor(this.level.id, this.routine.childName()));
  /** memória: a figura some depois de alguns segundos */
  hidden = signal(false);
  private qStart = 0;
  private hideTimer?: number;
  private results: { skill: string; ok: boolean }[] = [];
  summary = signal<{ icon: string; name: string; ok: number; tot: number }[]>([]);
  opts = signal<Opt[]>([]);
  private right = 0; // acertou de primeira
  private age(): number | undefined {
    const p = this.progress.profile();
    return p.ageFilter ? ageOf(p) : undefined;
  }

  constructor() {
    this.newSticker.set(this.progress.addSticker(this.level.id));
    this.voice.speak(
      this.fmt(this.newSticker() ? 'Parabéns, {nome}! Você ganhou uma figurinha nova!' : 'Muito bem, {nome}! Você terminou a fase de novo!') +
        (this.questions.length ? ' Vamos fazer um desafio?' : '')
    );
    if (!this.questions.length) this.finish();
  }

  private fmt(t: string): string {
    return t.replace(/\{nome\}/g, this.routine.childName() || 'amiguinho');
  }

  get q(): Question {
    return this.questions[this.qi()];
  }

  startQuiz(): void {
    this.stage.set('quiz');
    this.loadQuestion();
  }

  skipQuiz(): void {
    this.finish();
  }

  private loadQuestion(): void {
    window.clearTimeout(this.hideTimer);
    this.wrongNow.set(0);
    this.chosen.set(-1);
    this.correctNow.set(false);
    let list = [...this.q.opts];
    // menos opções para quem precisa (pequenos, e conforme o apoio escolhido pelos pais)
    const max = this.learning.adapt().maxOpts;
    if (list.length > max) {
      const right = list.find((o) => o.correct) ?? list[0];
      const wrong = list.filter((o) => o !== right).sort(() => Math.random() - 0.5);
      list = [right, ...wrong.slice(0, max - 1)];
    }
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    this.opts.set(list);
    this.qStart = Date.now();
    if (this.q.hideAfter) {
      this.hidden.set(false);
      this.voice.speak(this.fmt(this.q.say));
      this.hideTimer = window.setTimeout(() => {
        this.hidden.set(true);
        this.qStart = Date.now();
        this.hear();
      }, this.q.hideAfter);
    } else {
      this.hidden.set(false);
      this.hear();
    }
  }

  /** a voz lê a pergunta e depois cada opção, para quem ainda não lê saber o que pode escolher */
  hear(): void {
    const q = this.q;
    if (q.hideAfter && !this.hidden()) {
      this.voice.speak(this.fmt(q.say));
      return;
    }
    const head = q.hideAfter ? (q.ask ?? q.say) : q.say;
    const opts = q.silentOpts ? '' : ' ' + this.opts().map((o, i) => `Opção ${i + 1}: ${this.optText(o)}.`).join(' ');
    this.voice.speak(this.fmt(head + opts));
  }

  /** a figura mostrada (some nos jogos de memória) */
  get shown(): string | undefined {
    return this.q.hideAfter && this.hidden() ? '❔' : this.q.show;
  }

  get optionsVisible(): boolean {
    return !this.q.hideAfter || this.hidden();
  }

  optText(o: Opt): string {
    return o.read ?? o.label.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
  }

  pick(o: Opt, i: number): void {
    if (this.correctNow()) return;
    // dizer a opção escolhida ajuda a criança a ligar a figura com a palavra
    const said = this.optText(o);
    this.chosen.set(i);
    if (o.correct) {
      this.correctNow.set(true);
      this.progress.logQuiz(true);
      this.learning.record(this.q, this.wrongNow() + 1, Date.now() - this.qStart);
      if (this.q.skill) this.results.push({ skill: this.q.skill, ok: this.wrongNow() === 0 });
      if (this.wrongNow() === 0) this.right++;
      const praise = ['Isso mesmo, {nome}!', 'Muito bem!', 'Você acertou!'][Math.floor(Math.random() * 3)];
      this.voice.speak(this.fmt(said ? `${said}! ${praise}` : praise), true);
      window.setTimeout(() => this.nextQuestion(), 2300);
    } else {
      this.progress.logQuiz(false);
      this.wrongNow.update((v) => v + 1);
      // aprendizado sem erro: nada de "errou", só tentar de novo, com dica
      this.voice.speak(this.wrongNow() >= 2 ? this.q.hint : 'Quase! Tente de novo.');
    }
  }

  isHint(o: Opt): boolean {
    return this.wrongNow() >= 2 && !!o.correct;
  }

  private nextQuestion(): void {
    if (this.qi() + 1 >= this.questions.length) {
      this.finish();
      return;
    }
    this.qi.update((v) => v + 1);
    this.loadQuestion();
  }

  private finish(): void {
    const helps = this.routine.helps();
    let s = 1;
    if (helps <= 1) s++; // fez com pouca ajuda
    if (this.right >= 2) s++; // foi bem no desafio
    this.stars.set(s);
    const secs = Math.round((Date.now() - this.routine.startedAt()) / 1000);
    this.progress.recordLevel(this.level.id, s, helps, secs);
    // jogando juntos: todas as crianças da sala ganham o resultado da fase
    this.routine.together().forEach((id) => this.progress.recordForChild(id, this.level.id, s, secs));
    // a ajuda vai diminuindo quando vai bem, e volta se precisar
    if (helps === 0) this.progress.adjustPrompt(-1);
    else if (helps >= 3) this.progress.adjustPrompt(1);
    const agg = new Map<string, { icon: string; name: string; ok: number; tot: number }>();
    this.results.forEach((r) => {
      const d = DOMAINS[SKILL_BY_ID[r.skill].domain];
      const x = agg.get(d.name) ?? { icon: d.icon, name: d.name.split(':')[0], ok: 0, tot: 0 };
      x.tot++;
      if (r.ok) x.ok++;
      agg.set(d.name, x);
    });
    this.summary.set([...agg.values()]);
    this.stage.set('final');
    this.voice.speak(this.fmt(`Você ganhou ${s} ${s === 1 ? 'estrela' : 'estrelas'}, {nome}!`));
  }

  get canNext(): boolean {
    const n = nextIndex(this.routine.roomIndex(), this.age(), this.plan.allRooms());
    return n >= 0 && isUnlocked(n, (id) => this.progress.stars(id), this.age(), this.plan.allRooms());
  }

  next(): void {
    const n = nextIndex(this.routine.roomIndex(), this.age(), this.plan.allRooms());
    if (n >= 0) this.engine.startLevel(n);
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.hideTimer);
  }

  again(): void {
    this.engine.startLevel(this.routine.roomIndex());
  }

  map(): void {
    this.engine.goMap();
  }
}