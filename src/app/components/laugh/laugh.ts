import { Component, ElementRef, EventEmitter, OnDestroy, Output, ViewChild, inject, signal } from '@angular/core';
import { AudioService, Sfx } from '../../core/audio.service';
import { VoiceService } from '../../core/voice.service';
import { HearDirective } from '../../core/hear.directive';

type Mode = 'menu' | 'balloon' | 'toon' | 'rain' | 'chaos' | 'mirror' | 'echo' | 'banda';

interface Voice { id: string; e: string; n: string; rate: number; fx: 'none' | 'robot' | 'trem' | 'vibrato' | 'echo' }

interface Particle { id: number; e: string; dx: number; dy: number; rot: number; delay: number }
interface Drop { id: number; e: string; x: number; dur: number; rot: number; landed: boolean; sfx: Sfx }
interface Sticker { id: number; e: string; x: number; y: number }
interface Toon { id: string; e: string; alt: string; sounds: Sfx[][]; variants: string[] }

/**
 * Cantinho da Risada: brincadeiras de causa e efeito exagerada, sem ler nada e sem instrução.
 * Tocou, a tela responde na hora de um jeito bobo, com sons de desenho animado.
 *  - Balão: enche a cada toque; no 5º estoura com um som engraçado (e a criança aprende a esperar o 5º).
 *  - Bichos de mola: cada toque vira uma cena de pastelão (estica, escorrega, gira, esparrama).
 *  - Chuva maluca: caem chinelos, patinhos de borracha, pudins e bananas.
 *  - Botão do caos: tudo treme, vira de cabeça para baixo e cai em pilha. Aperta de novo e arruma.
 *  - Espelho maluco (câmera): rosto esticado, achatado, tremendo, arco-íris... com óculos e chapéus.
 *  - Eco do monstro (microfone): repete o barulho que a criança faz, com voz de esquilo ou de monstro.
 * A câmera e o microfone só funcionam aqui dentro: nada é gravado, salvo nem enviado.
 */
@Component({
  selector: 'app-laugh',
  standalone: true,
  imports: [HearDirective],
  templateUrl: './laugh.html',
  styleUrl: './laugh.scss',
})
export class LaughComponent implements OnDestroy {
  private audio = inject(AudioService);
  private voice = inject(VoiceService);

  @Output() closed = new EventEmitter<void>();
  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;

  mode = signal<Mode>('menu');
  readonly tiles: { mode: Mode; icon: string; label: string }[] = [
    { mode: 'balloon', icon: '🎈', label: 'Balão' },
    { mode: 'toon', icon: '🐱', label: 'Bichos de mola' },
    { mode: 'rain', icon: '🩴', label: 'Chuva maluca' },
    { mode: 'chaos', icon: '🔴', label: 'Botão do caos' },
    { mode: 'mirror', icon: '🪞', label: 'Espelho maluco' },
    { mode: 'echo', icon: '🎤', label: 'Eco do monstro' },
    { mode: 'banda', icon: '🥁', label: 'Imitar os bichos' },
  ];

  private timers: number[] = [];
  private uid = 1;

  ngOnDestroy(): void {
    this.leaveMode();
  }

  open(m: Mode): void {
    this.leaveMode();
    this.mode.set(m);
    if (m === 'balloon') this.nextBalloon(true);
    if (m === 'chaos') this.chaos.set(false);
    if (m === 'rain') this.rain(8);
    if (m === 'banda') this.resetBand();
  }

  back(): void {
    this.leaveMode();
    this.mode.set('menu');
  }

  close(): void {
    this.leaveMode();
    this.closed.emit();
  }

  private leaveMode(): void {
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers = [];
    this.stopCamera();
    this.stopEcho();
    this.voice.cancel();
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(window.setTimeout(fn, ms));
  }

  // ===================================================================== 1) BALÃO
  readonly balloons = ['🎈', '🐸', '🐡', '🫧', '🐷'];
  bIdx = signal(0);
  taps = signal(0);
  popped = signal(false);
  parts = signal<Particle[]>([]);
  pump = signal(false);

  private nextBalloon(first = false): void {
    if (!first) this.bIdx.update((i) => (i + 1) % this.balloons.length);
    else this.bIdx.set(0);
    this.taps.set(0);
    this.popped.set(false);
    this.parts.set([]);
  }

  tapBalloon(): void {
    if (this.popped()) return;
    const n = this.taps() + 1;
    this.taps.set(n);
    this.audio.inflate(n);
    this.pump.set(false);
    window.setTimeout(() => this.pump.set(true), 10);
    if (n >= 5) this.popBalloon();
  }

  private popBalloon(): void {
    this.popped.set(true);
    const sounds: Sfx[] = ['burp', 'toot', 'sneeze', 'clown', 'splat', 'giggle'];
    this.audio.sfx(sounds[Math.floor(Math.random() * sounds.length)]);
    this.later(() => this.audio.sfx('laugh'), 650);
    const emojis = ['🎉', '🐥', '🦆', '🐸', '🐰', '⭐', '🎊', '🐢'];
    this.parts.set(
      Array.from({ length: 22 }, () => {
        const a = Math.random() * Math.PI * 2;
        const d = 28 + Math.random() * 42;
        return { id: this.uid++, e: emojis[Math.floor(Math.random() * emojis.length)], dx: Math.cos(a) * d, dy: Math.sin(a) * d - 8, rot: Math.round(Math.random() * 720 - 360), delay: Math.random() * 0.15 };
      })
    );
    this.later(() => this.nextBalloon(), 2300);
  }

  // ===================================================================== 2) BICHOS DE MOLA (pastelão)
  readonly toons: Toon[] = [
    { id: 'cat', e: '🐱', alt: '😹', variants: ['accordion', 'wobbleTall'], sounds: [['boing', 'clown'], ['boing', 'squeak']] },
    { id: 'monkey', e: '🐒', alt: '🙈', variants: ['slipSpin', 'topSpin'], sounds: [['slide', 'giggle'], ['whoosh', 'laugh']] },
    { id: 'pudding', e: '🍮', alt: '😋', variants: ['jelly', 'splatFlat'], sounds: [['splat'], ['splat', 'toot']] },
    { id: 'duck', e: '🦆', alt: '🤪', variants: ['stretchTall', 'flipDuck'], sounds: [['squeak', 'squeak', 'toot'], ['squeak', 'burp']] },
  ];
  toonFx = signal<Record<string, string>>({});
  toonFace = signal<Record<string, boolean>>({});

  tapToon(t: Toon): void {
    const i = Math.floor(Math.random() * t.variants.length);
    this.toonFx.update((m) => ({ ...m, [t.id]: '' }));
    window.setTimeout(() => {
      this.toonFx.update((m) => ({ ...m, [t.id]: t.variants[i] }));
      this.toonFace.update((m) => ({ ...m, [t.id]: true }));
      t.sounds[i].forEach((s, k) => this.later(() => this.audio.sfx(s), k * 380));
      this.later(() => {
        this.toonFx.update((m) => ({ ...m, [t.id]: '' }));
        this.toonFace.update((m) => ({ ...m, [t.id]: false }));
      }, 1900);
    }, 20);
  }

  // ===================================================================== 3) CHUVA MALUCA
  drops = signal<Drop[]>([]);
  private readonly rainItems: { e: string; sfx: Sfx }[] = [
    { e: '🩴', sfx: 'splat' }, { e: '🦆', sfx: 'squeak' }, { e: '🍮', sfx: 'splat' }, { e: '🍌', sfx: 'boing' },
    { e: '🥧', sfx: 'splat' }, { e: '🧦', sfx: 'pop' }, { e: '🐥', sfx: 'squeak' }, { e: '🍩', sfx: 'boing' },
  ];

  rain(n = 10): void {
    const room = Math.max(0, 28 - this.drops().length);
    const add: Drop[] = Array.from({ length: Math.min(n, room) }, (_, k) => {
      const it = this.rainItems[Math.floor(Math.random() * this.rainItems.length)];
      const d: Drop = { id: this.uid++, e: it.e, x: 6 + Math.random() * 88, dur: 1.1 + Math.random() * 0.9, rot: Math.round(Math.random() * 540 - 270), landed: false, sfx: it.sfx };
      const delay = k * 220 + Math.random() * 200;
      this.later(() => {
        this.drops.update((l) => [...l, d]);
        this.later(() => {
          this.audio.sfx(d.sfx);
          this.drops.update((l) => l.map((x) => (x.id === d.id ? { ...x, landed: true } : x)));
        }, d.dur * 1000);
        this.later(() => this.drops.update((l) => l.filter((x) => x.id !== d.id)), d.dur * 1000 + 1700);
      }, delay);
      return d;
    });
    void add;
  }

  // ===================================================================== 4) BOTÃO DO CAOS
  readonly chaosItems = ['🐱', '🐶', '🐸', '🐷', '🦆', '🐒', '🐰', '🐼'];
  chaos = signal(false);
  shaking = signal(false);
  chaosVars = this.chaosItems.map(() => ({ dx: 0, dy: 0, rot: 0 }));

  pressChaos(): void {
    if (this.chaos()) {
      this.chaos.set(false);
      this.audio.sfx('whoosh');
      this.later(() => this.audio.sfx('giggle'), 500);
      return;
    }
    this.chaosVars = this.chaosItems.map((_, i) => ({
      dx: Math.round((Math.random() - 0.5) * 60),
      dy: 110 + Math.round(Math.random() * 40) - (i % 3) * 16,
      rot: Math.round(Math.random() * 1080 - 540),
    }));
    this.shaking.set(true);
    this.audio.sfx('boing');
    this.later(() => this.audio.sfx('clown'), 350);
    this.later(() => {
      this.shaking.set(false);
      this.chaos.set(true);
      this.audio.sfx('splat');
    }, 700);
    this.later(() => this.audio.sfx('laugh'), 1500);
  }

  // ===================================================================== 5) ESPELHO MALUCO (câmera)
  camState = signal<'off' | 'starting' | 'on' | 'error'>('off');
  fxIdx = signal(0);
  readonly effects = ['normal', 'tall', 'wide', 'wobble', 'rainbow', 'flip', 'zoom'];
  stickers = signal<Sticker[]>([]);
  readonly stickerTray = ['👓', '🎩', '🤡', '👑', '🐶', '🎀'];
  private stream?: MediaStream;
  private dragId: number | null = null;

  async startCamera(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.camState.set('error');
      this.voice.speak('Não consegui abrir a câmera.');
      return;
    }
    this.camState.set('starting');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      this.camState.set('on');
      window.setTimeout(() => {
        const v = this.video?.nativeElement;
        if (v && this.stream) {
          v.srcObject = this.stream;
          void v.play();
        }
      }, 30);
      this.audio.sfx('clown');
    } catch {
      this.camState.set('error');
    }
  }

  private stopCamera(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    if (this.camState() !== 'error') this.camState.set('off');
    this.stickers.set([]);
    this.fxIdx.set(0);
  }

  nextEffect(): void {
    this.fxIdx.update((i) => (i + 1) % this.effects.length);
    const s: Sfx[] = ['boing', 'clown', 'squeak', 'splat', 'giggle', 'pop', 'toot'];
    this.audio.sfx(s[this.fxIdx() % s.length]);
  }

  addSticker(e: string): void {
    this.stickers.update((l) => [...l, { id: this.uid++, e, x: 50, y: 42 }]);
    this.audio.sfx('pop');
  }

  clearStickers(): void {
    this.stickers.set([]);
    this.audio.sfx('whoosh');
  }

  dragStart(ev: PointerEvent, id: number): void {
    ev.stopPropagation();
    this.dragId = id;
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
  }

  dragMove(ev: PointerEvent, host: HTMLElement): void {
    if (this.dragId === null) return;
    const r = host.getBoundingClientRect();
    const x = Math.min(95, Math.max(5, ((ev.clientX - r.left) / r.width) * 100));
    const y = Math.min(95, Math.max(5, ((ev.clientY - r.top) / r.height) * 100));
    this.stickers.update((l) => l.map((s) => (s.id === this.dragId ? { ...s, x, y } : s)));
  }

  dragEnd(): void {
    this.dragId = null;
  }

  // ===================================================================== 6) ECO DO MONSTRO (microfone)
  echoState = signal<'off' | 'starting' | 'listening' | 'recording' | 'playing' | 'error'>('off');
  meter = signal(0);
  /** vozes do eco: cada vez o bichinho responde com uma voz diferente (ou a criança escolhe) */
  readonly voices: Voice[] = [
    { id: 'coelho', e: '🐰', n: 'Coelho', rate: 1.45, fx: 'trem' },
    { id: 'monstro', e: '👹', n: 'Monstro', rate: 0.62, fx: 'none' },
    { id: 'esquilo', e: '🐿️', n: 'Esquilo', rate: 1.9, fx: 'none' },
    { id: 'robo', e: '🤖', n: 'Robô', rate: 1.0, fx: 'robot' },
    { id: 'alien', e: '👽', n: 'Alienígena', rate: 1.25, fx: 'vibrato' },
    { id: 'dragao', e: '🐲', n: 'Dragão', rate: 0.78, fx: 'echo' },
    { id: 'pintinho', e: '🐥', n: 'Pintinho', rate: 2.2, fx: 'none' },
  ];
  voiceChoice = signal<string>('sorte');
  curVoice = signal<Voice>(this.voices[0]);
  monster = signal(false); // (mantido: usado no visual)
  private actx?: AudioContext;
  private mstream?: MediaStream;
  private analyser?: AnalyserNode;
  private raf = 0;
  private rec?: MediaRecorder;
  private chunks: Blob[] = [];
  private recStart = 0;
  private quietSince = 0;
  private busy = false;

  async startEcho(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.echoState.set('error');
      return;
    }
    this.echoState.set('starting');
    try {
      this.mstream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      this.actx = new AudioContext();
      const src = this.actx.createMediaStreamSource(this.mstream);
      this.analyser = this.actx.createAnalyser();
      this.analyser.fftSize = 1024;
      src.connect(this.analyser);
      this.echoState.set('listening');
      this.audio.sfx('clown');
      this.loopEcho();
    } catch {
      this.echoState.set('error');
    }
  }

  private loopEcho = (): void => {
    const an = this.analyser;
    if (!an) return;
    const buf = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const rms = Math.sqrt(sum / buf.length);
    const now = performance.now();
    const st = this.echoState();
    this.meter.set(st === 'playing' ? 0 : Math.min(5, Math.floor(rms * 45)));
    const THR = 0.05;
    if (st === 'listening' && rms > THR && !this.busy) {
      this.beginRecording();
    } else if (st === 'recording') {
      if (rms < THR * 0.6) {
        if (!this.quietSince) this.quietSince = now;
        if (now - this.quietSince > 700) this.endRecording();
      } else {
        this.quietSince = 0;
      }
      if (now - this.recStart > 4000) this.endRecording();
    }
    this.raf = requestAnimationFrame(this.loopEcho);
  };

  private beginRecording(): void {
    if (!this.mstream) return;
    try {
      this.chunks = [];
      this.rec = new MediaRecorder(this.mstream);
      this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
      this.rec.onstop = () => void this.playEcho();
      this.rec.start();
      this.recStart = performance.now();
      this.quietSince = 0;
      this.echoState.set('recording');
    } catch {
      this.echoState.set('error');
    }
  }

  private endRecording(): void {
    if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
    this.echoState.set('listening');
    this.busy = true; // espera a resposta tocar antes de ouvir de novo (evita o eco ouvir a si mesmo)
  }

  private async playEcho(): Promise<void> {
    const ctx = this.actx;
    if (!ctx || performance.now() - this.recStart < 350) {
      this.busy = false;
      return;
    }
    try {
      const blob = new Blob(this.chunks, { type: this.rec?.mimeType || 'audio/webm' });
      const data = await blob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(data);
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      const v = this.pickVoice();
      this.curVoice.set(v);
      src.playbackRate.value = v.rate;
      const gain = ctx.createGain();
      gain.gain.value = 1.2;
      gain.connect(ctx.destination);
      const stops: (() => void)[] = [];
      let tail = 0;
      if (v.fx === 'robot' || v.fx === 'trem') {
        // robô = voz picotada rápido; coelho = vozinha tremendo
        const mod = ctx.createGain();
        mod.gain.value = v.fx === 'robot' ? 0 : 0.6;
        const osc = ctx.createOscillator();
        osc.type = v.fx === 'robot' ? 'square' : 'sine';
        osc.frequency.value = v.fx === 'robot' ? 55 : 9;
        const depth = ctx.createGain();
        depth.gain.value = v.fx === 'robot' ? 0.9 : 0.4;
        osc.connect(depth);
        depth.connect(mod.gain);
        src.connect(mod);
        mod.connect(gain);
        osc.start();
        stops.push(() => osc.stop());
      } else if (v.fx === 'vibrato') {
        const d = ctx.createDelay(0.1);
        d.delayTime.value = 0.02;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 6;
        const lg = ctx.createGain();
        lg.gain.value = 0.008;
        lfo.connect(lg);
        lg.connect(d.delayTime);
        src.connect(d);
        d.connect(gain);
        lfo.start();
        stops.push(() => lfo.stop());
      } else if (v.fx === 'echo') {
        const d = ctx.createDelay(1);
        d.delayTime.value = 0.28;
        const fb = ctx.createGain();
        fb.gain.value = 0.42;
        src.connect(gain);
        src.connect(d);
        d.connect(fb);
        fb.connect(d);
        d.connect(gain);
        tail = 1.4;
      } else {
        src.connect(gain);
      }
      this.echoState.set('playing');
      src.onended = () => {
        stops.forEach((s) => s());
        this.audio.sfx('giggle');
        this.later(() => {
          this.busy = false;
          if (this.echoState() === 'playing') this.echoState.set('listening');
        }, 700 + tail * 1000);
      };
      src.start();
    } catch {
      this.busy = false;
      if (this.echoState() === 'playing') this.echoState.set('listening');
    }
  }

  private pickVoice(): Voice {
    const c = this.voiceChoice();
    if (c !== 'sorte') return this.voices.find((v) => v.id === c) ?? this.voices[0];
    const others = this.voices.filter((v) => v.id !== this.curVoice().id);
    return others[Math.floor(Math.random() * others.length)];
  }

  // ===================================================================== 7) IMITAR OS BICHOS (repetir a sequência)
  readonly animals: { e: string; s: Sfx; n: string }[] = [
    { e: '🐶', s: 'bark', n: 'Cachorro' }, { e: '🐱', s: 'meow', n: 'Gato' }, { e: '🦆', s: 'quack', n: 'Pato' },
    { e: '🐔', s: 'cluck', n: 'Galinha' }, { e: '🐸', s: 'boing', n: 'Sapo' }, { e: '🐷', s: 'squeak', n: 'Porquinho' },
  ];
  bPhase = signal<'free' | 'watch' | 'repeat' | 'win'>('free');
  lit = signal(-1);
  bounce = signal(-1);
  private seq: number[] = [];
  private pos = 0;
  private len = 2;

  private resetBand(): void {
    this.bPhase.set('free');
    this.lit.set(-1);
    this.len = 2;
  }

  /** o jogo toca uma sequência de bichinhos; a criança toca na mesma ordem */
  startBand(): void {
    this.seq = Array.from({ length: this.len }, () => Math.floor(Math.random() * this.animals.length));
    this.playSeq();
  }

  private playSeq(): void {
    this.bPhase.set('watch');
    this.pos = 0;
    this.seq.forEach((a, i) => {
      this.later(() => {
        this.lit.set(a);
        this.audio.sfx(this.animals[a].s);
      }, 900 + i * 900);
      this.later(() => this.lit.set(-1), 900 + i * 900 + 600);
    });
    this.later(() => {
      this.bPhase.set('repeat');
      this.audio.sfx('chime');
    }, 900 + this.seq.length * 900 + 200);
  }

  tapAnimal(i: number): void {
    if (this.bPhase() === 'watch' || this.bPhase() === 'win') return;
    this.audio.sfx(this.animals[i].s);
    this.bounce.set(-1);
    window.setTimeout(() => this.bounce.set(i), 10);
    if (this.bPhase() !== 'repeat') return;
    if (i === this.seq[this.pos]) {
      this.pos++;
      if (this.pos >= this.seq.length) {
        this.bPhase.set('win');
        this.later(() => this.audio.sfx('fanfare'), 300);
        this.later(() => this.audio.sfx('laugh'), 900);
        this.len = Math.min(5, this.len + 1);
        this.later(() => this.startBand(), 3200);
      }
    } else {
      // errou: sem bronca, o jogo repete a sequência
      this.later(() => this.audio.sfx('boing'), 250);
      this.later(() => this.playSeq(), 1100);
      this.bPhase.set('watch');
    }
  }

  private stopEcho(): void {
    cancelAnimationFrame(this.raf);
    if (this.rec && this.rec.state !== 'inactive') {
      this.rec.onstop = null;
      this.rec.stop();
    }
    this.mstream?.getTracks().forEach((t) => t.stop());
    void this.actx?.close();
    this.mstream = undefined;
    this.actx = undefined;
    this.analyser = undefined;
    this.busy = false;
    if (this.echoState() !== 'error') this.echoState.set('off');
    this.meter.set(0);
  }
}
