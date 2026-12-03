import { Component, OnDestroy, inject, signal } from '@angular/core';
import { AAC_FLAT } from '../../core/aac-data';
import { MAX_DEVICES, REACTIONS, RoomService } from '../../core/room.service';
import { GameEngineService } from '../../core/game-engine';
import { AudioService } from '../../core/audio.service';
import { VoiceService } from '../../core/voice.service';

/**
 * Barra da sala online (aparece no jogo quando a criança está numa sala):
 * mostra quem está lá e o que cada um está fazendo, e deixa mandar emojis e figuras da prancha.
 */
@Component({
  selector: 'app-roombar',
  standalone: true,
  templateUrl: './roombar.html',
  styleUrl: './roombar.scss',
})
export class RoomBarComponent implements OnDestroy {
  readonly room = inject(RoomService);
  private engine = inject(GameEngineService);
  private audio = inject(AudioService);
  private voice = inject(VoiceService);

  readonly max = MAX_DEVICES;
  open = signal(false);
  textValue = signal('');
  readonly reactions = REACTIONS;
  readonly phrases = ['Oi', 'Ajuda', 'Sim', 'Não', 'Acabou', 'Obrigado', 'Tchau', 'Mais']
    .map((l) => ({ idx: AAC_FLAT.findIndex((i) => i.l === l), item: AAC_FLAT.find((i) => i.l === l)! }))
    .filter((p) => p.idx >= 0);

  constructor() {
    // quando chega mensagem dos outros, toca um somzinho e a voz fala a frase
    let seen = 0;
    const tick = window.setInterval(() => {
      const f = this.room.feed();
      const last = f[f.length - 1];
      if (last && last.id !== seen) {
        seen = last.id;
        this.audio.sfx('pop');
        if (last.text && !last.big?.match(/🎉/)) this.voice.speak(`${last.who}: ${last.text}`, false);
      }
    }, 400);
    this.stop = () => window.clearInterval(tick);
  }

  private stop = () => {};
  ngOnDestroy(): void {
    this.stop();
  }

  /** entra na mesma rotina que o amigo chamou */
  joinInvite(): void {
    const iv = this.room.invite();
    if (!iv) return;
    this.room.dismissInvite();
    this.engine.startLevel(iv.ri);
  }

  react(e: string): void {
    this.room.react(e);
    this.audio.sfx('pop');
  }

  say(i: number): void {
    this.room.say(i);
  }

  type(ev: Event): void {
    this.textValue.set((ev.target as HTMLInputElement).value.slice(0, 80));
  }

  sendText(): void {
    if (this.room.text(this.textValue())) this.textValue.set('');
  }

  dots(m: { st: number; tot: number }): number[] {
    return Array.from({ length: m.tot }, (_, i) => i);
  }
}
