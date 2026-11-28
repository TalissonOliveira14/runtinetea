import { HearDirective } from '../../core/hear.directive';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { RoutineService } from '../../core/routine.service';
import { ProgressService } from '../../core/progress.service';
import { VoiceService } from '../../core/voice.service';
import { BEDTIME_STORIES, BedStory, STORY_ENDING } from '../../core/bedtime-stories';

/**
 * Hora da história: a criança já está deitada e a mamãe (3D, ao lado da cama) conta a história.
 * A tela fica embaixo, para a cena continuar visível. Cada página é lida em voz alta e mostrada
 * em letras grandes. Dá para pausar, voltar, avançar ou terminar quando quiser.
 */
@Component({
  selector: 'app-bedtime',
  standalone: true,
  imports: [HearDirective],
  templateUrl: './bedtime.html',
  styleUrl: './bedtime.scss'
})
export class BedtimeComponent implements OnDestroy {
  private routine = inject(RoutineService);
  private progress = inject(ProgressService);
  private voice = inject(VoiceService);

  readonly stories = BEDTIME_STORIES;
  stage = signal<'pick' | 'tell' | 'end'>('pick');
  selected = signal<BedStory | null>(null);
  story = signal<BedStory | null>(null);
  page = signal(0);
  paused = signal(false);

  readonly who = this.routine.bedtime().who;
  private token = 0;
  private timer?: number;

  constructor() {
    this.voice.speak(this.fmt(`Qual história a ${this.who} vai contar hoje, {nome}? Toque numa figura.`));
  }

  ngOnDestroy(): void {
    this.token++;
    window.clearTimeout(this.timer);
    this.voice.stopStory();
  }

  fmt(t: string): string {
    return t.replace(/\{nome\}/g, this.routine.childName() || 'amiguinho');
  }

  heard(id: string): boolean {
    return this.progress.profile().storiesHeard.includes(id);
  }

  /** Primeiro toque: a voz diz o nome da história e ela fica marcada. Segundo toque (ou "Contar"): começa. */
  tapCard(s: BedStory): void {
    if (this.selected() === s) {
      this.choose(s);
      return;
    }
    this.selected.set(s);
    this.voice.speak(this.fmt(`${s.title}. Toque no botão verde para a ${this.who} contar.`));
  }

  choose(s: BedStory): void {
    this.story.set(s);
    this.page.set(0);
    this.paused.set(false);
    this.stage.set('tell');
    void this.run();
  }

  /** Escolhe uma história, dando preferência às que ainda não foram contadas */
  surprise(): void {
    const unheard = this.stories.filter((s) => !this.heard(s.id));
    const pool = unheard.length ? unheard : this.stories;
    this.choose(pool[Math.floor(Math.random() * pool.length)]);
  }

  pages() {
    return this.story()?.pages ?? [];
  }

  current() {
    const p = this.pages();
    return p[Math.min(this.page(), p.length - 1)];
  }

  text(): string {
    if (this.stage() === 'end') return this.fmt(STORY_ENDING);
    const c = this.current();
    return c ? this.fmt(c.text) : '';
  }

  private wait(ms: number): Promise<void> {
    return new Promise((r) => {
      this.timer = window.setTimeout(r, ms);
    });
  }

  private async run(): Promise<void> {
    const my = ++this.token;
    const s = this.story();
    if (!s) return;
    while (this.page() < s.pages.length) {
      await this.voice.speakStory(this.fmt(s.pages[this.page()].text));
      if (my !== this.token) return;
      await this.wait(1100);
      if (my !== this.token) return;
      this.page.update((v) => v + 1);
    }
    this.page.set(s.pages.length - 1);
    this.stage.set('end');
    await this.voice.speakStory(this.fmt(STORY_ENDING));
    if (my !== this.token) return;
    await this.wait(1200);
    if (my !== this.token) return;
    this.finish();
  }

  pause(): void {
    this.paused.set(true);
    this.token++;
    window.clearTimeout(this.timer);
    this.voice.stopStory();
  }

  play(): void {
    this.paused.set(false);
    void this.run();
  }

  next(): void {
    const s = this.story();
    if (!s || this.stage() === 'end') return;
    this.token++;
    window.clearTimeout(this.timer);
    this.voice.stopStory();
    if (this.page() < s.pages.length - 1) this.page.update((v) => v + 1);
    if (!this.paused()) void this.run();
  }

  prev(): void {
    if (this.stage() === 'end') return;
    this.token++;
    window.clearTimeout(this.timer);
    this.voice.stopStory();
    if (this.page() > 0) this.page.update((v) => v - 1);
    if (!this.paused()) void this.run();
  }

  /** Termina a história agora (a criança já ouviu o que queria) */
  stop(): void {
    this.token++;
    window.clearTimeout(this.timer);
    this.voice.stopStory();
    this.finish();
  }

  private finish(): void {
    const s = this.story();
    if (s && (this.stage() === 'end' || this.page() >= Math.floor(s.pages.length / 2))) this.progress.addStoryHeard(s.id);
    this.routine.bedtime.set({ open: false, done: true, who: this.who });
  }
}
