import { HearDirective } from '../../core/hear.directive';
import { AacComponent } from '../aac/aac';
import { RoomBarComponent } from '../roombar/roombar';
import { Component, inject, signal } from '@angular/core';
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

  aacOpen = signal(false);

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