import { adaptFor } from './adapt';
import { famText } from './family';
import { Injectable, NgZone, signal } from '@angular/core';
import { AudioService } from './audio.service';
import { ProgressService } from './progress.service';
import { inject } from '@angular/core';

/**
 * Narrador: lê em voz alta (pt-BR) o que a criança deve fazer.
 * Usa a voz do próprio aparelho (Web Speech), então não precisa de arquivos de áudio.
 */
@Injectable({ providedIn: 'root' })
export class VoiceService {
  readonly enabled = signal(true);
  readonly speaking = signal(false);
  private voice?: SpeechSynthesisVoice;
  private progress = inject(ProgressService);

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

  /** interrupt = true: corta a fala atual. false: entra na fila. */
  speak(text: string, interrupt = true): void {
    text = famText(text).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").replace(/\s+/g, " ").trim();
    if (!this.enabled() || !this.supported() || !text.trim()) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    if (this.voice) u.voice = this.voice;
    const band = this.progress.profile().ageBand;
    u.rate = Math.max(0.88, (band === 'peq' ? 0.92 : band === 'gra' ? 1.05 : 0.98) * adaptFor(this.progress.profile()).voiceRate); // mais devagar para os pequenos e para quem precisa
    u.pitch = 1.15;
    u.volume = 1;
    u.onstart = () => this.ngZone.run(() => {
      this.speaking.set(true);
      this.audio.duck(true);
    });
    const end = () => window.setTimeout(() => {
      if (speechSynthesis.speaking || speechSynthesis.pending) return;
      this.ngZone.run(() => {
        this.speaking.set(false);
        this.audio.duck(false);
      });
    }, 60);
    u.onend = end;
    u.onerror = end;

    if (interrupt) speechSynthesis.cancel();
    if (speechSynthesis.paused) speechSynthesis.resume();
    speechSynthesis.speak(u);
  }

  private storyTimer?: number;
  private storyResolve?: () => void;

  /**
   * Voz da mamãe contando história: mais lenta e suave. Devolve uma promessa que termina quando a
   * frase acaba (ou, se a voz estiver desligada/sem suporte, depois de um tempo estimado pela
   * leitura, para a história seguir mesmo assim com o texto na tela).
   */
  speakStory(text: string): Promise<void> {
    text = famText(text);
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
      const estimate = 900 + text.length * 75;
      if (!this.enabled() || !this.supported() || !text.trim()) {
        this.storyTimer = window.setTimeout(done, estimate);
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'pt-BR';
      if (this.voice) u.voice = this.voice;
      u.rate = 0.8;
      u.pitch = 1.0;
      u.volume = 1;
      u.onstart = () => this.ngZone.run(() => {
        this.speaking.set(true);
        this.audio.duck(true);
      });
      const end = () => {
        this.ngZone.run(() => {
          this.speaking.set(false);
          this.audio.duck(false);
        });
        done();
      };
      u.onend = end;
      u.onerror = end;
      // plano B: alguns navegadores não avisam o fim da fala
      this.storyTimer = window.setTimeout(end, estimate * 2.5 + 4000);
      speechSynthesis.cancel();
      window.setTimeout(() => {
        if (!finished) speechSynthesis.speak(u);
      }, 90);
    });
  }

  /** Interrompe a fala da história (sem avisar quem estava esperando: ele é cancelado pelo token da tela) */
  stopStory(): void {
    window.clearTimeout(this.storyTimer);
    this.storyResolve = undefined;
    this.cancel();
  }

  whenIdle(maxWaitMs = 6500): Promise<void> {
    if (!this.enabled() || !this.supported()) return Promise.resolve();
    return new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        if ((!speechSynthesis.speaking && !speechSynthesis.pending && !this.speaking()) || Date.now() - start >= maxWaitMs) {
          resolve();
        } else {
          window.setTimeout(check, 120);
        }
      };
      window.setTimeout(check, 150);
    });
  }

  cancel(): void {
    if (this.supported()) speechSynthesis.cancel();
  }

  toggle(): void {
    const on = !this.enabled();
    this.enabled.set(on);
    if (!on) this.cancel();
  }
}