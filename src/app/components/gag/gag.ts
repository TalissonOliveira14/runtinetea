import { Component } from '@angular/core';

/**
 * Gag de tela cheia: o cachorrinho dá uma lambida GIGANTE na tela, e a baba escorre
 * (tudo na tela, sem susto: some sozinho em poucos segundos).
 */
@Component({
  selector: 'app-gag',
  standalone: true,
  template: `
    <div class="lick" aria-hidden="true">
      <div class="tongue">👅</div>
      @for (d of drips; track d.x) {
        <i class="drip" [style.left.%]="d.x" [style.width.px]="d.w" [style.--len]="d.len + 'vh'" [style.animation-delay.s]="d.delay"></i>
      }
      <div class="fog"></div>
    </div>
  `,
  styles: `
    :host { position: fixed; inset: 0; z-index: 70; pointer-events: none; }
    .lick { position: absolute; inset: 0; overflow: hidden; }
    .fog { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, rgba(219,234,254,0.55), rgba(186,230,253,0.35) 65%, rgba(186,230,253,0.1)); animation: fog 4s ease forwards; }
    .tongue { position: absolute; left: -30%; top: 28%; font-size: min(70vmin, 520px); line-height: 1; animation: lick 1.5s ease-in-out forwards; filter: drop-shadow(0 12px 20px rgba(0,0,0,0.25)); z-index: 2; }
    .drip { position: absolute; top: -4vh; height: var(--len); border-radius: 0 0 999px 999px; background: linear-gradient(rgba(219,234,254,0.8), rgba(147,197,253,0.65)); animation: drip 3.6s ease-in forwards; transform-origin: top; opacity: 0; }
    @keyframes lick { 0% { transform: translateX(0) rotate(-12deg); } 45% { transform: translateX(150%) rotate(8deg); } 100% { transform: translateX(260%) rotate(-5deg); } }
    @keyframes drip { 0% { transform: scaleY(0.02); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 0.9; } 100% { transform: scaleY(1) translateY(30vh); opacity: 0; } }
    @keyframes fog { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .tongue { animation-duration: 0.01s; } }
  `,
})
export class GagComponent {
  /** gotas de baba que escorrem (posições fixas para não mudar a cada quadro) */
  readonly drips = [6, 17, 28, 40, 52, 63, 75, 86].map((x, i) => ({ x, w: 14 + ((i * 7) % 12), len: 30 + ((i * 13) % 35), delay: 0.5 + i * 0.12 }));
}
