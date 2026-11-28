import { Component, EventEmitter, OnDestroy, Output, inject, signal } from '@angular/core';
import { AudioService } from '../../core/audio.service';
import { VoiceService } from '../../core/voice.service';
import { Actor, FUNNY_SCENES, FunnyScene, Move } from '../../core/funny-scenes';
import { HearDirective } from '../../core/hear.directive';

interface Live extends Actor {
  move?: Move;
}

/**
 * Cena engraçada: uma historinha visual curta (bichinhos fazendo coisas bobas), narrada em frases
 * curtas, com sons. Nada de piada de palavras: dá para entender e rir só de olhar.
 */
@Component({
  selector: 'app-funny',
  standalone: true,
  imports: [HearDirective],
  templateUrl: './funny.html',
  styleUrl: './funny.scss',
})
export class FunnyComponent implements OnDestroy {
  private audio = inject(AudioService);
  private voice = inject(VoiceService);

  @Output() closed = new EventEmitter<void>();

  scene = signal<FunnyScene>(FUNNY_SCENES[0]);
  actors = signal<Live[]>([]);
  caption = signal('');
  moveMs = signal(900);
  finished = signal(false);

  private timers: number[] = [];
  private last = -1;
  private played = 0;

  constructor() {
    this.pick();
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private stop(): void {
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers = [];
    this.voice.cancel();
  }

  /** escolhe uma cena (sem repetir a anterior) e já começa */
  pick(): void {
    let i = this.last;
    while (i === this.last) i = Math.floor(Math.random() * FUNNY_SCENES.length);
    this.last = i;
    this.play(FUNNY_SCENES[i]);
  }

  replay(): void {
    this.play(this.scene());
  }

  private play(sc: FunnyScene): void {
    this.stop();
    this.scene.set(sc);
    this.finished.set(false);
    this.caption.set('');
    this.actors.set(sc.actors.map((a) => ({ ...a })));
    this.played++;
    this.timers.push(window.setTimeout(() => this.runBeats(sc), 500));
  }

  private runBeats(sc: FunnyScene): void {
    for (const b of sc.beats) {
      this.timers.push(
        window.setTimeout(() => {
          if (b.dur) this.moveMs.set(b.dur);
          else this.moveMs.set(900);
          if (b.say) {
            this.caption.set(b.say);
            this.voice.speak(b.say);
          }
          if (b.sfx) this.audio.sfx(b.sfx);
          this.actors.update((list) =>
            list.map((a) => {
              const patch = b.set?.[a.id];
              const mv = b.fx?.[a.id];
              if (!patch && !mv) return a;
              return { ...a, ...(patch ?? {}), move: mv ?? undefined };
            })
          );
          // limpa o movimento para poder repetir depois
          this.timers.push(
            window.setTimeout(() => this.actors.update((list) => list.map((a) => (a.move ? { ...a, move: undefined } : a))), 1700)
          );
        }, b.at)
      );
    }
    this.timers.push(window.setTimeout(() => this.finished.set(true), sc.end));
  }

  close(): void {
    this.stop();
    this.closed.emit();
  }
}
