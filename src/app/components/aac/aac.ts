import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { VoiceService } from '../../core/voice.service';
import { RoutineService } from '../../core/routine.service';
import { AAC_GROUPS, AacItem as Item } from '../../core/aac-data';


/**
 * Prancha de comunicação com figuras (CAA): a criança toca numa figura e o aparelho FALA por ela.
 * Serve para quem fala pouco ou não fala: pedir, dizer o que sente, responder e pedir uma pausa.
 */
@Component({
  selector: 'app-aac',
  standalone: true,
  templateUrl: './aac.html',
  styleUrl: './aac.scss',
})
export class AacComponent {
  private voice = inject(VoiceService);
  private routine = inject(RoutineService);

  @Output() closed = new EventEmitter<void>();

  readonly groups = AAC_GROUPS;

  group = signal(this.groups[0]);
  said = signal<Item | null>(null);
  private t?: number;

  say(it: Item): void {
    this.said.set(it);
    this.voice.speak(it.s);
    window.clearTimeout(this.t);
    this.t = window.setTimeout(() => this.said.set(null), 4500);
  }

  close(): void {
    this.voice.cancel();
    this.closed.emit();
  }

  get name(): string {
    return this.routine.childName();
  }
}
