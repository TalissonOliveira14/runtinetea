import { Injectable, NgZone, signal, inject } from '@angular/core';
import { LearningService } from './learning.service';
import { letterRead } from './learning-data';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { RoutineService } from './routine.service';
import { AudioService } from './audio.service';
import { VoiceService } from './voice.service';
import { ProgressService } from './progress.service';
import { ROOM_D, ROOM_W, Collider, RoomTickFn, StepDef, buildRoom } from '../scenes/rooms';
import { ROOMS } from '../scenes/catalog';
import { ACTIONS } from '../scenes/actions';
import type { Action, ActionCtx, Pose } from '../scenes/action-kit';
import { Fx, emojiSprite } from '../scenes/fx';
import { makePack } from '../scenes/action-kit';
import { buildOutfits, OutfitId, OutfitSet, OUTFIT_LINES } from '../scenes/outfits';

export type CharacterType = 'menino' | 'menina' | 'cachorro' | 'gato' | 'coelho' | 'panda';
export type PetType = Exclude<CharacterType, 'menino' | 'menina'>;
type AnimName = 'idle' | 'walk' | 'run' | 'sit' | 'angry';
type OutfitPart = 'hair' | 'top' | 'pants' | 'shoes';

const WALK_SPEED = 3.5; // unidades por segundo
const RUN_SPEED = 6.5;
const PLAYER_RADIUS = 0.45;
const PET_RADIUS = 0.35;
const INTERACT_RADIUS = 1.0; // distância até o ponto para iniciar a ação
/** roupa de cada fase (ver outfits.ts). O que não está na lista usa a roupa do dia a dia. */
function outfitForRoom(id: string): OutfitId {
  if (id === 'quarto') return 'pijama';
  if (['banheiro', 'cozinha', 'rua', 'escola', 'recreio', 'dias-semana'].includes(id)) return 'uniforme';
  if (id === 'festa') return 'festa';
  if (/titia|vovo/.test(id)) return 'visita';
  return 'dia';
}

const ROOM_CHANGE_DELAY = 4200; // ms de comemoração antes de trocar de sala
const PRAISES = ['Muito bem, {nome}!', 'Isso aí, {nome}!', 'Parabéns, {nome}!', 'Você conseguiu, {nome}!', 'Que legal, {nome}!'];
const DAY_COMPLETE_DELAY = 6500;

// Palavras para achar cada peça pelo NOME DO MATERIAL (para a troca de roupa)
const MATERIAL_KEYWORDS: Record<OutfitPart, string[]> = {
  hair: ['hair', 'cabelo'],
  top: ['shirt', 'top', 'jacket', 'hoodie', 'torso', 'cloth', 'sweater', 'coat', 'blouse'],
  pants: ['pant', 'trouser', 'short', 'skirt', 'bottom', 'jean', 'leg'],
  shoes: ['shoe', 'boot', 'feet', 'foot', 'sneaker'],
};

// Materiais que nunca são recoloridos (pele, olhos, rosto)
const PROTECTED = /skin|eye|face|mouth|teeth|brow|lip|head|hand|arm|leg|foot|shoe|hair/i;

// Acessórios criados por código (tamanhos são proporcionais à altura do personagem)
const ROYAL: Partial<Record<CharacterType, { crown: number; skirt?: number; cape?: number }>> = {
  menina: { crown: 0xfacc15 },
  menino: { crown: 0xfacc15, cape: 0xdc2626 },
};

interface ArmRig {
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  hand: THREE.Object3D;
  a: number; // comprimento do braço
  b: number; // comprimento do antebraço
}

interface PetFun {
  kind: 'inflate' | 'dance';
  t: number;
  step: number;
  went: boolean;
  from: THREE.Vector3;
  beat: number;
}

interface PlayerFun {
  kind: 'launch' | 'tumble' | 'fall';
  t: number;
  dur: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  yaw: number;
  phase: 'air' | 'dizzy';
  sitT: number;
  stars: THREE.Sprite[];
}

interface Pet {
  fun?: PetFun; // gag: infla e voa, ou dança
  controlled?: boolean; // uma ação está no comando (ex.: buscar a bola)
  type: PetType;
  root: THREE.Group;
  model?: THREE.Object3D;
  cycle: number;
  idle: number;
  moving: boolean;
  fast: boolean;
}

interface ActiveAction {
  idx: number; // índice da etapa na fase
  demo: boolean; // o personagem está mostrando como faz
  step: StepDef;
  action: Action;
  ctx: ActionCtx;
  t: number;
}

@Injectable({ providedIn: 'root' })
export class GameEngineService {
  /** Pets que acompanham o personagem (toque nos botões para chamar/dispensar) */
  readonly activePets = signal<PetType[]>(['cachorro']);

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;

  private root = new THREE.Group();
  private model?: THREE.Object3D;
  private charH = 1.8;
  private topMats: THREE.MeshStandardMaterial[] = [];

  private mixer?: THREE.AnimationMixer;
  private actions: Partial<Record<AnimName, THREE.AnimationAction>> = {};
  private clipCache = new Map<AnimName, THREE.AnimationClip>();
  private currentAnim?: AnimName;
  private forcedAnim?: AnimName;

  private clock = new THREE.Clock();
  private animationFrameId = 0;
  private keys: Record<string, boolean> = {};
  private joy = { x: 0, y: 0 };
  private currentCharacter: CharacterType = 'menino';
  private loadToken = 0;

  private isMoving = false;
  private isRunning = false;
  private inputActive = false;
  private petCycle = 0;
  private heading = Math.PI;
  private camTarget = new THREE.Vector3();
  private camSnap = true;

  // Casa / rotina
  private roomGroup?: THREE.Group;
  private colliders: Collider[] = [];
  private props: Record<string, THREE.Object3D> = {};
  private marker = new THREE.Group();
  private markerArrow!: THREE.Mesh;
  private markerRing!: THREE.Mesh;
  private markerT = 0;

  // Ações
  private fx = new Fx();
  private act?: ActiveAction;
  private sleeping = false;
  private held?: THREE.Object3D;
  private pack?: THREE.Object3D;
  private pose: Pose = { y: 0, lean: 0, sway: 0, stretch: 0, lie: 0 };
  private lastProgress = -1;

  // Braços (cinemática inversa) e fala
  private arms: { l?: ArmRig; r?: ArmRig } = {};
  private handReq: { l?: { p: THREE.Vector3; w: number }; r?: { p: THREE.Vector3; w: number } } = {};
  private handState = { l: { w: 0, p: new THREE.Vector3() }, r: { w: 0, p: new THREE.Vector3() } };
  private boundW = ROOM_W;
  private boundD = ROOM_D;
  private camOff: [number, number] = [3.8, 6.8];
  private idleT = 0;
  private reminders = 0;
  private lastStepKey = '';
  // roupas (ver outfits.ts)
  private outfits?: OutfitSet;
  private crownObj?: THREE.Object3D;
  private capeObj?: THREE.Object3D;
  private outfit: OutfitId = 'dia';
  private magicT = 0;
  private magicTarget?: OutfitId;
  private roomOutfit: OutfitId = 'dia';
  // bichinhos engraçados que passeiam quando uma etapa termina (dá para desligar nos ajustes)
  private critters: { sp: THREE.Sprite; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; hops: number; lastHop: number; sfx: 'quack' | 'boing' | 'cluck' | 'pop' }[] = [];
  // humor físico (sem punição): lançar, cair, inflar, dançar
  private fun?: PlayerFun;
  private shakeT = 0;
  private lastParty = '';
  private flying: { obj: THREE.Object3D; home: THREE.Vector3; vel: THREE.Vector3; t: number }[] = [];
  private raycaster = new THREE.Raycaster();
  private roomTick?: RoomTickFn;
  private tickTime = 0;
  private hintAt = 0;

  // Luzes, trava, marcadores, guia e "Mostre-me"
  private lights?: { amb: THREE.AmbientLight; hemi: THREE.HemisphereLight; dir: THREE.DirectionalLight };
  private locked = false;
  private markers: { g: THREE.Group; arrow: THREE.Mesh; ring: THREE.Mesh }[] = [];
  private guide: THREE.Mesh[] = [];
  private demoStep?: { step: StepDef; idx: number; t: number };
  private wakeLock?: { release(): Promise<void> };

  // Pets
  private pets = new Map<PetType, Pet>();
  private cheer = 0;

  private onKeyDown = (e: KeyboardEvent) => (this.keys[e.key.toLowerCase()] = true);
  private onKeyUp = (e: KeyboardEvent) => (this.keys[e.key.toLowerCase()] = false);
  private onBlur = () => {
    this.keys = {}; // evita o personagem "andar sozinho" se a janela perder o foco com uma tecla apertada
    this.joy.x = 0;
    this.joy.y = 0;
  };
  private onResizeBound = () => this.onResize();
  private unlockAudio = () => {
    this.audio.unlock();
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.removeEventListener(ev, this.unlockAudio);
  };
  private onVisibility = () => {
    if (document.hidden) {
      this.voice.cancel();
      this.audio.stopMusic();
    } else if (this.audio.musicOn()) {
      this.audio.unlock();
    }
  };

  private learning = inject(LearningService);

  constructor(
    private ngZone: NgZone,
    private routine: RoutineService,
    private audio: AudioService,
    private voice: VoiceService,
    private progress: ProgressService
  ) {}

  public initEngine(canvas: HTMLCanvasElement): void {
    const w = window.innerWidth;
    const h = window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 1000);
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('blur', this.onBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.onCanvasTap);
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, this.unlockAudio);
    window.addEventListener('orientationchange', this.onResizeBound);
    window.visualViewport?.addEventListener('resize', this.onResizeBound);
    document.addEventListener('visibilitychange', this.onVisibility);

    // Luzes e chão externo (fixos, não mudam entre as salas)
    const amb = new THREE.AmbientLight(0xffffff, 1.8);
    this.scene.add(amb);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
    hemi.position.set(0, 20, 0);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 1.3);
    dir.position.set(6, 16, 9);
    dir.castShadow = true;
    dir.shadow.mapSize.set(coarse ? 512 : 1024, coarse ? 512 : 1024);
    const sc = dir.shadow.camera;
    sc.left = -12;
    sc.right = 12;
    sc.top = 12;
    sc.bottom = -12;
    sc.far = 60;
    this.scene.add(dir);
    this.lights = { amb, hemi, dir };

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 300),
      new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.31;
    this.scene.add(ground);

    // YXZ: o "girar" fica por fora, então inclinar/deitar funciona em qualquer direção
    this.root.rotation.order = 'YXZ';
    this.scene.add(this.root);
    this.scene.add(this.fx.group);
    this.buildGuide();
    this.applySettings();

    const prof = this.progress.profile();
    this.currentCharacter = prof.avatar;
    this.activePets.set((prof.pets as PetType[]).filter((t) => ['cachorro', 'gato', 'coelho', 'panda'].includes(t)));
    this.loadRoom(this.routine.roomIndex());
    this.loadCharacter(this.currentCharacter);
    this.activePets().forEach((t) => this.spawnPet(t));
    this.ngZone.runOutsideAngular(() => this.gameLoop());
  }

  /** Passa a usar o personagem e os bichinhos da criança que está jogando (depois de trocar de criança) */
  public applyProfile(): void {
    const prof = this.progress.profile();
    this.selectCharacter(prof.avatar);
    for (const pet of this.pets.values()) this.scene.remove(pet.root);
    this.pets.clear();
    this.activePets.set((prof.pets as PetType[]).filter((t) => ['cachorro', 'gato', 'coelho', 'panda'].includes(t)));
    this.activePets().forEach((t) => this.spawnPet(t));
    this.routine.setName(this.progress.activeName());
  }

  /** Menino/Menina trocam o personagem. Os bichos entram e saem como companheiros. */
  public selectCharacter(type: CharacterType): void {
    if (type !== 'menino' && type !== 'menina') {
      this.togglePet(type);
      return;
    }
    if (this.currentCharacter === type && this.model) return;
    this.currentCharacter = type;
    this.loadCharacter(type);
  }

  /** Chamado pelo botão "Começar" da tela inicial: libera som/voz e abre o mapa de fases */
  public begin(): void {
    this.applySettings();
    this.audio.unlock();
    void this.keepAwake();
    this.routine.screen.set('map');
    this.voice.speak(this.fmt('Oi, {nome}! Escolha uma fase para jogar.'));
  }

  /** Mapa -> escolhe uma fase */
  public startLevel(index: number): void {
    if (!ROOMS[index]) return; // fase que não existe: não faz nada (evita tela quebrada)
    this.routine.enter(index);
    this.loadRoom(index);
    if (ROOMS[index].story.length) this.routine.screen.set('story');
    else this.playLevel();
  }

  /** História social lida -> começa a fase */
  public playLevel(): void {
    this.routine.screen.set('play');
    this.idleT = 0;
    this.reminders = 0;
    const def = this.routine.room();
    this.speakStep(this.fmt(def.intro + ' '));
    // a roupa certa para o lugar: troca com mágica ao começar a fase (ex.: roupa de visita na casa da vovó)
    if (this.outfit !== this.roomOutfit) window.setTimeout(() => this.setOutfit(this.roomOutfit, 'magic', true), 1400);
  }

  /** Sai da fase e volta ao mapa */
  public goMap(): void {
    this.voice.cancel();
    this.audio.water(false);
    this.routine.screen.set('map');
  }

  /** Aplica os ajustes salvos (som, voz, qualidade, movimento calmo) */
  public applySettings(): void {
    const st = this.progress.settings();
    this.audio.musicOn.set(st.music);
    this.audio.sfxOn.set(st.sfx);
    this.voice.enabled.set(st.voice);
    this.fx.calm = st.calmMotion;
    this.setTopColor(st.topColor);
    if (this.renderer) {
      this.renderer.setPixelRatio(this.pixelRatio());
      if (this.lights) this.lights.dir.castShadow = st.quality !== 'leve';
    }
    if (!st.music) this.audio.stopMusic();
  }

  private pixelRatio(): number {
    const q = this.progress.settings().quality;
    const base = Math.min(window.devicePixelRatio || 1, 2);
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    return q === 'leve' ? 1 : q === 'alta' ? base : coarse ? Math.min(base, 1.5) : base;
  }

  private setTopColor(hex: number): void {
    if (!hex) return; // 0 = cor padrão do personagem
    this.topMats.forEach((m) => m.color.setHex(hex));
  }

  private async keepAwake(): Promise<void> {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock;
      if (wl && !this.wakeLock) this.wakeLock = await wl.request('screen');
    } catch {
      /* sem suporte: tudo bem */
    }
  }

  /** "Mostre-me": o personagem faz a etapa sozinho para a criança aprender vendo */
  public demo(): void {
    if (!this.routine.started() || this.act || this.demoStep || this.routine.roomDone()) return;
    const cands = this.routine.candidates();
    if (!cands.length) return;
    const steps = this.routine.room().steps;
    let idx = cands[0];
    let best = Infinity;
    for (const i of cands) {
      const d = Math.hypot(this.root.position.x - steps[i].x, this.root.position.z - steps[i].z);
      if (d < best) {
        best = d;
        idx = i;
      }
    }
    this.routine.helps.update((v) => v + 1);
    this.demoStep = { step: steps[idx], idx, t: 0 };
    this.voice.speak('Olhe como eu faço.');
  }

  /** Botão "ouvir de novo" */
  public repeatInstruction(): void {
    this.speakStep('');
  }

  private fmt(t: string): string {
    return t.replace(/\{nome\}/g, this.routine.childName() || 'amiguinho');
  }

  private stepText(): string {
    const step = this.routine.now();
    if (step) return this.fmt(step.say);
    return this.routine.candidates().length ? 'Escolha o que você quer fazer primeiro.' : '';
  }

  private speakStep(prefix: string): void {
    const t = this.stepText();
    if (!t) return;
    this.markerT = 0;
    this.updateMarkersVisual(0);
    this.voice.speak(prefix + t, true);
    const stepObj = this.routine.now();
    const kw = stepObj ? this.learning.keyword(stepObj.label) : null;
    if (kw) {
      this.voice.speak(`${kw.word.toLowerCase()} começa com a letra ${letterRead(kw.first)}.`, false);
    }
  }

  public togglePet(type: PetType): void {
    const list = this.activePets();
    if (list.includes(type)) {
      const pet = this.pets.get(type);
      if (pet) this.scene.remove(pet.root);
      this.pets.delete(type);
      this.activePets.set(list.filter((t) => t !== type));
    } else {
      this.activePets.set([...list, type]);
      this.spawnPet(type);
    }
    this.audio.sfx('pop');
  }

  /** Entrada do joystick virtual: x e y de -1 a 1 (y positivo = para baixo na tela) */
  public setJoystick(x: number, y: number): void {
    this.joy.x = x;
    this.joy.y = y;
  }

  // ---------------------------------------------------------------- SALAS

  public loadRoom(index: number): void {
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      this.disposeGroup(this.roomGroup);
    }
    this.fx.clear();
    this.act = undefined;
    this.forcedAnim = undefined;
    this.locked = false;
    this.demoStep = undefined;
    this.discardHeld();
    this.resetPose();
    this.audio.water(false);

    const def = ROOMS[index];
    this.setLightFactor(def.night ? 0.55 : def.outdoor ? 0.78 : 0.92);
    (this.scene.background as THREE.Color).setHex(def.sky);
    this.boundW = def.w ?? ROOM_W;
    this.boundD = def.d ?? ROOM_D;
    this.camOff = def.cam ?? [3.8, 6.8];
    const built = buildRoom(def);
    this.roomGroup = built.group;
    this.colliders = built.colliders;
    this.props = built.props;
    if (this.fun) {
      this.fun.stars.forEach((s) => this.scene.remove(s));
      this.fun = undefined;
      this.forcedAnim = undefined;
      this.root.rotation.x = 0;
    }
    this.flying = [];
    this.pets.forEach((p) => {
      p.fun = undefined;
      p.root.scale.setScalar(1);
      p.root.rotation.z = 0;
    });
    this.roomOutfit = outfitForRoom(def.id);
    if (def.id === 'quarto') this.showOutfit(this.roomOutfit); // o dia começa de pijama, na cama
    this.roomTick = built.tick;
    this.tickTime = 0;
    this.hintAt = 0;
    this.lastStepKey = '';
    this.scene.add(built.group);

    // A mochila só vai nas costas quando faz sentido: pegar no quarto e ir para a escola.
    // Em qualquer outra fase (casa, visitas, noite...) ela fica guardada.
    const carryPack = def.id === 'rua' || def.id === 'escola';
    if (this.pack && !carryPack) {
      this.root.remove(this.pack);
      this.pack = undefined;
    }
    if (carryPack && !this.pack) {
      const pk = makePack();
      const H = this.charH;
      this.root.add(pk);
      pk.position.set(0, 0.62 * H - 0.4, -0.22 * H);
      pk.scale.setScalar((H / 1.8) * 0.8);
      this.pack = pk;
    }
    this.audio.setMood(index);

    const [sx, sz] = def.spawn ?? [0, 3.4];
    this.root.position.set(sx, 0, sz);
    this.root.rotation.set(0, Math.PI, 0);
    this.heading = Math.PI;
    this.idleT = 0;
    this.reminders = 0;
    if (def.id === 'recreio' && this.pets.size === 0) this.togglePet('cachorro');
    this.sleeping = !!def.sleepStart;
    this.ngZone.run(() => {
      this.routine.sleeping.set(this.sleeping);
      this.routine.busy.set(false);
      this.routine.progressBar.set(0);
    });
    if (this.sleeping) this.placeInBed();

    const outdoor = !!this.routine.room()?.outdoor;
    this.pets.forEach((pet) => (pet.root.visible = outdoor));
    if (outdoor) this.placePetsNear();
    this.camSnap = true;
  }

  /** 1 = luz normal, 0.2 = quase escuro */
  private setLightFactor(f: number): void {
    if (!this.lights) return;
    this.lights.amb.intensity = 1.8 * f;
    this.lights.hemi.intensity = 1.2 * f;
    this.lights.dir.intensity = 1.3 * f;
  }

  private placeInBed(): void {
    this.root.position.set(-4.6, 0.98, -4.1 + this.charH);
    this.root.rotation.y = 0;
    this.pose.lie = -Math.PI / 2;
    this.applyPose();
  }

  private disposeGroup(g: THREE.Group): void {
    g.traverse((o) => {
      const sp = o as THREE.Sprite;
      if (sp.isSprite) {
        sp.material.map?.dispose();
        sp.material.dispose();
        return;
      }
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData['shared']) return; // modelos .glb vêm de um cache compartilhado
      m.geometry?.dispose();
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as (THREE.MeshStandardMaterial | undefined)[];
      mats.forEach((mat) => {
        mat?.map?.dispose();
        mat?.dispose();
      });
    });
  }

  // ---------------------------------------------------------------- MARCADORES E GUIA

  private makeMarker(): { g: THREE.Group; arrow: THREE.Mesh; ring: THREE.Mesh } {
    const mat = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    const g = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), mat(0xfacc15, 0.25));
    bg.rotation.x = -Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 40), mat(0xfacc15, 0.95));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 16), mat(0xfacc15, 1));
    arrow.rotation.x = Math.PI;
    g.add(bg, ring, arrow);
    g.visible = false;
    this.scene.add(g);
    return { g, arrow, ring };
  }

  /** Pontinhos que mostram o caminho até o objetivo */
  private buildGuide(): void {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      this.guide.push(m);
    }
  }

  private hideMarkers(): void {
    this.markers.forEach((m) => (m.g.visible = false));
    this.guide.forEach((m) => (m.visible = false));
  }

  private updateMarkersVisual(dt: number): void {
    const cands = this.routine.candidates();
    if (!this.routine.started() || !cands.length || this.routine.roomDone() || this.act || this.demoStep) {
      this.hideMarkers();
      return;
    }
    const steps = this.routine.room().steps;
    const spokenStep = this.routine.now();
    const spokenIdx = spokenStep ? steps.indexOf(spokenStep) : -1;
    const activeList = spokenIdx >= 0 && cands.includes(spokenIdx) ? [spokenIdx] : cands;

    this.markerT += dt;
    while (this.markers.length < activeList.length) this.markers.push(this.makeMarker());
    let nearest = -1;
    let nearestD = Infinity;
    this.markers.forEach((m, j) => {
      const i = activeList[j];
      if (i === undefined) {
        m.g.visible = false;
        return;
      }
      const st = steps[i];
      m.g.visible = true;
      m.g.position.set(st.x, 0.1, st.z);
      m.arrow.position.y = 2.25 + Math.sin(this.markerT * 6 + j) * 0.32;
      m.ring.scale.setScalar(1.15 + Math.sin(this.markerT * 7 + j) * 0.18);
      const d = Math.hypot(this.root.position.x - st.x, this.root.position.z - st.z);
      if (d < nearestD) {
        nearestD = d;
        nearest = i;
      }
    });

    const tgt = nearest >= 0 ? steps[nearest] : undefined;
    this.guide.forEach((g, k) => {
      if (!tgt || nearestD < 0.75) {
        g.visible = false;
        return;
      }
      const f = ((k + (this.markerT * 1.4) % 1) / this.guide.length) % 1;
      g.visible = true;
      g.position.set(
        this.root.position.x + (tgt.x - this.root.position.x) * f,
        0.11,
        this.root.position.z + (tgt.z - this.root.position.z) * f
      );
    });
  }

  // ---------------------------------------------------------------- ROTINA E AÇÕES

  private updateRoutine(dt: number): void {
    if (this.act) {
      this.hideMarkers();
      this.runAction(dt);
      return;
    }
    const cands = this.routine.candidates();
    if (!this.routine.started() || !cands.length || this.routine.roomDone()) {
      this.hideMarkers();
      return;
    }
    if (this.demoStep) {
      this.hideMarkers();
      this.walkDemo(dt);
      return;
    }
    const steps = this.routine.room().steps;

    const key = `${this.routine.roomIndex()}:${cands.join(',')}`;
    if (key !== this.lastStepKey) {
      this.lastStepKey = key;
      this.idleT = 0;
      this.reminders = 0;
    }
    this.idleT += dt;
    const bandMul = this.progress.profile().ageBand === 'peq' ? 0.6 : this.progress.profile().ageBand === 'gra' ? 1.8 : 1;
    if (this.idleT > 16 * bandMul && this.reminders < 2) {
      this.reminders++;
      this.idleT = 0;
      this.speakStep('');
    }

    const only = cands.length === 1 ? steps[cands[0]] : null;
    if (only && only.trigger === 'move' && this.sleeping) {
      this.hideMarkers();
      if (this.inputActive) this.startAction(only, cands[0]);
      return;
    }
    if (only && only.auto) {
      this.hideMarkers();
      if (this.idleT > 2.2) this.startAction(only, cands[0]);
      return;
    }

    this.updateMarkersVisual(dt);

    if (!this.sleeping && !this.locked) {
      for (const i of cands) {
        const st = steps[i];
        if (Math.hypot(this.root.position.x - st.x, this.root.position.z - st.z) < INTERACT_RADIUS) {
          this.startAction(st, i);
          return;
        }
      }
    }
  }

  /** Obstáculos vivos da fase (semáforo, carros, poças...) */
  private runRoomTick(dt: number): void {
    if (!this.roomTick || !this.routine.started() || this.routine.roomDone()) return;
    this.tickTime += dt;
    this.roomTick({
      dt,
      time: this.tickTime,
      player: this.root.position,
      props: this.props,
      colliders: this.colliders,
      push: (x, z) => {
        if (this.act) return;
        this.root.position.x = x;
        this.root.position.z = z;
      },
      hint: (t) => {
        const now = performance.now();
        if (now - this.hintAt < 6500) return;
        this.hintAt = now;
        this.voice.speak(this.fmt(t), false);
      },
      sfx: (n) => this.audio.sfx(n),
      splash: (x, z) => this.splashAt(x, z),
      fun: (kind, dx = 0, dz = 1) => this.playerFun(kind, dx, dz),
      gag: () => this.showLick(),
      shake: (s) => (this.shakeT = Math.max(this.shakeT, s)),
      popup: (e, x, y, z, size = 0.9) => this.fx.popup(e, new THREE.Vector3(x, y, z), 1.6, size),
      sparkle: (x, y, z) => this.fx.sparkle(new THREE.Vector3(x, y, z), 16),
      confetti: (x, z) => this.fx.confetti(x, 2.2, z, 80),
      say: (t) => this.voice.speak(this.fmt(t), false),
    });
  }

  private splashAt(x: number, z: number): void {
    for (let i = 0; i < 12; i++) {
      this.fx.water.emit(x + (Math.random() - 0.5) * 0.5, 0.1, z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 2.2, 2.2 + Math.random() * 2, (Math.random() - 0.5) * 2.2, 0x7dd3fc, 0.6);
    }
  }

  private walkDemo(dt: number): void {
    const d = this.demoStep!;
    const s = d.step;
    d.t += dt;
    const p = this.root.position;
    const dx = s.x - p.x;
    const dz = s.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (this.sleeping || this.locked || dist < 0.35 || d.t > 4.5) {
      this.demoStep = undefined;
      this.startAction(s, d.idx, true);
      return;
    }
    const sp = Math.min(WALK_SPEED * 1.4 * dt, dist);
    p.x += (dx / dist) * sp;
    p.z += (dz / dist) * sp;
    this.heading = Math.atan2(dx, dz);
    let diff = this.heading - this.root.rotation.y;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.root.rotation.y += diff * (1 - Math.exp(-14 * dt));
    this.isMoving = true;
    this.isRunning = false;
  }

  private startAction(step: StepDef, idx: number, demo = false): void {
    const action = ACTIONS[step.action];
    if (!action) {
      console.warn(`[rotina] ação \"${step.action}\" não existe: etapa pulada`);
      this.ngZone.run(() => this.routine.completeStep(idx));
      return;
    }
    const faceYaw = Math.atan2(step.look[0] - step.x, step.look[1] - step.z);
    this.root.updateMatrixWorld(true);
    const ctx = this.makeCtx(step, faceYaw, demo);
    this.act = { idx, demo, step, action, ctx, t: 0 };
    if (!demo) this.startSound(step.action);
    this.sleeping = false;
    this.lastProgress = -1;
    this.ngZone.run(() => {
      this.routine.sleeping.set(false);
      this.routine.busy.set(true);
      this.routine.progressBar.set(0);
    });
    action.start?.(ctx);
  }

  private runAction(dt: number): void {
    const a = this.act!;
    a.t += dt;
    a.ctx.time = a.t;
    const p = Math.min(1, a.t / a.action.duration);
    this.root.updateMatrixWorld(true);

    this.handReq = {};
    a.ctx.moving = false;

    if (!a.action.ownsMove) {
      const k = 1 - Math.exp(-10 * dt);
      this.root.position.x += (a.step.x - this.root.position.x) * k;
      this.root.position.z += (a.step.z - this.root.position.z) * k;
      this.root.position.y = this.pose.y;
    }
    if (a.t < 0.45) {
      let diff = a.ctx.faceYaw - this.root.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.root.rotation.y += diff * (1 - Math.exp(-12 * dt));
    }
    this.isRunning = false;

    a.action.update(a.ctx, p, dt);
    this.isMoving = a.ctx.moving || (!a.action.ownsMove && a.t < 0.3);

    const q = Math.round(p * 50);
    if (q !== this.lastProgress) {
      this.lastProgress = q;
      this.ngZone.run(() => this.routine.progressBar.set(q / 50));
    }
    // algumas ações esperam o jogador (ex.: a história da mamãe) além do tempo previsto
    if (p >= 1 && !a.action.hold?.(a.ctx)) this.finishAction();
  }

  /** Som no começo de cada ação, para a rotina ter vida (tudo gerado por código) */
  private startSound(action: string): void {
    const A = this.audio;
    const m: [RegExp, () => void][] = [
      [/^(brush|rinse|shower|washHands)$/, () => A.sfx('bubble')],
      [/^(eat|lunch|fruit|pickFruit|pickBread|pickMilk|dishes)$/, () => A.sfx('crunch')],
      [/^(dress|shoes|backpack|storePack)$/, () => A.sfx('zip')],
      [/^(knockVovo|titia1|bomDiaProf)$/, () => A.sfx('knock')],
      [/^(ringBell|waitSignal|raiseHand)$/, () => A.sfx('bell')],
      [/^(book|biblio\d|bedtimeStory|vovoStory|vovoStorySofa)$/, () => A.sfx('page')],
      [/^(draw|licao\d)$/, () => A.sfx('pencil')],
      [/^(dog|pet|fetch)$/, () => A.sfx('bark')],
      [/^(pay)$/, () => A.sfx('coin')],
      [/^(ducks)$/, () => A.sfx('quack')],
      [/^(boardBus|boardCar|waitBus)$/, () => A.sfx('honk')],
      [/^(closeDoor|cabinet)$/, () => A.sfx('close')],
      [/^(openGate|openMouth)$/, () => A.sfx('open')],
      [/^(sticker|plant)$/, () => A.sfx('sparkle')],
      [/^(slide|sandcastle|toys|brin\d)$/, () => A.sfx('whoosh')],
      [/^(wake|sleepNow|momLights)$/, () => A.sfx('yawn')],
      [/^(festa\d)$/, () => A.sfx('whistle')],
      [/^(cabelo\d)$/, () => A.sfx('whoosh')],
    ];
    m.find(([re]) => re.test(action))?.[1]();
  }

  private finishAction(): void {
    const a = this.act!;
    this.act = undefined;
    this.forcedAnim = undefined;
    this.resetPose();
    a.action.end?.(a.ctx);
    this.isMoving = false;
    this.handReq = {};
    this.cheer = 1.4;
    this.idleT = 0;
    this.audio.sfx('chime');
    // um som engraçado de vez em quando, para a criança sorrir
    if (Math.random() < 0.4) window.setTimeout(() => this.audio.sfx((['boop', 'tada', 'giggle', 'whistle'] as const)[Math.floor(Math.random() * 4)]), 450);
    this.fx.sparkle(new THREE.Vector3(this.root.position.x, this.charH * 0.9, this.root.position.z), 22);
    this.maybeSurprise();
    this.nextTurn();

    this.ngZone.run(() => {
      this.routine.busy.set(false);
      this.routine.progressBar.set(0);
      const roomName = this.routine.room().name;
      const roomFinished = this.routine.completeStep(a.idx);
      if (!roomFinished) {
        const praise = PRAISES[Math.floor(Math.random() * PRAISES.length)];
        void this.voice.whenIdle().then(() => {
          if (this.routine.screen() === 'play' && !this.routine.roomDone()) {
            this.speakStep(this.fmt(praise) + ' ');
          }
        });
        return;
      }
      const p = this.root.position;
      this.fx.confetti(p.x, 1.5, p.z, 110);
      void this.voice.whenIdle().then(() => {
        if (this.routine.screen() !== 'play') return;
        this.audio.sfx('fanfare');
        window.setTimeout(() => this.audio.sfx('applause'), 500);
        window.setTimeout(() => this.audio.sfx('tada'), 1200);
        this.voice.speak(this.fmt(`Parabéns, {nome}! Você terminou: ${roomName}.`), true);
        this.fx.confetti(p.x, 1.5, p.z, 80);
        void this.voice.whenIdle(5000).then(() => {
          window.setTimeout(() => this.ngZone.run(() => {
            if (this.routine.screen() === 'play') this.routine.screen.set('end');
          }), 600);
        });
      });
    });
  }

  private makeCtx(step: StepDef, faceYaw: number, demo = false): ActionCtx {
    const H = this.charH;
    const state: Record<string, unknown> = {};
    return {
      props: this.props,
      root: this.root,
      room: this.roomGroup!,
      H,
      stand: new THREE.Vector3(step.x, 0, step.z),
      faceYaw,
      fx: this.fx,
      audio: this.audio,
      pose: this.pose,
      time: 0,
      moving: false,
      state,
      setAnim: (anim) => (this.forcedAnim = anim),
      at: (fx, fy, fz) => this.root.localToWorld(new THREE.Vector3(fx * H, fy * H, fz * H)),
      held: () => this.held,
      hold: (o) => {
        if (this.held && this.held !== o) this.held.parent?.remove(this.held);
        this.root.attach(o);
        o.position.set(0, 0.56 * H, 0.28 * H);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(0.65);
        this.held = o;
      },
      release: () => {
        const o = this.held;
        if (!o) return undefined;
        this.roomGroup!.attach(o);
        this.held = undefined;
        return o;
      },
      discard: () => this.discardHeld(),
      lock: (v) => (this.locked = v),
      setLight: (f) => this.setLightFactor(f),
      say: (t) => this.voice.speak(this.fmt(t), false),
      reach: (side, target, w = 1) => {
        this.handReq[side] = target ? { p: target.clone(), w } : undefined;
      },
      look: (x, z, dt) => {
        const yaw = Math.atan2(x - this.root.position.x, z - this.root.position.z);
        let diff = yaw - this.root.rotation.y;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.root.rotation.y += diff * (1 - Math.exp(-10 * dt));
      },
      unwearBackpack: () => {
        const o = this.pack;
        if (!o) return undefined;
        this.roomGroup!.attach(o);
        this.pack = undefined;
        return o;
      },
      pet: () => {
        const p = this.pets.get('cachorro') ?? [...this.pets.values()][0];
        if (!p) return undefined;
        p.controlled = true;
        return {
          root: p.root,
          set: (m: boolean, f = false) => {
            p.moving = m;
            p.fast = f;
          },
          release: () => {
            p.controlled = false;
            p.moving = false;
          },
        };
      },
      recolorTop: (hex) => this.setTopColor(hex),
      setOutfit: (id) => this.setOutfit(id as OutfitId, 'burst'),
      outfit: step.outfit,
      setVisible: (v) => (this.root.visible = v),
      demo,
      openStory: (who = 'mamãe') => {
        if (demo) return;
        this.ngZone.run(() => this.routine.bedtime.set({ open: true, done: false, who }));
      },
      storyDone: () => demo || this.routine.bedtime().done,
      splash: (x, z) => this.splashAt(x, z),
      wearBackpack: (o) => {
        this.root.attach(o);
        o.position.set(0, 0.62 * H - 0.4, -0.22 * H);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar((H / 1.8) * 0.8);
        this.pack = o;
      },
      once: (key, fn) => {
        if (!state['_o' + key]) {
          state['_o' + key] = true;
          fn();
        }
      },
      every: (key, dt, interval, fn) => {
        const k = '_e' + key;
        state[k] = ((state[k] as number) ?? 0) + dt;
        while ((state[k] as number) >= interval) {
          state[k] = (state[k] as number) - interval;
          fn();
        }
      },
    };
  }

  private discardHeld(): void {
    if (this.held) {
      this.held.parent?.remove(this.held);
      this.held = undefined;
    }
  }

  private resetPose(): void {
    Object.assign(this.pose, { y: 0, lean: 0, sway: 0, stretch: 0, lie: 0 });
    this.root.visible = true;
    this.applyPose();
    if (!this.sleeping && !this.locked) this.root.position.y = 0;
  }

  private applyPose(): void {
    this.root.rotation.x = this.pose.lie + this.pose.lean;
    this.root.rotation.z = this.pose.sway;
    this.root.scale.y = 1 + this.pose.stretch;
  }

  // ---------------------------------------------------------------- PERSONAGEM

  private async loadCharacter(type: CharacterType): Promise<void> {
    const token = ++this.loadToken;

    if (this.model) this.root.remove(this.model);
    this.mixer?.stopAllAction();
    this.mixer = undefined;
    this.actions = {};
    this.currentAnim = undefined;
    this.model = undefined;
    this.topMats = [];

    try {
      const model = await new FBXLoader().loadAsync(`assets/models/${type}.fbx`);
      if (token !== this.loadToken) return;

      // Normaliza altura do personagem Mixamo para o mundo do jogo
      model.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(model, true);
      const rawH = rawBox.max.y - rawBox.min.y;
      const targetH = type === 'menina' ? 1.68 : 1.78;
      if (isFinite(rawH) && rawH > 0) {
        model.scale.multiplyScalar(targetH / rawH);
        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model, true);
        model.position.y -= scaledBox.min.y;
        this.charH = targetH;
      }

      this.prepareMeshes(model);
      this.collectTopMaterials(model);

      this.model = model;
      this.root.add(model);

      this.addRoyalAccessories(model, type);
      this.buildClothes(model, type);
      await this.loadMixamoAnimations(model, token);
      if (token !== this.loadToken) return;

      this.setTopColor(this.progress.settings().topColor);
      this.findArms(model);
      if (this.sleeping) this.placeInBed();
    } catch (err) {
      console.warn(`Erro ao carregar ${type}:`, err);
    }
  }

  /** Monta as roupas 3D do personagem (pijama, uniforme, visita, festa) */
  private buildClothes(model: THREE.Object3D, type: CharacterType): void {
    const savedRot = this.root.rotation.clone();
    const savedScale = this.root.scale.clone();
    this.root.rotation.set(0, 0, 0);
    this.root.scale.set(1, 1, 1);
    this.root.updateMatrixWorld(true);
    try {
      this.outfits = buildOutfits(model, this.charH, type === 'menina');
    } catch (e) {
      console.warn('Erro ao montar roupas:', e);
      this.outfits = undefined;
    }
    this.root.rotation.copy(savedRot);
    this.root.scale.copy(savedScale);
    this.root.updateMatrixWorld(true);
    this.showOutfit(this.outfit);
  }

  private showOutfit(id: OutfitId): void {
    this.outfit = id;
    if (!this.outfits) return;
    for (const [k, list] of Object.entries(this.outfits)) list.forEach((o) => (o.visible = k === id));
    // coroa e capa só no dia a dia (não combinam com touca, chapéu de festa e roupa de escola)
    if (this.crownObj) this.crownObj.visible = id !== 'pijama' && id !== 'festa';
    if (this.capeObj) this.capeObj.visible = id === 'dia';
  }

  /**
   * Troca de roupa. 'now' = na hora; 'burst' = na hora com brilho (usado dentro de uma ação);
   * 'magic' = o personagem gira e a roupa muda no meio, com estrelinhas e confete.
   */
  public setOutfit(id: OutfitId, mode: 'now' | 'burst' | 'magic' = 'now', quiet = false): void {
    if (mode === 'now') {
      this.showOutfit(id);
      return;
    }
    const line = OUTFIT_LINES[id];
    if (mode === 'burst') {
      this.showOutfit(id);
      this.outfitFx();
    } else {
      this.magicTarget = id;
      this.magicT = 1.1;
    }
    if (!quiet) this.voice.speak(line, false);
  }

  private outfitFx(): void {
    const p = this.root.position;
    this.audio.sfx('sparkle');
    this.audio.sfx('giggle');
    this.fx.sparkle(new THREE.Vector3(p.x, this.charH * 0.6, p.z), 45);
    this.fx.confetti(p.x, this.charH * 1.1, p.z, 40);
    this.fx.popup('✨', new THREE.Vector3(p.x, this.charH + 0.4, p.z), 1.6, 1.1);
  }

  // ===================================================================== HUMOR FÍSICO (tudo sem punição)
  /** Toque num bichinho: ele infla e sai voando em zigue-zague, ou dança junto com o personagem */
  private onCanvasTap = (e: PointerEvent): void => {
    if (this.routine.screen() !== 'play' || this.routine.paused() || this.act || this.fun) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    for (const pet of this.pets.values()) {
      if (!pet.root.visible || pet.fun || pet.controlled) continue;
      if (this.raycaster.intersectObject(pet.root, true).length) {
        this.petGag(pet);
        return;
      }
    }
  };

  private petGag(pet: Pet, kind?: 'inflate' | 'dance'): void {
    const k = kind ?? (Math.random() < 0.5 ? 'inflate' : 'dance');
    pet.fun = { kind: k, t: 0, step: 0, went: false, from: pet.root.position.clone(), beat: -1 };
    if (k === 'dance') {
      this.cheer = 3;
      this.audio.sfx('clown');
    }
  }

  private petGagStep(pet: Pet, dt: number): void {
    const f = pet.fun!;
    f.t += dt;
    const r = pet.root;
    const p = this.root.position;
    if (f.kind === 'inflate') {
      if (f.t < 0.9) {
        const k = f.t / 0.9;
        r.scale.setScalar(1 + 2.4 * k);
        r.rotation.z = Math.sin(f.t * 30) * 0.08 * k;
        const st = Math.floor(f.t / 0.18) + 1;
        if (st !== f.step) {
          f.step = st;
          this.audio.inflate(Math.min(5, st));
        }
      } else if (f.t < 1.15) {
        r.rotation.z = Math.sin(f.t * 80) * 0.12; // treme antes de soltar o ar
      } else {
        if (!f.went) {
          f.went = true;
          f.from = r.position.clone();
          this.audio.sfx('deflate');
          this.fx.popup('💨', new THREE.Vector3(r.position.x, 1.6, r.position.z), 1.4, 1.0);
        }
        const k = (f.t - 1.15) / 1.9;
        if (k >= 1) {
          r.scale.setScalar(1);
          r.rotation.z = 0;
          r.position.y = 0;
          pet.fun = undefined;
          return;
        }
        const tx = p.x - 1.4;
        const tz = p.z + 0.6;
        r.scale.setScalar(3.4 - 2.4 * k);
        r.position.x = THREE.MathUtils.lerp(f.from.x, tx, k) + Math.sin(k * Math.PI * 6) * 2.4 * (1 - k);
        r.position.z = THREE.MathUtils.lerp(f.from.z, tz, k) + Math.cos(k * Math.PI * 5) * 1.4 * (1 - k);
        r.position.y = (1.4 + Math.sin(k * Math.PI * 4) * 0.8) * (1 - k);
        r.rotation.y += dt * 14;
        r.rotation.z = Math.sin(k * 24) * 0.5 * (1 - k);
      }
    } else {
      if (f.t >= 2.8) {
        r.position.y = 0;
        pet.fun = undefined;
        return;
      }
      r.position.y = Math.abs(Math.sin(f.t * 9)) * 0.45;
      r.rotation.y += dt * 3;
      const beat = Math.floor(f.t / 0.35);
      if (beat !== f.beat) {
        f.beat = beat;
        this.audio.sfx(pet.type === 'gato' ? 'meow' : pet.type === 'cachorro' ? 'bark' : pet.type === 'coelho' ? 'pop' : beat % 3 === 2 ? 'burp' : 'squeak');
      }
    }
    pet.moving = false;
    this.animatePet(pet, dt);
  }

  /** Lança o personagem pelo ar (helicóptero), faz uma cambalhota ou o derruba de costas; sempre termina sentadinho e tonto, rindo */
  private playerFun(kind: 'launch' | 'tumble' | 'fall', dx: number, dz: number): void {
    if (this.fun || this.act || this.sleeping || this.locked) return;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const p = this.root.position;
    const dist = kind === 'launch' ? 3.4 : kind === 'tumble' ? 1.8 : 0;
    const w = this.routine.room()?.w ?? ROOM_W;
    const d = this.routine.room()?.d ?? ROOM_D;
    const to = new THREE.Vector3(
      THREE.MathUtils.clamp(p.x + ux * dist, -w / 2 + 0.7, w / 2 - 0.7),
      0,
      THREE.MathUtils.clamp(p.z + uz * dist, -d / 2 + 0.7, d / 2 - 0.7)
    );
    this.fun = { kind, t: 0, dur: kind === 'launch' ? 1.5 : kind === 'tumble' ? 1.1 : 1.9, from: p.clone(), to, yaw: this.root.rotation.y, phase: 'air', sitT: 0, stars: [] };
    this.isMoving = false;
    this.forcedAnim = undefined;
    this.audio.sfx(kind === 'fall' ? 'boing' : 'whoosh');
    if (kind === 'launch') this.audio.sfx('boingDeep');
  }

  private updateFun(dt: number): void {
    const f = this.fun;
    if (!f) return;
    const r = this.root;
    const H = this.charH;
    if (f.phase === 'air') {
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      if (f.kind === 'fall') {
        const a = f.t < 0.3 ? f.t / 0.3 : f.t > f.dur - 0.45 ? Math.max(0, (f.dur - f.t) / 0.45) : 1;
        r.rotation.x = -Math.PI * 0.5 * a;
        r.position.y = 0.18 * a;
        if (f.t >= f.dur) {
          r.rotation.x = 0;
          r.position.y = 0;
          this.audio.sfx('giggle');
          this.fun = undefined;
        }
        return;
      }
      r.position.x = THREE.MathUtils.lerp(f.from.x, f.to.x, k);
      r.position.z = THREE.MathUtils.lerp(f.from.z, f.to.z, k);
      r.position.y = Math.sin(Math.PI * k) * (f.kind === 'launch' ? 2.6 : 1.1);
      if (f.kind === 'launch') r.rotation.y = f.yaw + f.t * 20; // girando feito helicóptero
      else r.rotation.x = k * Math.PI * 2; // cambalhota
      if (k >= 1) {
        r.rotation.x = 0;
        r.rotation.y = f.yaw;
        r.position.y = 0;
        f.phase = 'dizzy';
        this.audio.sfx('splat');
        this.audio.sfx('giggle');
        f.stars = [0, 1, 2].map(() => {
          const s = emojiSprite('⭐', 0.45);
          this.scene.add(s);
          return s;
        });
      }
      return;
    }
    // sentado no chão, com estrelinhas rodando na cabeça
    f.sitT += dt;
    this.forcedAnim = 'sit';
    r.position.y = -0.36;
    r.rotation.y = f.yaw;
    f.stars.forEach((s, i) => {
      const a = f.sitT * 6 + (i * Math.PI * 2) / 3;
      s.position.set(r.position.x + Math.cos(a) * 0.45, H + 0.1 + Math.sin(f.sitT * 5 + i) * 0.04, r.position.z + Math.sin(a) * 0.45);
    });
    if (f.sitT > 1.7) {
      f.stars.forEach((s) => {
        this.scene.remove(s);
        s.material.map?.dispose();
        s.material.dispose();
      });
      this.forcedAnim = undefined;
      r.position.y = 0;
      this.resolveCollisions(r.position, PLAYER_RADIUS);
      this.fun = undefined;
    }
  }

  /** O cachorrinho lambe a tela inteira */
  private showLick(): void {
    this.audio.sfx('slurp');
    this.ngZone.run(() => {
      const id = Date.now();
      this.routine.gag.set({ kind: 'lick', id });
      window.setTimeout(() => {
        if (this.routine.gag()?.id === id) this.routine.gag.set(null);
      }, 4200);
    });
  }

  /** Botão da festa (canto direito): uma surpresa engraçada diferente a cada vez */
  public partyButton(): void {
    if (this.routine.screen() !== 'play' || this.fun || this.act || this.routine.paused()) return;
    const all = ['tumble', 'toot', 'dance', 'inflate'];
    const choices = all.filter((x) => x !== this.lastParty);
    const pick = choices[Math.floor(Math.random() * choices.length)];
    this.lastParty = pick;
    const p = this.root.position;
    const fx = Math.sin(this.root.rotation.y);
    const fz = Math.cos(this.root.rotation.y);
    if (pick === 'tumble') {
      this.fx.popup('🤪', new THREE.Vector3(p.x, this.charH + 0.5, p.z), 1.4, 1.1);
      this.playerFun('tumble', fx, fz);
    } else if (pick === 'toot') {
      this.audio.sfx('toot');
      this.fx.popup('💨', new THREE.Vector3(p.x - fx * 0.5, 0.9, p.z - fz * 0.5), 1.6, 1.2);
      this.shakeT = 0.5;
      this.cheer = 1.6;
      this.flyAwayProps();
      window.setTimeout(() => this.audio.sfx('laugh'), 700);
    } else if (pick === 'dance') {
      this.audio.sfx('clown');
      this.cheer = 3;
      this.fx.confetti(p.x, this.charH * 1.3, p.z, 70);
      this.pets.forEach((pet) => !pet.controlled && !pet.fun && this.petGag(pet, 'dance'));
    } else {
      this.pets.forEach((pet) => !pet.controlled && !pet.fun && this.petGag(pet, 'inflate'));
      this.audio.sfx('giggle');
    }
  }

  /** Os cones (e o que for "voável") saem voando e depois voltam rolando para o lugar */
  private flyAwayProps(): void {
    for (const [name, obj] of Object.entries(this.props)) {
      if (!/^cone/.test(name) || obj.userData['busy'] || this.flying.some((f) => f.obj === obj)) continue;
      this.flying.push({ obj, home: obj.position.clone(), vel: new THREE.Vector3((Math.random() - 0.5) * 9, 7 + Math.random() * 3, (Math.random() - 0.7) * 6), t: 0 });
      obj.userData['busy'] = true;
    }
  }

  private updateFlying(dt: number): void {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt;
      const o = f.obj;
      if (f.t < 2.2) {
        f.vel.y -= 16 * dt;
        o.position.addScaledVector(f.vel, dt);
        if (o.position.y < 0) {
          o.position.y = 0;
          f.vel.y = Math.abs(f.vel.y) * 0.35;
          f.vel.x *= 0.6;
          f.vel.z *= 0.6;
        }
        o.rotation.z += dt * 9;
        o.rotation.x += dt * 6;
      } else if (f.t < 3.4) {
        const k = (f.t - 2.2) / 1.2;
        o.position.lerp(f.home, Math.min(1, k * 0.25 + 0.02));
        o.rotation.z *= 0.9;
        o.rotation.x *= 0.9;
      } else {
        o.position.copy(f.home);
        o.rotation.set(0, 0, 0);
        o.userData['busy'] = false;
        this.audio.sfx('boing');
        this.flying.splice(i, 1);
      }
    }
  }

  /** Jogando juntos no mesmo aparelho: depois de cada etapa passa a vez para a próxima criança */
  private nextTurn(): void {
    const ids = this.routine.together();
    if (ids.length < 2 || this.routine.roomDone()) return;
    const n = (this.routine.turn() + 1) % ids.length;
    this.routine.turn.set(n);
    this.ngZone.run(() => this.setPlayer(ids[n]));
  }

  /** Coloca na tela o personagem da criança da vez (sem mexer no progresso de ninguém) */
  public setPlayer(id: string): void {
    const c = this.progress.children().find((x) => x.id === id);
    if (!c) return;
    this.routine.childName.set(c.name);
    if (this.currentCharacter !== c.profile.avatar) this.selectCharacter(c.profile.avatar);
    window.setTimeout(() => {
      this.audio.sfx('chime');
      this.fx.popup('🔄', new THREE.Vector3(this.root.position.x, this.charH + 0.5, this.root.position.z), 1.6, 1.1);
      this.voice.speak(`Agora é a vez de ${c.name}!`, false);
    }, 1400);
  }

  /** Começa a jogar juntos (2 ou mais crianças se revezando) ou volta a jogar sozinho (lista vazia) */
  public setTogether(ids: string[]): void {
    this.routine.together.set(ids.length >= 2 ? ids : []);
    this.routine.turn.set(0);
    if (ids.length >= 2) {
      this.progress.switchChild(ids[0]);
      this.applyProfile();
    }
  }

  /** Um bichinho atravessa a tela pulando, com um somzinho engraçado (só às vezes, e nunca assusta) */
  private maybeSurprise(): void {
    const st = this.progress.settings();
    if (!st.surprises || st.calmMotion || Math.random() > 0.5 || this.critters.length) return;
    const pick = [
      { e: '🐥', sfx: 'cluck' as const }, { e: '🦆', sfx: 'quack' as const }, { e: '🐸', sfx: 'boing' as const },
      { e: '🐰', sfx: 'pop' as const }, { e: '🐢', sfx: 'pop' as const }, { e: '🐞', sfx: 'pop' as const }, { e: '🐿️', sfx: 'boing' as const },
    ][Math.floor(Math.random() * 7)];
    const p = this.root.position;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const sp = emojiSprite(pick.e, 0.95);
    const from = new THREE.Vector3(p.x - 5 * dir, 0.5, p.z + 1.7);
    const to = new THREE.Vector3(p.x + 5 * dir, 0.5, p.z + 1.7);
    sp.position.copy(from);
    this.scene.add(sp);
    this.critters.push({ sp, t: 0, dur: pick.e === '🐢' ? 6 : 4, from, to, hops: 6, lastHop: -1, sfx: pick.sfx });
  }

  private updateCritters(dt: number): void {
    for (let i = this.critters.length - 1; i >= 0; i--) {
      const c = this.critters[i];
      c.t += dt;
      const k = Math.min(1, c.t / c.dur);
      c.sp.position.lerpVectors(c.from, c.to, k);
      const hop = Math.floor(k * c.hops);
      c.sp.position.y = 0.5 + Math.abs(Math.sin(k * c.hops * Math.PI)) * 0.55;
      if (hop !== c.lastHop && k < 1) {
        c.lastHop = hop;
        if (hop % 2 === 0) this.audio.sfx(c.sfx);
      }
      if (k >= 1) {
        this.scene.remove(c.sp);
        c.sp.material.map?.dispose();
        c.sp.material.dispose();
        this.critters.splice(i, 1);
      }
    }
  }

  private updateMagic(dt: number): void {
    if (this.magicT <= 0 || !this.model) return;
    this.magicT -= dt;
    const k = Math.min(1, Math.max(0, 1 - this.magicT / 1.1));
    this.model.rotation.y = k * Math.PI * 4; // dois giros
    if (k >= 0.5 && this.magicTarget) {
      this.showOutfit(this.magicTarget);
      this.magicTarget = undefined;
      this.outfitFx();
    }
    if (this.magicT <= 0) this.model.rotation.y = 0;
  }

  private prepareMeshes(obj: THREE.Object3D): void {
    obj.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false; // evita o personagem "sumir" ao animar
      }
    });
  }

  private collectTopMaterials(model: THREE.Object3D): void {
    model.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
      mats.forEach((mat) => {
        if (!mat || PROTECTED.test(mat.name)) return;
        if (MATERIAL_KEYWORDS.top.some((k) => mat.name.toLowerCase().includes(k))) {
          this.topMats.push(mat);
        }
      });
    });
  }

  private findBone(model: THREE.Object3D, patterns: RegExp[], exclude?: RegExp): THREE.Object3D {
    const bones: THREE.Object3D[] = [];
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone) bones.push(o);
    });
    for (const p of patterns) {
      const found = bones.find((b) => p.test(b.name) && !(exclude && exclude.test(b.name)));
      if (found) return found;
    }
    return model;
  }

  private attachToBone(obj: THREE.Object3D, bone: THREE.Object3D, worldPos: THREE.Vector3): void {
    bone.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    bone.getWorldQuaternion(q);
    bone.getWorldScale(s);

    obj.position.copy(bone.worldToLocal(worldPos.clone()));
    obj.quaternion.copy(q.invert());
    obj.scale.set(1 / s.x, 1 / s.y, 1 / s.z);
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    bone.add(obj);
  }

  private addRoyalAccessories(model: THREE.Object3D, type: CharacterType): void {
    const style = ROYAL[type];
    if (!style) return;

    const savedRot = this.root.rotation.clone();
    const savedScale = this.root.scale.clone();
    this.root.rotation.set(0, 0, 0);
    this.root.scale.set(1, 1, 1);
    this.root.updateMatrixWorld(true);
    const restore = () => {
      this.root.rotation.copy(savedRot);
      this.root.scale.copy(savedScale);
      this.root.updateMatrixWorld(true);
    };

    const box = new THREE.Box3().setFromObject(model, true);
    const H = box.max.y - box.min.y;
    if (!isFinite(H) || H <= 0) {
      restore();
      return;
    }
    this.charH = H;
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const y = (k: number) => box.min.y + H * k;

    // --- Coroa
    const gold = new THREE.MeshStandardMaterial({ color: style.crown, metalness: 0.3, roughness: 0.4 });
    const crown = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * H, 0.075 * H, 0.035 * H, 16, 1, true), gold);
    (ring.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    crown.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.014 * H, 0.05 * H, 8), gold);
      spike.position.set(Math.cos(a) * 0.075 * H, 0.04 * H, Math.sin(a) * 0.075 * H);
      crown.add(spike);
    }
    const head = this.findBone(model, [/^head$/i, /head/i], /top|end|tip/i);
    this.attachToBone(crown, head, new THREE.Vector3(cx, box.max.y - 0.005 * H, cz));
    this.crownObj = crown;
    this.capeObj = undefined;

    // --- Capa (príncipe)
    if (style.cape !== undefined) {
      const capeH = 0.42 * H;
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.3 * H, capeH, 0.012 * H),
        new THREE.MeshStandardMaterial({ color: style.cape, roughness: 0.8 })
      );
      const chest = this.findBone(model, [/upperchest/i, /chest/i, /spine2/i, /torso/i, /spine/i]);
      this.attachToBone(cape, chest, new THREE.Vector3(cx, y(0.79) - capeH / 2, cz - 0.075 * H));
      this.capeObj = cape;
    }

    restore();
  }

  // ---------------------------------------------------------------- ANIMAÇÕES

  private async loadMixamoAnimations(model: THREE.Object3D, token: number): Promise<void> {
    this.mixer = new THREE.AnimationMixer(model);
    const loader = new FBXLoader();
    const animNames: AnimName[] = ['idle', 'walk', 'run', 'sit', 'angry'];

    const boneNames: string[] = [];
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone) boneNames.push(o.name);
    });
    const usesColon = boneNames.some((n) => n.includes(':'));

    await Promise.all(
      animNames.map(async (name) => {
        try {
          let baseClip = this.clipCache.get(name);
          if (!baseClip) {
            const animFbx = await loader.loadAsync(`assets/models/${name}.fbx`);
            if (!animFbx.animations.length) return;
            baseClip = animFbx.animations[0].clone();
            baseClip.name = name;
            baseClip.tracks = baseClip.tracks.filter((t) => !/Hips\.position$/i.test(t.name));
            this.clipCache.set(name, baseClip);
          }
          if (token !== this.loadToken || !this.mixer) return;

          const clip = baseClip.clone();
          clip.tracks.forEach((t) => {
            t.name = usesColon
              ? t.name.replace(/^mixamorig(?!:)/, 'mixamorig:')
              : t.name.replace(/^mixamorig:/, 'mixamorig');
          });
          this.actions[name] = this.mixer.clipAction(clip);
        } catch (err) {
          console.warn(`Animação ${name}.fbx não carregada:`, err);
        }
      })
    );

    if (this.actions.walk) this.actions.walk.timeScale = 1.2;
    if (this.actions.run) this.actions.run.timeScale = 1.1;
    this.playAnim('idle');
  }

  private playAnim(name: AnimName): void {
    if (this.currentAnim === name) return;
    const next = this.actions[name];
    if (!next) return;
    const prev = this.currentAnim ? this.actions[this.currentAnim] : undefined;

    next.reset().setEffectiveWeight(1).fadeIn(0.2).play();
    prev?.fadeOut(0.2);
    this.currentAnim = name;
  }

  // ---------------------------------------------------------------- LOOP

  private gameLoop = (): void => {
    this.animationFrameId = requestAnimationFrame(this.gameLoop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (this.routine.paused()) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.updateMovement(dt);
    if (!this.sleeping && !this.locked && !this.act && !this.fun) this.resolveCollisions(this.root.position, PLAYER_RADIUS);
    this.updateRoutine(dt);
    this.runRoomTick(dt);
    this.updateMagic(dt);
    this.updateCritters(dt);
    this.applyPose();
    this.updateFun(dt);
    this.updateFlying(dt);

    this.playAnim(this.forcedAnim ?? (!this.isMoving ? 'idle' : this.isRunning ? 'run' : 'walk'));
    this.mixer?.update(dt);
    this.animateHumanExtras(dt);
    this.applyHands(dt);

    this.cheer = Math.max(0, this.cheer - dt);
    this.updatePets(dt);
    const roomMixers = this.roomGroup?.userData['mixers'] as THREE.AnimationMixer[] | undefined;
    roomMixers?.forEach((m) => m.update(dt));
    this.animateAmbient(dt);
    this.celebrateNpcs();
    this.fx.update(dt);

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private updateMovement(dt: number): void {
    if (this.fun) {
      this.isMoving = false;
      return;
    }
    let mx = 0;
    let mz = 0;
    let run = false;

    const joyMag = Math.hypot(this.joy.x, this.joy.y);
    if (joyMag > 0.15) {
      mx = this.joy.x;
      mz = this.joy.y;
      run = joyMag > 0.92;
    } else {
      if (this.keys['w'] || this.keys['arrowup']) mz -= 1;
      if (this.keys['s'] || this.keys['arrowdown']) mz += 1;
      if (this.keys['a'] || this.keys['arrowleft']) mx -= 1;
      if (this.keys['d'] || this.keys['arrowright']) mx += 1;
      run = !!this.keys['shift'];
    }

    this.inputActive = mx !== 0 || mz !== 0;
    if (!this.routine.started()) {
      this.inputActive = false;
      this.isMoving = false;
      return;
    }
    if (this.sleeping || this.locked || this.act) {
      this.isMoving = false;
      this.isRunning = false;
      return;
    }
    this.isRunning = run;
    this.isMoving = this.inputActive;
    if (!this.isMoving) return;

    const len = Math.hypot(mx, mz);
    mx /= len;
    mz /= len;
    this.heading = Math.atan2(mx, mz);

    const speed = (this.isRunning ? RUN_SPEED : WALK_SPEED) * dt;
    this.root.position.x += mx * speed;
    this.root.position.z += mz * speed;

    let diff = this.heading - this.root.rotation.y;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.root.rotation.y += diff * (1 - Math.exp(-14 * dt));
  }

  private resolveCollisions(p: THREE.Vector3, r: number): void {
    p.x = Math.min(this.boundW / 2 - 0.7, Math.max(-this.boundW / 2 + 0.7, p.x));
    p.z = Math.min(this.boundD / 2 - 0.7, Math.max(-this.boundD / 2 + 0.7, p.z));

    for (const c of this.colliders) {
      const nx = Math.min(c[1], Math.max(c[0], p.x));
      const nz = Math.min(c[3], Math.max(c[2], p.z));
      const dx = p.x - nx;
      const dz = p.z - nz;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;

      if (d > 0.0001) {
        p.x = nx + (dx / d) * r;
        p.z = nz + (dz / d) * r;
      } else {
        const l = p.x - c[0];
        const rt = c[1] - p.x;
        const f = p.z - c[2];
        const b = c[3] - p.z;
        const m = Math.min(l, rt, f, b);
        if (m === l) p.x = c[0] - r;
        else if (m === rt) p.x = c[1] + r;
        else if (m === f) p.z = c[2] - r;
        else p.z = c[3] + r;
      }
    }
  }

  private animateHumanExtras(dt: number): void {
    const m = this.model;
    if (!m) return;

    if (this.isMoving) {
      this.petCycle += dt * (this.isRunning ? 14 : 9);
      const lean = this.isRunning ? 0.14 : 0.06;
      m.rotation.x += (lean - m.rotation.x) * (1 - Math.exp(-10 * dt));
    } else {
      m.rotation.x += (0 - m.rotation.x) * (1 - Math.exp(-10 * dt));
    }
  }

  // ---------------------------------------------------------------- BRAÇOS (IK)

  private findArms(model: THREE.Object3D): void {
    this.arms = {};
    const bones: THREE.Object3D[] = [];
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone) bones.push(o);
    });
    const side = (n: string): 'l' | 'r' | undefined => {
      if (/left/i.test(n)) return 'l';
      if (/right/i.test(n)) return 'r';
      if (/(^|[._\-\s])l($|[._\-\s])/i.test(n)) return 'l';
      if (/(^|[._\-\s])r($|[._\-\s])/i.test(n)) return 'r';
      if (/[a-z]L$/.test(n)) return 'l';
      if (/[a-z]R$/.test(n)) return 'r';
      return undefined;
    };
    const isUpper = (n: string) =>
      /upper[_ .\-]?arm|arm[_ .\-]?upper|^arm[._\- ]?[lr]?$/i.test(n) || (/arm$/i.test(n) && !/fore|lower/i.test(n));
    const isLower = (n: string) => /lower[_ .\-]?arm|fore[_ .\-]?arm|arm[_ .\-]?lower|elbow/i.test(n);
    const isHand = (n: string) => /hand|wrist/i.test(n) && !/thumb|index|middle|ring|pinky|finger|metacarpal|carpal|palm/i.test(n);

    this.root.updateMatrixWorld(true);
    const dist = (a: THREE.Object3D, b: THREE.Object3D) =>
      a.getWorldPosition(new THREE.Vector3()).distanceTo(b.getWorldPosition(new THREE.Vector3()));

    for (const sd of ['l', 'r'] as const) {
      const upper = bones.find((b) => side(b.name) === sd && isUpper(b.name));
      const lower = bones.find((b) => side(b.name) === sd && isLower(b.name));
      const hand = bones.find((b) => side(b.name) === sd && isHand(b.name));
      if (upper && lower && hand) this.arms[sd] = { upper, lower, hand, a: dist(upper, lower), b: dist(lower, hand) };
    }
    if (!this.arms.l || !this.arms.r) {
      console.warn(
        '[braços] não encontrei os ossos dos braços. Me envie esta lista:',
        bones.map((b) => b.name)
      );
    } else {
      console.info('[braços] ok:', this.arms.l.upper.name, this.arms.l.lower.name, this.arms.l.hand.name);
    }
  }

  private applyHands(dt: number): void {
    if (!this.arms.l && !this.arms.r) return;
    const req = this.handReq;
    const H = this.charH;

    if (!req.l && !req.r && this.held && !this.sleeping && this.forcedAnim !== 'sit') {
      const hp = this.held.getWorldPosition(new THREE.Vector3());
      const xAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()));
      req.l = { p: hp.clone().add(xAxis.clone().multiplyScalar(0.07 * H)), w: 1 };
      req.r = { p: hp.clone().sub(xAxis.clone().multiplyScalar(0.07 * H)), w: 1 };
    }

    this.root.updateMatrixWorld(true);
    for (const sd of ['l', 'r'] as const) {
      const st = this.handState[sd];
      const r = req[sd];
      st.w += ((r ? r.w : 0) - st.w) * (1 - Math.exp(-12 * dt));
      if (r) st.p.copy(r.p);
      const arm = this.arms[sd];
      if (arm && st.w > 0.02) this.applyArmIK(arm, st.p, st.w, sd === 'l' ? 1 : -1);
    }
  }

  private applyArmIK(arm: ArmRig, target: THREE.Vector3, w: number, sideSign: number): void {
    const sp = arm.upper.getWorldPosition(new THREE.Vector3());
    const toT = target.clone().sub(sp);
    let d = toT.length();
    d = Math.min(Math.max(d, Math.abs(arm.a - arm.b) + 0.02), (arm.a + arm.b) * 0.995);
    const dir = toT.normalize();

    const cosA = THREE.MathUtils.clamp((arm.a * arm.a + d * d - arm.b * arm.b) / (2 * arm.a * d), -1, 1);
    const angA = Math.acos(cosA);
    const rq = this.root.getWorldQuaternion(new THREE.Quaternion());
    const pole = new THREE.Vector3(sideSign * 0.85, -1.0, 0.1).applyQuaternion(rq);
    const perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (perp.lengthSq() < 1e-6) perp.set(0, -1, 0);
    perp.normalize();
    const elbow = sp.clone().add(dir.clone().multiplyScalar(arm.a * cosA)).add(perp.multiplyScalar(arm.a * Math.sin(angA)));
    const hand = sp.clone().add(dir.clone().multiplyScalar(d));

    this.aimBone(arm.upper, arm.lower, elbow, w);
    this.aimBone(arm.lower, arm.hand, hand, w);
  }

  private aimBone(bone: THREE.Object3D, child: THREE.Object3D, desired: THREE.Vector3, w: number): void {
    bone.updateWorldMatrix(true, false);
    child.updateWorldMatrix(true, false);
    const bp = new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld);
    const cp = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld);
    const cur = cp.sub(bp).normalize();
    const des = desired.clone().sub(bp).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(cur, des);
    const bq = bone.getWorldQuaternion(new THREE.Quaternion());
    const pq = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    const local = pq.invert().multiply(q.multiply(bq));
    bone.quaternion.slerp(local, w);
    bone.updateMatrixWorld(true);
  }

  /** Quando a fase termina, todo mundo na sala pula de alegria */
  private celebrateNpcs(): void {
    if (!this.routine.roomDone()) return;
    const list = this.roomGroup?.userData['npcs'] as THREE.Group[] | undefined;
    const t = performance.now() / 1000;
    list?.forEach((g, i) => {
      if (g.visible) g.position.y = Math.abs(Math.sin(t * 5 + i * 1.3)) * 0.28;
    });
  }

  private animateAmbient(dt: number): void {
    const z = this.props['zzz'];
    if (z && z.visible) z.position.y = 2.6 + Math.sin(this.clock.elapsedTime * 2) * 0.12;
  }

  // ---------------------------------------------------------------- PETS (acompanham o personagem)

  private spawnPet(type: PetType): void {
    const pet: Pet = { type, root: new THREE.Group(), cycle: 0, idle: 0, moving: false, fast: false };
    this.pets.set(type, pet);
    this.scene.add(pet.root);
    const outdoor = !!this.routine.room()?.outdoor;
    this.pets.forEach((pet) => (pet.root.visible = outdoor));
    if (outdoor) this.placePetsNear();

    new FBXLoader()
      .loadAsync(`assets/models/${type}.fbx`)
      .then((fbx) => {
        if (this.pets.get(type) !== pet) return;
        fbx.scale.setScalar(0.004);
        this.prepareMeshes(fbx);
        pet.model = fbx;
        pet.root.add(fbx);
      })
      .catch((err) => console.warn(`Erro ao carregar ${type}:`, err));
  }

  private placePetsNear(): void {
    let i = 0;
    this.pets.forEach((pet) => {
      const side = i % 2 === 0 ? -1 : 1;
      pet.root.position.set(
        this.root.position.x + side * 1.0,
        0,
        this.root.position.z + 1.2 + Math.floor(i / 2) * 0.8
      );
      this.resolveCollisions(pet.root.position, PET_RADIUS);
      i++;
    });
  }

  private updatePets(dt: number): void {
    const p = this.root.position;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    let i = 0;

    this.pets.forEach((pet) => {
      const idx = i++;
      if (pet.fun) {
        this.petGagStep(pet, dt);
        return;
      }
      if (pet.controlled) {
        this.animatePet(pet, dt);
        return;
      }
      const side = idx % 2 === 0 ? -1 : 1;
      const back = 1.4 + Math.floor(idx / 2) * 0.9;
      const tx = p.x - fx * back + fz * side * 0.9;
      const tz = p.z - fz * back - fx * side * 0.9;

      const pos = pet.root.position;
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const d = Math.hypot(dx, dz);
      let yawTarget: number;
      pet.moving = false;
      pet.fast = false;

      if (d > 0.25) {
        const speed = Math.min(RUN_SPEED * 1.15, 2.2 + d * 2.4);
        const step = Math.min(speed * dt, d);
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        pet.moving = true;
        pet.fast = speed > WALK_SPEED * 1.4;
        yawTarget = Math.atan2(dx, dz);
      } else {
        yawTarget = Math.atan2(p.x - pos.x, p.z - pos.z);
      }
      this.resolveCollisions(pos, PET_RADIUS);

      let diff = yawTarget - pet.root.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      pet.root.rotation.y += diff * (1 - Math.exp(-10 * dt));

      this.animatePet(pet, dt);
    });
  }

  private animatePet(pet: Pet, dt: number): void {
    const m = pet.model;
    if (!m) return;
    const base = 0.004;

    if (this.cheer > 0) {
      pet.cycle += dt * 13;
      const hop = Math.abs(Math.sin(pet.cycle));
      m.position.y = hop * 0.45;
      m.rotation.z = Math.sin(pet.cycle) * 0.15;
      m.rotation.x = 0;
      m.scale.set(base, base, base);
    } else if (pet.moving) {
      pet.idle = 0;
      pet.cycle += dt * (pet.fast ? 16 : 11);
      const hop = Math.abs(Math.sin(pet.cycle));
      m.position.y = hop * (pet.fast ? 0.28 : 0.16);
      m.rotation.z = Math.sin(pet.cycle) * 0.12;
      m.rotation.x = pet.fast ? 0.15 : 0.07;
      const squash = 1 - hop * 0.05;
      m.scale.set(base * (2 - squash), base * squash, base * (2 - squash));
    } else {
      pet.cycle = 0;
      pet.idle += dt * 2.2;
      const breath = Math.sin(pet.idle);
      m.position.y = 0;
      m.rotation.z *= 0.85;
      m.rotation.x *= 0.85;
      m.rotation.y = Math.sin(pet.idle * 0.4) * 0.12;
      m.scale.set(base, base * (1 + breath * 0.015), base);
    }
  }

  // ---------------------------------------------------------------- CÂMERA

  private updateCamera(dt: number): void {
    const p = this.root.position;
    const py = this.sleeping || this.fun || this.pose.lie < -1 ? 0 : p.y; // deitado: a câmera olha para a cama, não para a parede
    const zoom = Math.min(1.9, Math.max(1, 1.05 / this.camera.aspect));
    this.camTarget.set(p.x, py + this.camOff[0] * zoom, p.z + this.camOff[1] * zoom);
    if (this.camSnap) {
      this.camera.position.copy(this.camTarget);
      this.camSnap = false;
    } else {
      this.camera.position.lerp(this.camTarget, 1 - Math.exp(-8 * dt));
    }
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      this.camera.position.x += (Math.random() - 0.5) * 0.28;
      this.camera.position.y += (Math.random() - 0.5) * 0.22;
    }
    this.camera.lookAt(p.x, py + 1.0, p.z);
  }

  private onResize(): void {
    const vv = window.visualViewport;
    const w = Math.round(vv?.width ?? window.innerWidth);
    const h = Math.round(vv?.height ?? window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(w, h);
  }

  public destroy(): void {
    cancelAnimationFrame(this.animationFrameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('blur', this.onBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.onCanvasTap);
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.removeEventListener(ev, this.unlockAudio);
    window.removeEventListener('orientationchange', this.onResizeBound);
    window.visualViewport?.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.wakeLock?.release();
    this.audio.water(false);
    this.audio.stopMusic();
    this.renderer?.dispose();
  }
}