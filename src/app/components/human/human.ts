import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, effect, inject, signal } from '@angular/core';
import { CLOUD } from '../../core/cloud-config';
import { HumanService } from '../../core/human.service';

declare global {
  interface Window {
    turnstile?: { render(el: HTMLElement, o: Record<string, unknown>): string; reset(id?: string): void; remove(id?: string): void };
  }
}

let scriptPromise: Promise<void> | undefined;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptPromise ??= new Promise<void>((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => res();
    s.onerror = () => rej(new Error('turnstile'));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * "Não sou um robô".
 *  - Com `turnstileSiteKey` preenchida (cloud-config.ts): usa o Cloudflare Turnstile (o servidor confere o token).
 *  - Sem a chave: uma conta simples para adultos + campo-armadilha + tempo mínimo. Isso só barra os robôs mais bobos;
 *    para proteção de verdade, use o Turnstile (veja docs/ATUALIZACAO.md).
 */
@Component({
  selector: 'app-human',
  standalone: true,
  template: `
    <div class="human" data-nohear>
      @if (human.ok()) {
        <div class="done">✅ Verificado: você não é um robô</div>
      } @else if (siteKey) {
        <div #box></div>
        @if (failed()) { <p class="err">Não consegui carregar a verificação. Confira a internet e tente de novo.</p> }
      } @else {
        <p class="q">🤖 Confirme que você é uma pessoa adulta: quanto é <b>{{ a() }} + {{ b() }}</b>?</p>
        <div class="opts">
          @for (o of opts(); track o) { <button type="button" (click)="answer(o)">{{ o }}</button> }
        </div>
        <input class="trap" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" [value]="trap()" (input)="trap.set($any($event.target).value)" />
        @if (wrong()) { <p class="err">Quase! Tente de novo.</p> }
      }
    </div>
  `,
  styles: [`
    .human { margin: 8px 0; padding: 10px 12px; border: 2px dashed #c7d2fe; border-radius: 12px; background: #f8fafc; text-align: center; }
    .q { margin: 0 0 8px; font-weight: 600; color: #1e293b; }
    .opts { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
    .opts button { min-width: 56px; height: 44px; border: 2px solid #4f46e5; background: #fff; color: #3730a3; border-radius: 10px; font-size: 1.1rem; font-weight: 700; cursor: pointer; }
    .done { color: #15803d; font-weight: 700; }
    .err { color: #b91c1c; margin: 6px 0 0; font-size: 0.9rem; }
    .trap { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  `],
})
export class HumanCheckComponent implements AfterViewInit, OnDestroy {
  readonly human = inject(HumanService);
  readonly siteKey = CLOUD.turnstileSiteKey;
  @ViewChild('box') box?: ElementRef<HTMLElement>;

  a = signal(0);
  b = signal(0);
  opts = signal<number[]>([]);
  trap = signal('');
  wrong = signal(false);
  failed = signal(false);
  private shownAt = Date.now();
  private wid?: string;

  constructor() {
    this.newChallenge();
    // quando o token é usado/limpo, pede uma verificação nova
    effect(() => {
      if (!this.human.token()) {
        this.newChallenge();
        if (this.wid) window.turnstile?.reset(this.wid);
        else queueMicrotask(() => void this.mount());
      }
    });
  }

  ngAfterViewInit(): void {
    void this.mount();
  }

  ngOnDestroy(): void {
    if (this.wid) window.turnstile?.remove(this.wid);
  }

  private async mount(): Promise<void> {
    if (!this.siteKey || !this.box || this.wid) return;
    try {
      await loadTurnstile();
      this.wid = window.turnstile!.render(this.box.nativeElement, {
        sitekey: this.siteKey,
        language: 'pt-br',
        callback: (t: string) => this.human.set(t),
        'expired-callback': () => this.human.clear(),
      });
    } catch {
      this.failed.set(true);
    }
  }

  private newChallenge(): void {
    const a = 6 + Math.floor(Math.random() * 14);
    const b = 4 + Math.floor(Math.random() * 6);
    const ans = a + b;
    const set = new Set<number>([ans]);
    while (set.size < 4) set.add(ans + Math.floor(Math.random() * 9) - 4);
    this.a.set(a);
    this.b.set(b);
    this.opts.set([...set].sort(() => Math.random() - 0.5));
    this.wrong.set(false);
    this.shownAt = Date.now();
  }

  answer(n: number): void {
    if (this.trap() || Date.now() - this.shownAt < 1200) return; // robô: campo-armadilha preenchido ou rápido demais
    if (n === this.a() + this.b()) this.human.set('local:' + Date.now());
    else {
      this.wrong.set(true);
      this.newChallenge();
      this.wrong.set(true);
    }
  }
}
