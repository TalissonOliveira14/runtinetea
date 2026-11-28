import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { SYMBOLS, Symbol as Sym } from '../../core/inclusion';
import { VoiceService } from '../../core/voice.service';

/** "Somos todos diferentes": os símbolos de inclusão, explicados para a criança (voz) e para os adultos (nota). */
@Component({
  selector: 'app-inclusion',
  standalone: true,
  templateUrl: './inclusion.html',
  styleUrl: './inclusion.scss',
})
export class InclusionComponent {
  private voice = inject(VoiceService);
  @Output() closed = new EventEmitter<void>();

  readonly symbols = SYMBOLS;
  sel = signal<Sym>(SYMBOLS[0]);

  pick(s: Sym): void {
    this.sel.set(s);
    this.voice.speak(s.kids);
  }

  close(): void {
    this.voice.cancel();
    this.closed.emit();
  }
}
