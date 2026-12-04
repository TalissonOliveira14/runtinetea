import { adaptFor } from './adapt';
import { famText } from './family';
import { Injectable, NgZone, signal, inject } from '@angular/core';
import { AudioService } from './audio.service';
import { ProgressService } from './progress.service';

interface SpeechItem {
  text: string;
  resolve: () => void;
}

/**
 * Narrador determinístico (pt-BR): mantém fila própria e referência ativa do SpeechSynthesisUtterance
 * para evitar cortes prematuros, falhas de garbage collection e perda de sincronia entre etapas.
 */
@Injectable({ providedIn: 'root' })
export class VoiceService {
  readonly enabled = signal(true);
  readonly speaking = signal(false);
  private voice?: SpeechSynthesisVoice;
  private progress = inject(ProgressService);

  private queue: SpeechItem[] = [];
  private activeItem: SpeechItem | null = null;
  private activeUtterance?: SpeechSynthesisUtterance;
  private fallbackTimer?: number;
  private idleWaiters: (() => void)[] = [];

  constructor(private audio: AudioService, private ngZone: NgZone) {
    if (this.supported()) {
      this.pickVoice();
      speechSynthesis.onvoiceschanged = () => this.pickVoice();
    }
  }

  private supported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  private pickVoice(): void {
    const voices = speechSynthesis.getVoices();
    const pt = voices.filter((v) => /^pt/i.test(v.lang));
    const prefer = /luciana|francisca|maria|vit[oó]ria|helena|camila|google.*portugu/i;
    this.voice =
      pt.find((v) => /pt[-_]BR/i.test(v.lang) && prefer.test(v.name)) ??
      pt.find((v) => /pt[-_]BR/i.test(v.lang)) ??
      pt[0];
  }

  private cleanText(raw: string): string {
    return famText(raw)
      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** interrupt = true: limpa a fila e inicia imediatamente. false: aguarda a fala atual terminar. */
  speak(text: string, interrupt = true): Promise<void> {
    const clean = this.cleanText(text);
    if (!this.enabled() || !this.supported() || !clean) {
      if (interrupt) this.cancel();
      return Promise.resolve();
    }
    if (interrupt) {
      this.clearQueueOnly();
      speechSynthesis.cancel();
    }
    return new Promise<void>((resolve) => {
      this.queue.push({ text: clean, resolve });
      if (!this.activeItem) {
        this.pumpQueue();
      }
    });
  }

  private pumpQueue(): void {
    if (this.activeItem || this.queue.length === 0) {
      if (!this.activeItem && this.queue.length === 0) {
        this.notifyIdle();
      }
      return;
    }

    const item = this.queue.shift()!;
    this.activeItem = item;

    const u = new SpeechSynthesisUtterance(item.text);
    this.activeUtterance = u;
    u.lang = 'pt-BR';
    if (this.voice) u.voice = this.voice;
    const band = this.progress.profile().ageBand;
    const rate = Math.max(0.88, (band === 'peq' ? 0.92 : band === 'gra' ? 1.05 : 0.98) * adaptFor(this.progress.profile()).voiceRate);
    u.rate = rate;
    u.pitch = 1.12;
    u.volume = 1;

    this.ngZone.run(() => {
      this.speaking.set(true);
      this.audio.duck(true);
    });

    let finished = false;
    const finishItem = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(this.fallbackTimer);
      this.activeItem = null;
      this.activeUtterance = undefined;
      item.resolve();

      if (this.queue.length > 0) {
        this.pumpQueue();
      } else {
        this.ngZone.run(() => {
          this.speaking.set(false);
          this.audio.duck(false);
        });
        this.notifyIdle();
      }
    };

    u.onend = finishItem;
    u.onerror = finishItem;

    // Fallback seguro calculado pelo comprimento real da frase caso o navegador nao dispare onend
    const estimatedMs = Math.max(2200, Math.round((item.text.length * 85) / rate) + 1800);
    this.fallbackTimer = window.setTimeout(finishItem, estimatedMs);

    if (speechSynthesis.paused) speechSynthesis.resume();
    speechSynthesis.speak(u);
  }

  private clearQueueOnly(): void {
    window.clearTimeout(this.fallbackTimer);
    if (this.activeItem) {
      const cur = this.activeItem;
      this.activeItem = null;
      this.activeUtterance = undefined;
      cur.resolve();
    }
    while (this.queue.length > 0) {
      this.queue.shift()!.resolve();
    }
  }

  private notifyIdle(): void {
    const waiters = this.idleWaiters.splice(0, this.idleWaiters.length);
    waiters.forEach((fn) => fn());
  }

  /** Promessa que resolve apenas quando TODA a fila de fala terminar por completo */
  whenIdle(maxWaitMs = 12000): Promise<void> {
    if (!this.enabled() || !this.supported() || (!this.activeItem && this.queue.length === 0)) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      this.idleWaiters.push(finish);
      window.setTimeout(finish, maxWaitMs);
    });
  }

  private storyTimer?: number;
  private storyResolve?: () => void;

  speakStory(text: string): Promise<void> {
    const clean = this.cleanText(text);
    this.stopStory();
    return new Promise<void>((resolve) => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(this.storyTimer);
        this.storyResolve = undefined;
        resolve();
      };
      this.storyResolve = done;
      const estimate = 900 + clean.length * 75;
      if (!this.enabled() || !this.supported() || !clean) {
        this.storyTimer = window.setTimeout(done, estimate);
        return;
      }
      const u = new SpeechSynthesisUtterance(clean);
      this.activeUtterance = u;
      u.lang = 'pt-BR';
      if (this.voice) u.voice = this.voice;
      u.rate = 0.85;
      u.pitch = 1.0;
      u.volume = 1;
      u.onstart = () => this.ngZone.run(() => {
        this.speaking.set(true);
        this.audio.duck(true);
      });
      const end = () => {
        this.activeUtterance = undefined;
        this.ngZone.run(() => {
          this.speaking.set(false);
          this.audio.duck(false);
        });
        done();
      };
      u.onend = end;
      u.onerror = end;
      this.storyTimer = window.setTimeout(end, estimate * 2.5 + 4000);
      speechSynthesis.cancel();
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.speak(u);
    });
  }

  stopStory(): void {
    window.clearTimeout(this.storyTimer);
    this.storyResolve = undefined;
    this.cancel();
  }

  cancel(): void {
    this.clearQueueOnly();
    if (this.supported()) speechSynthesis.cancel();
    this.ngZone.run(() => {
      this.speaking.set(false);
      this.audio.duck(false);
    });
    this.notifyIdle();
  }

  toggle(): void {
    const on = !this.enabled();
    this.enabled.set(on);
    if (!on) this.cancel();
  }
}
