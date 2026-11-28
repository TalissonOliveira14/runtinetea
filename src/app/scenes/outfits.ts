import * as THREE from 'three';

/**
 * Roupas de verdade para os personagens 3D.
 *
 * Os modelos Mixamo vêm com a roupa "pintada" na textura, então não dá para trocar só a cor.
 * Aqui cada roupa é montada com peças 3D (mangas, calças, saia, chapéus...) presas aos ossos do
 * personagem, e a troca liga/desliga o conjunto certo, com um toque de mágica por cima.
 */
export type OutfitId = 'dia' | 'pijama' | 'uniforme' | 'visita' | 'festa';
export const OUTFIT_NAMES: Record<OutfitId, string> = {
  dia: 'roupa do dia a dia',
  pijama: 'pijama de estrelinhas',
  uniforme: 'uniforme da escola',
  visita: 'roupa de visita',
  festa: 'roupa de festa',
};
/** o que o jogo fala quando a roupa muda (um toque de humor) */
export const OUTFIT_LINES: Record<OutfitId, string> = {
  dia: 'Tchan! Roupa de brincar, bem confortável!',
  pijama: 'Tchan! Pijama de estrelinhas! Até a lua ficou com inveja!',
  uniforme: 'Tchan! Uniforme da escola! Você está pronto para aprender!',
  visita: 'Tchan! Roupa de visita! A vovó e a titia vão adorar!',
  festa: 'Tchan! Roupa de festa! Hoje é dia de brilhar!',
};

type Bone = THREE.Object3D;
const V3 = THREE.Vector3;

function findBone(model: THREE.Object3D, re: RegExp, not?: RegExp): Bone | undefined {
  let found: Bone | undefined;
  model.traverse((o) => {
    if (!found && (o as THREE.Bone).isBone && re.test(o.name) && !(not && not.test(o.name))) found = o;
  });
  return found;
}

/** estampas simples feitas em canvas (estrelinhas, flores, confete, listras) */
function pattern(kind: 'stars' | 'flowers' | 'confetti' | 'plain', base: string, repeatX = 3, repeatY = 2): THREE.CanvasTexture | null {
  if (kind === 'plain') return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (kind === 'stars') {
    g.fillStyle = '#fde68a';
    g.font = '34px sans-serif';
    g.fillText('★', 32, 34);
    g.fillText('★', 96, 98);
    g.font = '28px sans-serif';
    g.fillStyle = '#ffffff';
    g.fillText('☾', 96, 30);
    g.fillText('☾', 30, 96);
  } else if (kind === 'flowers') {
    const dots: [number, number, string][] = [[32, 32, '#fef08a'], [96, 90, '#ffffff'], [90, 28, '#fde68a'], [28, 96, '#ffffff']];
    for (const [x, y, c] of dots) {
      g.fillStyle = c;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 7, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    const cols = ['#fde047', '#38bdf8', '#f472b6', '#4ade80', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect((i * 37) % 120, (i * 59) % 120, 8, 8);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

class Maker {
  readonly pieces: THREE.Object3D[] = [];
  private mats = new Map<string, THREE.MeshStandardMaterial>();

  constructor(private model: THREE.Object3D, readonly H: number) {}

  mat(color: number, pat: 'stars' | 'flowers' | 'confetti' | 'plain' = 'plain', rx = 3, ry = 2): THREE.MeshStandardMaterial {
    const key = `${color}-${pat}-${rx}-${ry}`;
    let m = this.mats.get(key);
    if (!m) {
      const map = pattern(pat, '#' + color.toString(16).padStart(6, '0'), rx, ry);
      m = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : color, map: map ?? undefined, roughness: 0.85 });
      this.mats.set(key, m);
    }
    return m;
  }

  private add(parent: Bone, mesh: THREE.Mesh): THREE.Mesh {
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    parent.add(mesh);
    this.pieces.push(mesh);
    return mesh;
  }

  /** tubo entre dois pontos do mundo, preso ao osso `bone` (raios em fração da altura) */
  tube(bone: Bone, a: THREE.Vector3, b: THREE.Vector3, rA: number, rB: number, mat: THREE.Material, flatZ = 1, grow = 0): THREE.Mesh {
    bone.updateWorldMatrix(true, false);
    const ws = bone.getWorldScale(new V3()).x || 1;
    const len = a.distanceTo(b) + grow * this.H;
    const geo = new THREE.CylinderGeometry((rB * this.H) / ws, (rA * this.H) / ws, len / ws, 16, 1, false);
    const mesh = new THREE.Mesh(geo, mat);
    const la = bone.worldToLocal(a.clone());
    const lb = bone.worldToLocal(b.clone());
    const dir = lb.clone().sub(la).normalize();
    mesh.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir);
    mesh.position.copy(la.clone().add(lb).multiplyScalar(0.5));
    mesh.scale.z = flatZ;
    return this.add(bone, mesh);
  }

  /** objeto qualquer preso a um osso numa posição do mundo (mantém em pé) */
  put(bone: Bone, obj: THREE.Object3D, worldPos: THREE.Vector3): void {
    bone.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion();
    const s = new V3();
    bone.getWorldQuaternion(q);
    bone.getWorldScale(s);
    obj.position.copy(bone.worldToLocal(worldPos.clone()));
    obj.quaternion.copy(q.invert());
    obj.scale.set(1 / s.x, 1 / s.y, 1 / s.z);
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        (o as THREE.Mesh).frustumCulled = false;
      }
    });
    bone.add(obj);
    this.pieces.push(obj);
  }

  pos(bone: Bone | undefined): THREE.Vector3 {
    if (!bone) return new V3();
    bone.updateWorldMatrix(true, false);
    return bone.getWorldPosition(new V3());
  }
}

interface Rig {
  hips: Bone; spine: Bone; spine2: Bone; neck: Bone; head: Bone;
  lArm: Bone; lFore: Bone; lHand: Bone; rArm: Bone; rFore: Bone; rHand: Bone;
  lUp: Bone; lLeg: Bone; lFoot: Bone; lToe?: Bone; rUp: Bone; rLeg: Bone; rFoot: Bone; rToe?: Bone;
  headTop?: Bone;
}

function getRig(m: THREE.Object3D): Rig | undefined {
  const g = (re: RegExp, not?: RegExp) => findBone(m, re, not);
  const hips = g(/Hips$/i), spine = g(/Spine$/i), spine2 = g(/Spine2$/i), neck = g(/Neck$/i), head = g(/Head$/i, /Top|End/i);
  const lArm = g(/LeftArm$/i), lFore = g(/LeftForeArm$/i), lHand = g(/LeftHand$/i);
  const rArm = g(/RightArm$/i), rFore = g(/RightForeArm$/i), rHand = g(/RightHand$/i);
  const lUp = g(/LeftUpLeg$/i), lLeg = g(/LeftLeg$/i), lFoot = g(/LeftFoot$/i);
  const rUp = g(/RightUpLeg$/i), rLeg = g(/RightLeg$/i), rFoot = g(/RightFoot$/i);
  if (!hips || !spine || !spine2 || !neck || !head || !lArm || !lFore || !lHand || !rArm || !rFore || !rHand || !lUp || !lLeg || !lFoot || !rUp || !rLeg || !rFoot) return undefined;
  return {
    hips, spine, spine2, neck, head, lArm, lFore, lHand, rArm, rFore, rHand, lUp, lLeg, lFoot, rUp, rLeg, rFoot,
    lToe: g(/LeftToeBase$/i), rToe: g(/RightToeBase$/i), headTop: g(/HeadTop_End$/i),
  };
}

interface Style {
  top: number; topPat?: 'stars' | 'flowers' | 'confetti' | 'plain';
  sleeve: 'short' | 'long' | 'none';
  bottom: number; bottomPat?: 'stars' | 'flowers' | 'confetti' | 'plain';
  bottomKind: 'long' | 'shorts' | 'skirt' | 'dress';
  socks?: number;
  shoes: number;
}

/** monta a roupa (tronco, mangas, calça/saia, sapatos) */
function dress(mk: Maker, r: Rig, st: Style, girl: boolean): void {
  const H = mk.H;
  const top = mk.mat(st.top, st.topPat ?? 'plain', 3, 3);
  const bot = mk.mat(st.bottom, st.bottomPat ?? 'plain', 3, 3);
  const hipsP = mk.pos(r.hips);
  const neckP = mk.pos(r.neck);
  const waist = hipsP.clone().add(new V3(0, -0.015 * H, 0));
  const chest = neckP.clone().add(new V3(0, -0.035 * H, 0));

  // tronco
  mk.tube(r.spine, waist, chest, girl ? 0.098 : 0.106, girl ? 0.108 : 0.118, top, 0.66);

  // mangas
  const mid = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
  for (const side of ['l', 'r'] as const) {
    const arm = side === 'l' ? r.lArm : r.rArm;
    const fore = side === 'l' ? r.lFore : r.rFore;
    const hand = side === 'l' ? r.lHand : r.rHand;
    const pa = mk.pos(arm), pf = mk.pos(fore), ph = mk.pos(hand);
    if (st.sleeve !== 'none') {
      mk.tube(arm, mid(pa, pf, -0.1), mid(pa, pf, st.sleeve === 'short' ? 0.78 : 1.02), 0.056, 0.051, top);
    }
    if (st.sleeve === 'long') mk.tube(fore, pf, mid(pf, ph, 0.92), 0.05, 0.043, top);
  }

  // parte de baixo
  const legsDown = st.bottomKind === 'long' || st.bottomKind === 'shorts';
  if (legsDown) {
    for (const side of ['l', 'r'] as const) {
      const up = side === 'l' ? r.lUp : r.rUp;
      const leg = side === 'l' ? r.lLeg : r.rLeg;
      const foot = side === 'l' ? r.lFoot : r.rFoot;
      const pu = mk.pos(up), pl = mk.pos(leg), pf = mk.pos(foot);
      if (st.bottomKind === 'long') {
        mk.tube(up, mid(pu, new V3(pu.x, hipsP.y, pu.z), 0.4), pl, 0.082, 0.066, bot);
        mk.tube(leg, pl, mid(pl, pf, 0.96), 0.066, 0.056, bot);
      } else {
        mk.tube(up, mid(pu, new V3(pu.x, hipsP.y, pu.z), 0.4), mid(pu, pl, 0.7), 0.084, 0.076, bot);
      }
    }
  }
  if (st.bottomKind === 'skirt' || st.bottomKind === 'dress') {
    const top0 = hipsP.clone().add(new V3(0, 0.02 * H, 0));
    const bottomY = mk.pos(r.lLeg).y + 0.05 * H;
    mk.tube(r.hips, top0, new V3(hipsP.x, bottomY, hipsP.z), 0.112, st.bottomKind === 'dress' ? 0.2 : 0.19, bot, 0.9);
  }
  // meias e sapatos
  for (const side of ['l', 'r'] as const) {
    const leg = side === 'l' ? r.lLeg : r.rLeg;
    const foot = side === 'l' ? r.lFoot : r.rFoot;
    const toe = side === 'l' ? r.lToe : r.rToe;
    const pl = mk.pos(leg), pf = mk.pos(foot);
    if (st.socks !== undefined && st.bottomKind !== 'long') mk.tube(leg, mid(pl, pf, 0.15), mid(pl, pf, 0.97), 0.05, 0.043, mk.mat(st.socks));
    const pt = toe ? mk.pos(toe) : pf.clone().add(new V3(0, -0.02 * H, 0.07 * H));
    const shoeMat = mk.mat(st.shoes);
    mk.tube(foot, pf.clone().add(new V3(0, 0.005 * H, -0.01 * H)), pt.clone().add(new V3(0, 0.0, 0.01 * H)), 0.052, 0.042, shoeMat, 0.8, 0.02);
  }
}

/** acessórios de cabeça: toca de dormir, chapéu de festa, laço */
function headItem(mk: Maker, r: Rig, kind: 'touca' | 'chapeu' | 'laco' | 'gravata' | 'lacoPescoco'): void {
  const H = mk.H;
  const top = r.headTop ? mk.pos(r.headTop) : mk.pos(r.head).add(new V3(0, 0.1 * H, 0));
  if (kind === 'touca') {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.075 * H, 0.17 * H, 18), mk.mat(0x1e3a8a, 'stars', 2, 2));
    cone.position.y = 0.075 * H;
    cone.rotation.z = -0.35;
    cone.rotation.x = 0.0;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.024 * H, 12, 10), mk.mat(0xffffff));
    pom.position.set(0.058 * H, 0.15 * H, 0);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.073 * H, 0.012 * H, 8, 20), mk.mat(0xffffff));
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.005 * H;
    g.add(cone, pom, band);
    mk.put(r.head, g, top.clone().add(new V3(0, -0.035 * H, 0)));
  } else if (kind === 'chapeu') {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06 * H, 0.15 * H, 18), mk.mat(0xef4444, 'confetti', 3, 2));
    cone.position.y = 0.07 * H;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.02 * H, 10, 8), mk.mat(0xfde047));
    pom.position.y = 0.155 * H;
    g.add(cone, pom);
    g.rotation.z = 0.22;
    mk.put(r.head, g, top.clone().add(new V3(0.03 * H, -0.03 * H, 0)));
  } else if (kind === 'laco') {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.03 * H, 12, 10), mk.mat(0xf472b6));
      wing.scale.set(1.3, 0.8, 0.6);
      wing.position.x = sx * 0.032 * H;
      g.add(wing);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.014 * H, 10, 8), mk.mat(0xdb2777));
    g.add(knot);
    mk.put(r.head, g, top.clone().add(new V3(0.045 * H, -0.015 * H, 0.03 * H)));
  } else if (kind === 'gravata') {
    const g = new THREE.Group();
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.02 * H, 0.02 * H, 0.014 * H), mk.mat(0xdc2626));
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.026 * H, 0.1 * H, 0.012 * H), mk.mat(0xdc2626));
    tie.position.y = -0.06 * H;
    g.add(knot, tie);
    mk.put(r.spine2, g, mk.pos(r.neck).add(new V3(0, -0.04 * H, 0.075 * H)));
  } else {
    // laço de pescoço (gravatinha borboleta)
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.02 * H, 0.04 * H, 4), mk.mat(0x7c3aed));
      w.rotation.z = sx * (Math.PI / 2);
      w.position.x = sx * 0.022 * H;
      g.add(w);
    }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.012 * H, 8, 6), mk.mat(0x5b21b6)));
    mk.put(r.spine2, g, mk.pos(r.neck).add(new V3(0, -0.04 * H, 0.078 * H)));
  }
}

export type OutfitSet = Record<Exclude<OutfitId, 'dia'>, THREE.Object3D[]>;

/** monta todas as roupas do personagem; cada conjunto fica escondido até ser vestido */
export function buildOutfits(model: THREE.Object3D, H: number, girl: boolean): OutfitSet | undefined {
  model.updateMatrixWorld(true);
  const r = getRig(model);
  if (!r) return undefined;
  const sets = {} as OutfitSet;
  const make = (id: Exclude<OutfitId, 'dia'>, fn: (mk: Maker) => void) => {
    const mk = new Maker(model, H);
    fn(mk);
    sets[id] = mk.pieces;
  };

  make('pijama', (mk) => {
    dress(mk, r, { top: 0x7dd3fc, topPat: 'stars', sleeve: 'long', bottom: 0x7dd3fc, bottomPat: 'stars', bottomKind: 'long', shoes: 0xf9a8d4 }, girl);
    headItem(mk, r, 'touca');
  });
  make('uniforme', (mk) => {
    dress(mk, r, { top: 0xffffff, sleeve: 'short', bottom: 0x1e3a8a, bottomKind: girl ? 'skirt' : 'shorts', socks: 0xffffff, shoes: 0x111827 }, girl);
    headItem(mk, r, 'gravata');
  });
  make('visita', (mk) => {
    if (girl) dress(mk, r, { top: 0xf9a8d4, topPat: 'flowers', sleeve: 'short', bottom: 0xf9a8d4, bottomPat: 'flowers', bottomKind: 'dress', socks: 0xffffff, shoes: 0xffffff }, true);
    else dress(mk, r, { top: 0x38bdf8, sleeve: 'long', bottom: 0xd6b98c, bottomKind: 'long', shoes: 0x78350f }, false);
    headItem(mk, r, girl ? 'laco' : 'lacoPescoco');
  });
  make('festa', (mk) => {
    dress(mk, r, { top: 0xa855f7, topPat: 'confetti', sleeve: girl ? 'short' : 'long', bottom: girl ? 0xfacc15 : 0x1e1b4b, bottomKind: girl ? 'dress' : 'long', socks: 0xffffff, shoes: 0xfacc15 }, girl);
    headItem(mk, r, 'chapeu');
    if (!girl) headItem(mk, r, 'lacoPescoco');
  });
  Object.values(sets).forEach((arr) => arr.forEach((o) => (o.visible = false)));
  return sets;
}

/** Fantasia dos adultos (vovó de senhora, professora, titia): cabelo, óculos, avental, xale... */
export function dressNpc(model: THREE.Object3D, role: 'vovo' | 'professora' | 'titia', H: number): void {
  model.updateMatrixWorld(true);
  const r = getRig(model);
  if (!r) return;
  const mk = new Maker(model, H);
  const head = mk.pos(r.head);
  const topP = r.headTop ? mk.pos(r.headTop) : head.clone().add(new V3(0, 0.1 * H, 0));

  const glasses = (color: number, round: boolean) => {
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      const rim = new THREE.Mesh(round ? new THREE.TorusGeometry(0.026 * H, 0.0045 * H, 8, 18) : new THREE.BoxGeometry(0.05 * H, 0.032 * H, 0.006 * H), mk.mat(color));
      rim.position.x = sx * 0.033 * H;
      g.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02 * H, 0.004 * H, 0.004 * H), mk.mat(color));
    g.add(bridge);
    mk.put(r.head, g, head.clone().add(new V3(0, 0.032 * H, 0.074 * H)));
  };
  const bun = (color: number, y = 0.045) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 * H, 14, 12), mk.mat(color));
    mk.put(r.head, b, topP.clone().add(new V3(0, y * H, -0.045 * H)));
  };

  if (role === 'vovo') {
    // senhora: cabelo branquinho preso num coque, óculos redondos, vestido florido, avental e xale
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.092 * H, 18, 14), mk.mat(0xe5e7eb));
    hair.scale.set(1, 0.92, 1.06);
    mk.put(r.head, hair, topP.clone().add(new V3(0, -0.07 * H, -0.008 * H)));
    bun(0xf3f4f6, 0.02);
    glasses(0x92400e, true);
    dress(mk, r, { top: 0xc4b5fd, topPat: 'flowers', sleeve: 'long', bottom: 0x7c3aed, bottomPat: 'flowers', bottomKind: 'dress', socks: 0xe5e7eb, shoes: 0x78350f }, true);
    // avental
    const hipsP = mk.pos(r.hips);
    const ap = new THREE.Mesh(new THREE.BoxGeometry(0.17 * H, 0.27 * H, 0.012 * H), mk.mat(0xfef3c7));
    mk.put(r.hips, ap, hipsP.clone().add(new V3(0, -0.04 * H, 0.1 * H)));
    // xale nos ombros
    const neckP = mk.pos(r.neck);
    const shawl = new THREE.Mesh(new THREE.TorusGeometry(0.12 * H, 0.022 * H, 8, 22), mk.mat(0xf9a8d4));
    shawl.rotation.x = Math.PI / 2;
    shawl.scale.set(1, 0.8, 1);
    mk.put(r.spine2, shawl, neckP.clone().add(new V3(0, -0.05 * H, 0)));
    // bengala na mão direita
    const cane = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * H, 0.008 * H, 0.5 * H, 8), mk.mat(0x78350f));
    stick.position.y = -0.2 * H;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03 * H, 0.008 * H, 8, 14, Math.PI), mk.mat(0x78350f));
    hook.position.y = 0.06 * H;
    cane.add(stick, hook);
    mk.put(r.rHand, cane, mk.pos(r.rHand).add(new V3(0.0, 0.0, 0.02 * H)));
  } else if (role === 'professora') {
    bun(0x5c2d16);
    glasses(0x111827, false);
    dress(mk, r, { top: 0x9333ea, sleeve: 'long', bottom: 0x1e3a8a, bottomKind: 'skirt', socks: 0xffffff, shoes: 0x111827 }, true);
    // colar de pérolas + giz no bolso (bolinha branca)
    const neckP = mk.pos(r.neck);
    const pearls = new THREE.Mesh(new THREE.TorusGeometry(0.06 * H, 0.008 * H, 8, 20), mk.mat(0xffffff));
    pearls.rotation.x = Math.PI / 2;
    mk.put(r.spine2, pearls, neckP.clone().add(new V3(0, -0.03 * H, 0.01 * H)));
  } else {
    // titia: vestido de verão, óculos escuros na cabeça, brincos grandes
    dress(mk, r, { top: 0xfb7185, topPat: 'flowers', sleeve: 'none', bottom: 0xfb7185, bottomPat: 'flowers', bottomKind: 'dress', shoes: 0xf59e0b }, true);
    const sg = new THREE.Group();
    for (const sx of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.05 * H, 0.03 * H, 0.008 * H), mk.mat(0x111827));
      l.position.x = sx * 0.033 * H;
      sg.add(l);
    }
    mk.put(r.head, sg, topP.clone().add(new V3(0, -0.02 * H, 0.05 * H)));
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(0.014 * H, 0.004 * H, 8, 14), mk.mat(0xfacc15));
      mk.put(r.head, e, head.clone().add(new V3(sx * 0.07 * H, -0.01 * H, 0)));
    }
  }
}
