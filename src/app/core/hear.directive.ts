import { Directive, ElementRef, inject } from '@angular/core';
import { VoiceService } from './voice.service';

/**
 * Todo botão "fala" o que ele faz quando a criança encosta nele (e quem ainda não lê entende a opção).
 * Usa o texto do botão sem os emojis, ou o `aria-label`. Para um botão ficar em silêncio, use `data-nohear`.
 */
@Directive({
  selector: 'button:not([data-nohear])',
  standalone: true,
  host: { '(pointerdown)': 'hear()' },
})
export class HearDirective {
  private el = inject<ElementRef<HTMLButtonElement>>(ElementRef);
  private voice = inject(VoiceService);

  hear(): void {
    const b = this.el.nativeElement;
    if (b.disabled) return;
    const raw = b.getAttribute('data-hear') || b.getAttribute('aria-label') || b.textContent || '';
    const text = raw.replace(/[\p{Extended_Pictographic}\uFE0F\u200D✔✓▶⏸⏭⏮→←]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 60) return;
    this.voice.speak(text);
  }
}
