import { HearDirective } from '../../core/hear.directive';
import { AacComponent } from '../aac/aac';
import { RoomBarComponent } from '../roombar/roombar';
import { Component, computed, inject, signal } from '@angular/core';
import { LearningService } from '../../core/learning.service';
import { RoutineService } from '../../core/routine.service';
import { VoiceService } from '../../core/voice.service';
import { GameEngineService } from '../../core/game-engine';

@Component({
  selector: 'app-hud',
  standalone: true,
  imports: [HearDirective, AacComponent, RoomBarComponent],
  templateUrl: './hud.html',
  styleUrl: './hud.scss'
})
export class HudComponent {
  routine = inject(RoutineService);
  voice = inject(VoiceService);
  private engine = inject(GameEngineService);

  private learning = inject(LearningService);
  aacOpen = signal(false);

  /** Letras e números DENTRO da rotina: passo (1 de 5) e a palavra do passo com a primeira letra em destaque */
  learn = computed(() => {
    const now = this.routine.now();
    if (!now || this.routine.freeMode()) return null;
    const room = this.routine.room();
    const idx = room.steps.indexOf(now);
    return idx >= 0 ? this.learning.stepLearning(room.id, idx) : null;
  });

  hearLearn(): void {
    const l = this.learn();
    if (l) this.voice.speak(l.say);
  }

  /** botão da festa: uma surpresa engraçada a cada toque */
  party(): void {
    this.engine.partyButton();
  }

  repeat(): void {
    this.engine.repeatInstruction();
  }
  demo(): void {
    this.engine.demo();
  }
  map(): void {
    this.engine.goMap();
  }
  calm(): void {
    this.routine.calmOpen.set(true);
  }
  settings(): void {
    this.routine.settingsOpen.set(true);
  }
  /** Tocar num ícone da agenda: a voz diz o nome (ajuda quem ainda não lê) */
  say(label: string): void {
    this.voice.speak(label);
  }
  isDone(i: number): boolean {
    return this.routine.done()[i] ?? false;
  }
  isCurrent(i: number): boolean {
    return this.routine.candidates().includes(i) && !this.routine.roomDone();
  }
}