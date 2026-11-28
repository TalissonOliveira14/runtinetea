import * as THREE from 'three';
import type { Builder, Collider, RoomDef, RoomTick, RoomTickFn } from './rooms';
import { emojiSprite, labelSprite } from './fx';
import { family, famWord } from '../core/family';
import type { Sfx } from '../core/audio.service';
import { dayName, dayIndex, planIcons, weekState } from '../core/week';
import { makePack } from './action-kit';

/**
 * Fases extras: lanche, lição, jantar, padaria, cabeleireiro, festa, biblioteca,
 * e as viagens (com obstáculos) até a casa da titia e a casa da vovó.
 */

export const EXTRA_WORLDS = [
  { id: 5, name: 'Amigos e sentimentos', icon: '💬' },
  { id: 6, name: 'Casa da Titia', icon: '💛' },
  { id: 7, name: 'Casa da Vovó', icon: '🌻' },
];

/** Personagem da família com plaquinha de nome em cima (usa o nome escolhido pelos pais) */
function npcTag(b: Builder, kind: 'titia' | 'vovo' | 'primo', prop: string, model: 'menina' | 'menino', x: number, z: number, rot: number, colors: { top?: number; pants?: number; hair?: number }): THREE.Group {
  const m = kind === 'primo' ? (family.primoMenino ? 'menino' : 'menina') : model;
  const g = b.npc(prop, m, x, z, rot, colors, kind === 'primo' ? undefined : kind);
  const w = famWord(kind);
  const tag = labelSprite(w.charAt(0).toUpperCase() + w.slice(1), kind === 'primo' ? '#bae6fd' : kind === 'vovo' ? '#e9d5ff' : '#fde68a');
  tag.position.set(0, 2.32, 0);
  g.add(tag);
  return g;
}

const STAR_SOUNDS: Sfx[] = ['squeak', 'clown', 'sneeze', 'boing', 'quack', 'toot', 'giggle'];

/** estrelinhas para pegar no caminho; devolve a função que roda a cada quadro */
function starTrail(b: Builder, pts: [number, number][]): (k: RoomTick) => void {
  const list = pts.map(([x, z]) => {
    const sp = emojiSprite('⭐', 0.85);
    sp.position.set(x, 0.95, z);
    b.group.add(sp);
    return { sp, x, z, got: false };
  });
  let n = 0;
  return (k) => {
    list.forEach((o, i) => {
      if (o.got) return;
      o.sp.position.y = 0.95 + 0.12 * Math.sin(k.time * 3 + i);
      if (Math.hypot(k.player.x - o.x, k.player.z - o.z) < 0.85) {
        o.got = true;
        o.sp.visible = false;
        n++;
        k.sfx(STAR_SOUNDS[(n - 1) % STAR_SOUNDS.length]); // cada estrela faz um som diferente e bobo
        k.sparkle(o.x, 1, o.z);
        k.popup(`${n}⭐`, o.x, 1.9, o.z, 1.0);
        if (n === list.length) {
          k.confetti(o.x, o.z);
          k.sfx('fanfare');
          k.say('Uau! Você pegou todas as estrelas!');
        }
      }
    });
  };
}

/** bichinho que faz barulho engraçado quando a criança chega perto */
function critter(x: number, z: number, r: number, sfx: 'bark' | 'quack' | 'cluck' | 'honk', emoji: string): (k: RoomTick) => void {
  let cool = 0;
  return (k) => {
    cool -= k.dt;
    if (cool <= 0 && Math.hypot(k.player.x - x, k.player.z - z) < r) {
      cool = 5;
      k.sfx(sfx);
      k.popup(emoji, x, 1.6, z, 1.0);
    }
  };
}

/** objeto 3D de comida/objeto pequeno dentro de um pivô nomeado */
function item(b: Builder, prop: string, glb: string, x: number, y: number, z: number, w: number, h: number, d: number, folder: 'food' | 'props' | 'furniture' | 'vehicles' = 'food'): THREE.Group {
  const g = b.pivot(prop, x, y, z);
  b.glb(glb, 0, 0, 0, { folder, targetW: w, targetH: h, targetD: d, parent: g });
  return g;
}

/** mesa com duas cadeiras (igual à da cozinha) */
function tableSet(b: Builder, x: number, z: number): void {
  b.glb('table', x, 0, z, { targetW: 2.8, targetH: 1.0, targetD: 1.8, collide: true });
  b.glb('chairCushion', x - 1.95, 0, z, { rotY: Math.PI / 2, targetW: 0.75, targetH: 1.15, targetD: 0.75, collide: true });
  b.glb('chairCushion', x + 1.95, 0, z, { rotY: -Math.PI / 2, targetW: 0.75, targetH: 1.15, targetD: 0.75, collide: true });
}

function sinkAt(b: Builder, x: number): void {
  b.glb('kitchenSink', x, 0, -4.1, { targetW: 1.6, targetH: 1.4, targetD: 1.4, collide: true });
}

function balloon(b: Builder, name: string, color: number, x: number, z: number): void {
  const g = b.pivot(name, x, 0, z);
  b.cyl(0.015, 1.6, 0xe5e7eb, 0, 0, 0, false, g);
  b.sph(0.38, color, 0, 2.0, 0, g);
}

/** casa (fachada) com porta que abre: usado nos caminhos */
function houseDoor(b: Builder, x: number, doorName: string, building: string): void {
  b.glb(building, x, 0, -6.3, { folder: 'props', targetW: 7.4, targetH: 5.2, targetD: 3.4, collide: true });
  b.box(1.26, 2.3, 0.14, 0x78350f, x, 0, -4.56);
  b.box(1.08, 2.18, 0.06, 0x1e1b4b, x, 0, -4.53);
  const door = b.pivot(doorName, x - 0.54, 0, -4.48);
  b.box(1.08, 2.18, 0.08, 0x9a3412, 0.54, 0, 0, false, door);
  b.box(0.1, 0.1, 0.1, 0xfacc15, 0.94, 1.1, 0.08, false, door);
}

export const EXTRA_ROOMS: RoomDef[] = [
  // ============================================================ LANCHE DA TARDE
  {
    id: 'lanche', world: 3, name: 'Lanche da tarde', icon: '🍰',
    intro: 'Que fome! Hora do lanche da tarde.',
    story: [{ icon: '🧼', text: 'Antes de comer, eu lavo as mãos.' }, { icon: '🥛', text: 'Eu pego o suco na geladeira.' }, { icon: '🍰', text: 'Eu como sentado, com calma.' }, { icon: '🙏', text: 'No final eu falo obrigado e levo o copo para a pia.' }],
    sky: 0xfde68a, floor: 0xfef3c7, tile: 0xfde68a, wall: 0xfecaca,
    steps: [
      { label: 'Lavar as mãos', icon: '🧼', say: '{nome}, lave as mãos com água e sabonete.', x: -3.5, z: -2.7, look: [-3.5, -4.3], action: 'lanche1' },
      { label: 'Pegar o suco', icon: '🥛', say: 'Agora, pegue o suco na geladeira.', x: -5.8, z: -2.7, look: [-5.8, -4.2], action: 'lanche2' },
      { label: 'Comer o bolo', icon: '🍰', say: 'Vá até a mesa e coma o bolo com calma.', x: 1.5, z: 1.1, look: [1.5, -0.5], action: 'lanche3' },
      { label: 'Levar o copo à pia', icon: '🙏', say: 'Diga obrigado e leve o copo até a pia.', x: -3.5, z: -2.7, look: [-3.5, -4.3], action: 'lanche4' },
    ],
    furnish: (b) => {
      b.glb('kitchenFridgeLarge', -5.8, 0, -4.15, { targetW: 1.6, targetH: 3.2, targetD: 1.35, collide: true });
      sinkAt(b, -3.5);
      b.glb('kitchenCabinet', -1.9, 0, -4.1, { targetW: 1.4, targetH: 1.05, targetD: 1.4, collide: true });
      b.glb('kitchenCabinetUpperDouble', -2.8, 2.5, -4.5, { targetW: 2.4, targetH: 1.0, targetD: 0.75 });
      item(b, 'juice', 'cup', -5.8, 1.25, -3.45, 0.26, 0.3, 0.26);
      tableSet(b, 1.5, -0.5);
      item(b, 'cake', 'cake', 1.5, 1.0, -0.5, 0.7, 0.45, 0.7);
      b.glb('rugRectangle', 1.5, 0, 2.6, { targetW: 2.4, targetH: 0.04, targetD: 1.4 });
    },
  },

  // ============================================================ LIÇÃO DE CASA
  {
    id: 'licao', world: 3, name: 'Lição de casa', icon: '✏️',
    intro: 'Hora de fazer a lição de casa.',
    story: [{ icon: '📓', text: 'Eu pego o meu caderno.' }, { icon: '✏️', text: 'Eu sento e faço a lição com calma.' }, { icon: '🙋', text: 'Se eu tiver dúvida, eu peço ajuda.' }, { icon: '🎒', text: 'No final eu guardo tudo na mochila.' }],
    sky: 0xbfdbfe, floor: 0xd9a066, wall: 0xddd6fe,
    steps: [
      { label: 'Pegar o caderno', icon: '📓', say: '{nome}, pegue o caderno na estante.', x: -4.6, z: -2.6, look: [-4.6, -4.2], action: 'licao1' },
      { label: 'Fazer a lição', icon: '✏️', say: 'Sente na carteira e faça a lição, com calma.', x: 0, z: 2.0, look: [0, 0.8], action: 'licao2' },
      { label: 'Pedir ajuda', icon: '🙋', say: 'Ficou com dúvida? Vá até a mamãe e peça ajuda.', x: 4.5, z: -1.6, look: [4.5, -3.4], action: 'licao3' },
      { label: 'Guardar na mochila', icon: '🎒', say: 'Guarde o caderno na mochila.', x: 5.0, z: 2.0, look: [5, 2.8], action: 'licao4' },
    ],
    furnish: (b) => {
      b.glb('bookcaseOpen', -4.6, 0, -4.3, { targetW: 2.0, targetH: 3.0, targetD: 1.0, collide: true });
      b.glb('books', -4.9, 2.15, -4.2, { targetW: 0.8, targetH: 0.45, targetD: 0.45 });
      const nb = b.pivot('notebook', -4.6, 1.35, -3.7);
      b.box(0.5, 0.05, 0.38, 0x3b82f6, 0, 0, 0, false, nb);
      b.box(0.46, 0.02, 0.34, 0xffffff, 0, 0.05, 0, false, nb);
      b.glb('desk', 0, 0, 0.8, { targetW: 1.6, targetH: 0.83, targetD: 0.9, collide: true });
      b.glb('chairDesk', 0, 0, 1.65, { rotY: Math.PI, targetW: 0.65, targetH: 0.9, targetD: 0.65, collide: true });
      b.glb('lampRoundTable', 0.7, 0.83, 0.7, { targetW: 0.35, targetH: 0.55, targetD: 0.35 });
      b.npc('mom', 'menina', 4.5, -3.4, 0, { top: 0xf472b6, pants: 0x6d28d9, hair: 0x5c2d16 });
      const pack = b.pivot('pack', 5, 0, 2.8);
      pack.add(makePack());
      b.glb('rugRound', 0, 0, 1.2, { targetW: 3.4, targetH: 0.04, targetD: 3.4 });
      b.box(2, 1.5, 0.05, 0x7dd3fc, 2.5, 1.8, -4.98);
    },
  },

  // ============================================================ JANTAR
  {
    id: 'jantar', world: 3, name: 'Jantar em família', icon: '🍽️',
    intro: 'Está na hora do jantar em família.',
    story: [{ icon: '🍽️', text: 'Eu ajudo a pôr a mesa.' }, { icon: '👨‍👩‍👧', text: 'A família senta junto para jantar.' }, { icon: '😋', text: 'Eu como com calma e converso.' }, { icon: '🙏', text: 'No final eu agradeço e levo o prato.' }],
    sky: 0xfdba74, floor: 0xd4a373, wall: 0xfecaca,
    steps: [
      { label: 'Pôr a mesa', icon: '🍽️', say: '{nome}, leve os pratos para a mesa.', x: 3.5, z: -2.7, look: [3.5, -4.2], action: 'jantar1' },
      { label: 'Chamar a família', icon: '📣', say: 'Vá até a mesa e chame a família para jantar.', x: 1.5, z: 1.2, look: [1.5, -0.5], action: 'jantar2' },
      { label: 'Jantar juntos', icon: '😋', say: 'Sente na cadeira e jante com a sua família.', x: -0.45, z: 0.6, look: [1.5, -0.5], action: 'jantar3' },
      { label: 'Agradecer e levar o prato', icon: '🙏', say: 'Agradeça e leve os pratos para a pia.', x: 3.5, z: -2.7, look: [3.5, -4.2], action: 'jantar4' },
    ],
    furnish: (b) => {
      b.glb('kitchenCabinet', 3.5, 0, -4.1, { targetW: 1.6, targetH: 1.05, targetD: 1.4, collide: true });
      b.glb('kitchenStove', 5.3, 0, -4.1, { targetW: 1.4, targetH: 1.35, targetD: 1.4, collide: true });
      b.glb('kitchenFridgeLarge', -5.5, 0, -4.15, { targetW: 1.6, targetH: 3.2, targetD: 1.35, collide: true });
      tableSet(b, 1.5, -0.5);
      const plates = b.pivot('plates', 3.5, 1.05, -4.1);
      for (const px of [-0.25, 0, 0.25]) b.glb('plate-dinner', px, 0, 0, { folder: 'food', targetW: 0.5, targetH: 0.06, targetD: 0.5, parent: plates });
      item(b, 'meal', 'pizza', 0.55, 1.05, -0.5, 0.5, 0.1, 0.5);
      const mom = b.npc('mom', 'menina', 0.4, -2.2, 0, { top: 0xf472b6, pants: 0x6d28d9, hair: 0x5c2d16 });
      const dad = b.npc('dad', 'menino', 2.6, -2.2, 0, { top: 0x2563eb, pants: 0x1e293b, hair: 0x1f1f1f });
      mom.visible = false;
      dad.visible = false;
      b.glb('rugRectangle', 1.5, 0, 2.6, { targetW: 2.4, targetH: 0.04, targetD: 1.4 });
    },
  },

  // ============================================================ PADARIA
  {
    id: 'padaria', world: 4, name: 'Padaria', icon: '🥖',
    intro: 'Vamos comprar pão na padaria!',
    story: [{ icon: '🎟️', text: 'Na padaria eu pego uma senha.' }, { icon: '⏳', text: 'Eu espero a minha vez, com calma.' }, { icon: '🥖', text: 'Eu escolho o pão.' }, { icon: '🪙', text: 'Eu pago e falo obrigado.' }],
    sky: 0xfef3c7, floor: 0xf1f5f9, tile: 0xfde68a, wall: 0xfed7aa,
    steps: [
      { label: 'Pegar a senha', icon: '🎟️', say: '{nome}, pegue uma senha na maquininha.', x: -3.5, z: -2.7, look: [-3.5, -4.3], action: 'padaria1' },
      { label: 'Esperar a vez', icon: '⏳', say: 'Agora, espere a sua vez nesta marquinha.', x: -1.5, z: 1.2, look: [1.5, -3.2], action: 'padaria2' },
      { label: 'Escolher o pão', icon: '🥖', say: 'É a sua vez! Escolha o pão no balcão.', x: 2.2, z: -1.7, look: [2.2, -3.2], action: 'padaria3' },
      { label: 'Pagar e agradecer', icon: '🪙', say: 'Pague e diga obrigado.', x: 0.2, z: -1.7, look: [0.2, -3.2], action: 'padaria4' },
    ],
    furnish: (b) => {
      b.glb('kitchenBar', 2.0, 0, -3.2, { targetW: 4.0, targetH: 1.0, targetD: 1.0, collide: true });
      item(b, 'bread', 'loaf', 3.2, 1.0, -3.2, 0.62, 0.32, 0.34);
      for (let i = 0; i < 4; i++) b.glb(['croissant', 'muffin', 'cupcake', 'donut'][i], 0.6 + i * 0.9, 1.0, -3.2, { folder: 'food', targetW: 0.36, targetH: 0.3, targetD: 0.36 });
      b.npc('baker', 'menino', 2.0, -4.3, 0, { top: 0xf8fafc, pants: 0x1e293b, hair: 0x5c2d16 });
      b.cyl(0.3, 1.3, 0xdc2626, -3.5, 0, -4.3, true);
      b.box(0.5, 0.25, 0.3, 0xfef08a, -3.5, 1.3, -4.25);
      const tk = b.pivot('ticket', -3.5, 1.15, -3.9);
      b.box(0.14, 0.02, 0.2, 0xffffff, 0, 0, 0, false, tk);
      const coins = b.pivot('coins', 0.2, 1.2, -1.3);
      b.cyl(0.06, 0.02, 0xfacc15, 0, 0, 0, false, coins);
      b.cyl(0.06, 0.02, 0xfacc15, 0.12, 0, 0.05, false, coins);
      coins.visible = false;
      b.cyl(0.5, 0.03, 0xfacc15, -1.5, 0, 1.2); // marquinha da fila
      b.glb('rugRound', -1.0, 0, 1.6, { targetW: 3.0, targetH: 0.04, targetD: 3.0 });
      for (const x of [-6, 5.8]) b.glb('bookcaseOpen', x, 0, -2.0, { rotY: x < 0 ? Math.PI / 2 : -Math.PI / 2, targetW: 2.0, targetH: 2.4, targetD: 0.9, collide: true });
    },
  },

  // ============================================================ CABELEIREIRO
  {
    id: 'cabeleireiro', world: 4, name: 'Corte de cabelo', icon: '💇',
    intro: 'Hoje vamos cortar o cabelo!',
    story: [{ icon: '🫧', text: 'Primeiro, lavam o meu cabelo.' }, { icon: '✂️', text: 'Eu fico paradinho na cadeira. A tesoura faz barulhinho, mas não dói.' }, { icon: '🪞', text: 'No final eu olho no espelho.' }, { icon: '🍭', text: 'Eu ganho um pirulito e falo obrigado.' }],
    sky: 0xfbcfe8, floor: 0xf1f5f9, tile: 0xe9d5ff, wall: 0xfbcfe8,
    steps: [
      { label: 'Lavar o cabelo', icon: '🫧', say: '{nome}, vá até a pia para lavar o cabelo.', x: -4.5, z: -2.7, look: [-4.5, -4.3], action: 'cabelo1' },
      { label: 'Sentar na cadeira', icon: '💺', say: 'Sente na cadeira e fique paradinho.', x: 1.5, z: -1.3, look: [1.5, -2.5], action: 'cabelo2' },
      { label: 'Olhar no espelho', icon: '🪞', say: 'Pronto! Olhe como você ficou no espelho.', x: -1.4, z: -2.0, look: [0, -4.9], action: 'cabelo3' },
      { label: 'Ganhar um pirulito', icon: '🍭', say: 'Pegue o seu pirulito e agradeça.', x: 3.0, z: -0.4, look: [3.0, -2.0], action: 'cabelo4' },
    ],
    furnish: (b) => {
      b.glb('bathroomMirror', 0, 1.7, -4.94, { targetW: 3.2, targetH: 1.4, targetD: 0.12 });
      b.glb('bathroomCabinetDrawer', 0.3, 0, -4.4, { targetW: 3.0, targetH: 1.0, targetD: 0.9, collide: true });
      b.glb('bathroomSink', -4.5, 0, -4.25, { targetW: 1.2, targetH: 1.35, targetD: 0.95, collide: true });
      b.glb('chairModernCushion', 1.5, 0, -2.4, { rotY: Math.PI, targetW: 0.9, targetH: 1.2, targetD: 0.9, collide: true });
      const cape = b.pivot('cape', 1.5, 0, -2.5);
      b.cyl(0.38, 0.8, 0x38bdf8, 0, 0.35, 0, false, cape);
      cape.visible = false;
      b.npc('hair', 'menina', 3.0, -2.3, -Math.PI / 2, { top: 0xa855f7, pants: 0x1e293b, hair: 0xb45309 });
      item(b, 'lolly', 'lollypop', 3.0, 1.3, -2.0, 0.3, 0.5, 0.1);
      b.glb('rugRectangle', -1.4, 0, -1.5, { targetW: 2.2, targetH: 0.04, targetD: 1.3 });
      b.glb('plantSmall1', 6, 0, -4.3, { targetW: 0.7, targetH: 1.0, targetD: 0.7, collide: true });
    },
  },

  // ============================================================ FESTA
  {
    id: 'festa', world: 4, name: 'Festa de aniversário', icon: '🎂',
    intro: 'Hoje é festa de aniversário! Que divertido!',
    story: [{ icon: '🎁', text: 'Eu levo um presente e falo parabéns.' }, { icon: '🎶', text: 'Todo mundo canta parabéns.' }, { icon: '⏳', text: 'Eu espero a minha vez de pegar o bolo.' }, { icon: '🎂', text: 'Depois eu como o bolo com calma.' }],
    sky: 0xfbcfe8, floor: 0xfde68a, tile: 0xfbcfe8, wall: 0xc4b5fd,
    steps: [
      { label: 'Dar o presente', icon: '🎁', say: '{nome}, pegue o presente e coloque na mesa.', x: -4.5, z: 2.4, look: [-4.5, 3.2], action: 'festa1' },
      { label: 'Cantar parabéns', icon: '🎶', say: 'Vá até o bolo e cante parabéns!', x: 1.5, z: 1.2, look: [1.5, -0.5], action: 'festa2' },
      { label: 'Esperar a vez', icon: '⏳', say: 'Agora, espere a sua vez com calma.', x: 4.5, z: 1.5, look: [1.5, -0.5], action: 'festa3' },
      { label: 'Comer o bolo', icon: '🎂', say: 'É a sua vez! Coma o bolo.', x: 1.5, z: 1.2, look: [1.5, -0.5], action: 'festa4' },
    ],
    furnish: (b) => {
      b.glb('table', 1.5, 0, -0.5, { targetW: 2.8, targetH: 1.0, targetD: 1.8, collide: true });
      item(b, 'cake', 'cake-birthday', 1.5, 1.0, -0.5, 0.8, 0.6, 0.8);
      item(b, 'gift', 'box', -4.5, 0, 3.2, 0.6, 0.6, 0.6, 'props');
      balloon(b, 'bl1', 0xef4444, -5.5, -3.5);
      balloon(b, 'bl2', 0x3b82f6, -4.2, -4.0);
      balloon(b, 'bl3', 0xfacc15, 5.5, -3.8);
      balloon(b, 'bl4', 0x22c55e, 4.2, -4.2);
      const banner = emojiSprite('🎉', 1.6);
      banner.position.set(0, 3.2, -4.8);
      b.group.add(banner);
      b.npc('amigo', 'menino', 0.3, -2.4, 0, { top: 0xf97316, pants: 0x1e3a8a, hair: 0x3b2314 });
      b.npc('amiga', 'menina', 2.8, -2.4, 0, { top: 0x14b8a6, pants: 0x7c3aed, hair: 0x1f1f1f });
      b.glb('rugRound', 1.5, 0, 1.5, { targetW: 4.2, targetH: 0.04, targetD: 4.2 });
    },
  },

  // ============================================================ BIBLIOTECA
  {
    id: 'biblioteca', world: 4, name: 'Biblioteca', icon: '📚',
    intro: 'Vamos à biblioteca. Lá a gente fala baixinho.',
    story: [{ icon: '🤫', text: 'Na biblioteca eu falo baixinho.' }, { icon: '📕', text: 'Eu escolho um livro.' }, { icon: '📖', text: 'Eu leio sentado, com calma.' }, { icon: '📚', text: 'No final eu devolvo o livro no lugar.' }],
    sky: 0xddd6fe, floor: 0xd9a066, wall: 0xe9d5ff,
    steps: [
      { label: 'Falar baixinho', icon: '🤫', say: '{nome}, entre na biblioteca. Lembre: shhh, fale baixinho.', x: -3.0, z: 0.8, look: [-3.0, -3.0], action: 'biblio1' },
      { label: 'Escolher um livro', icon: '📕', say: 'Escolha um livro na estante.', x: -4.6, z: -2.6, look: [-4.6, -4.2], action: 'biblio2' },
      { label: 'Ler sentado', icon: '📖', say: 'Sente na cadeira e leia o livro.', x: 0, z: 2.6, look: [0, 0.6], action: 'biblio3' },
      { label: 'Devolver o livro', icon: '📚', say: 'Devolva o livro no lugar. Obrigado!', x: -4.6, z: -2.6, look: [-4.6, -4.2], action: 'biblio4' },
    ],
    furnish: (b) => {
      for (const x of [-4.6, -1.9]) {
        b.glb('bookcaseOpen', x, 0, -4.3, { targetW: 2.2, targetH: 3.2, targetD: 1.0, collide: true });
        b.glb('books', x - 0.3, 2.3, -4.2, { targetW: 0.9, targetH: 0.45, targetD: 0.45 });
      }
      b.glb('bookcaseOpen', 4.4, 0, -4.3, { targetW: 2.2, targetH: 3.2, targetD: 1.0, collide: true });
      item(b, 'libbook', 'books', -4.6, 1.5, -3.7, 0.5, 0.3, 0.4, 'furniture');
      b.glb('table', 0, 0, 0.6, { targetW: 2.4, targetH: 0.95, targetD: 1.4, collide: true });
      b.glb('chairCushion', 0, 0, 1.7, { rotY: Math.PI, targetW: 0.75, targetH: 1.15, targetD: 0.75, collide: true });
      const sign = emojiSprite('🤫', 1.2);
      sign.position.set(2.2, 2.6, -4.85);
      b.group.add(sign);
      b.glb('rugRound', 0, 0, 1.0, { targetW: 4.0, targetH: 0.04, targetD: 4.0 });
      b.glb('lampRoundFloor', 6, 0, -3.2, { targetW: 0.55, targetH: 2.1, targetD: 0.55, collide: true });
    },
  },

  // ============================================================ CAMINHO DA TITIA (obstáculos)
  {
    id: 'caminho-titia', world: 6, name: 'A caminho da titia', icon: '🚶',
    intro: 'Vamos visitar a titia! Cuidado com os obstáculos no caminho.',
    story: [{ icon: '🚧', text: 'No caminho eu desvio dos cones e do cachorrinho.' }, { icon: '🚦', text: 'Na rua eu espero o sinal ficar verde.' }, { icon: '🦓', text: 'Eu atravesso só na faixa de pedestres.' }, { icon: '🔔', text: 'Na casa da titia eu toco a campainha.' }],
    sky: 0x7dd3fc, outdoor: true, w: 44, d: 14, spawn: [-19, -3.2], cam: [5.4, 7.4],
    floor: 0x86efac, wall: 0,
    steps: [
      { label: 'Desviar dos cones', icon: '🚧', say: '{nome}, siga o caminho e desvie dos cones.', x: -10.0, z: -3.3, look: [-8, -3.3], action: 'cones' },
      { label: 'Passar pelo cachorrinho', icon: '🐕', say: 'Passe pelo cachorrinho devagar, sem fazer barulho.', x: -3.9, z: -3.0, look: [-2, -3.0], action: 'dog' },
      { label: 'Esperar o sinal verde', icon: '🚦', say: 'Chegou na rua. Pare e espere o sinal ficar verde.', x: -2.3, z: -3.0, look: [0.6, -3.0], action: 'waitSignal' },
      { label: 'Atravessar na faixa', icon: '🦓', say: 'Sinal verde! Atravesse pela faixa de pedestres.', x: 3.7, z: -3.0, look: [6, -3.0], action: 'crossed' },
      { label: 'Tocar a campainha', icon: '🔔', say: 'Chegamos! Vá até a porta da titia e toque a campainha.', x: 14.0, z: -3.0, look: [14, -4.6], action: 'ringBell' },
    ],
    furnish: (b) => {
      // calçadas, rua (vertical), faixa de pedestres
      b.box(20.6, 0.06, 3.4, 0xe2e8f0, -11.9, 0, -3.2);
      b.box(19.4, 0.06, 3.4, 0xe2e8f0, 12.3, 0, -3.2);
      b.box(4.2, 0.04, 14, 0x475569, 0.6, 0, 0);
      for (let z = -6; z <= 6; z += 2.2) b.box(0.15, 0.02, 1.2, 0xfef08a, 0.6, 0.04, z);
      for (let x = -1.0; x <= 2.3; x += 0.7) b.box(0.34, 0.025, 2.6, 0xffffff, x, 0.04, -3.0);
      // semáforo de pedestres (a criança só atravessa no verde)
      const sig = b.pivot('signal', 0, 0, 0);
      b.cyl(0.06, 2.5, 0x334155, -1.9, 0, -1.5, true, sig);
      b.box(0.34, 0.74, 0.26, 0x1e293b, -1.9, 1.95, -1.5, false, sig);
      const rd = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      const grn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshStandardMaterial({ color: 0x14532d }));
      rd.position.set(-1.9, 2.3, -1.36);
      grn.position.set(-1.9, 2.0, -1.36);
      sig.add(rd, grn);
      // carros (só passam quando o sinal está vermelho para os pedestres)
      const carA = b.pivot('carA', -0.6, 0, 60);
      b.glb('sedan', 0, 0, 0, { folder: 'vehicles', targetW: 1.7, targetH: 1.4, targetD: 3.6, parent: carA });
      const carB = b.pivot('carB', 1.8, 0, 60);
      carB.rotation.y = Math.PI;
      b.glb('taxi', 0, 0, 0, { folder: 'vehicles', targetW: 1.7, targetH: 1.4, targetD: 3.6, parent: carB });

      // casas e árvores
      houseDoor(b, -19.0, 'homeDoor', 'building-type-b');
      b.glb('building-type-c', -8.5, 0, -6.5, { folder: 'props', targetW: 6.0, targetH: 4.6, targetD: 3.2, collide: true });
      b.glb('building-type-d', 6.5, 0, -6.5, { folder: 'props', targetW: 6.0, targetH: 4.8, targetD: 3.2, collide: true });
      houseDoor(b, 14.0, 'tdoor', 'building-type-a');
      b.glb('tree-large', -2.2, 0, -5.6, { folder: 'props', targetW: 2.2, targetH: 3.8, targetD: 2.2, collide: true });
      b.glb('tree', 20, 0, -3.0, { folder: 'props', targetW: 2.0, targetH: 3.5, targetD: 2.0, collide: true });
      b.glb('tree-small', 10.5, 0, -5.2, { folder: 'props', targetW: 1.4, targetH: 2.6, targetD: 1.4 });
      const titia = npcTag(b, 'titia', 'titiaDoor', 'menina', 14.4, -4.0, 0, { top: 0xf59e0b, pants: 0x7c3aed, hair: 0x4a2511 });
      titia.visible = false;

      // OBSTÁCULOS: cones em zigue-zague, poças, cachorrinho, bicicleta, lixeira
      // Cones divertidos (nunca punem): bateu, vira trampolim e lança a criança girando; o último tem
      // perninhas e foge correndo quando alguém chega perto.
      const cones = ([[-16, -4.0], [-14, -2.6], [-12, -4.0]] as [number, number][]).map(([x, z], i) => {
        const g = b.pivot('cone' + (i + 1), x, 0, z);
        b.glb('cone', 0, 0, 0, { folder: 'vehicles', targetW: 0.6, targetH: 0.8, targetD: 0.6, parent: g });
        const legs = new THREE.Group();
        for (const sx of [-0.1, 0.1]) b.box(0.07, 0.3, 0.07, 0x1f2937, sx, -0.3, 0, false, legs);
        const eyes = new THREE.Group();
        for (const sx of [-0.09, 0.09]) {
          b.sph(0.07, 0xffffff, sx, 0.62, 0.22, eyes);
          b.sph(0.03, 0x111827, sx, 0.62, 0.28, eyes);
        }
        legs.visible = eyes.visible = false;
        g.add(legs, eyes);
        const col: Collider = [x - 0.3, x + 0.3, z - 0.3, z + 0.3];
        b.colliders.push(col);
        return { g, legs, eyes, col, x, z, squash: -1, cool: 0, topple: -1, run: i === 2 ? 'idle' : 'none', runT: 0 };
      });
      let dogDone = false;
      const puddles: [number, number][] = [[-8.3, -3.3], [6.5, -3.1]];
      for (const [px, pz] of puddles) b.cyl(0.9, 0.02, 0x93c5fd, px, 0.06, pz);
      const dog = emojiSprite('🐕', 1.3);
      dog.position.set(-6.2, 0.7, -4.0);
      b.group.add(dog);
      b.col(-6.7, -5.7, -4.5, -3.5);
      const bike = emojiSprite('🚲', 1.3);
      bike.position.set(9.5, 0.7, -3.9);
      b.group.add(bike);
      b.col(9.0, 10.0, -4.5, -3.4);
      b.glb('barrel', 12, 0, -2.0, { folder: 'props', targetW: 0.7, targetH: 0.9, targetD: 0.7, collide: true });
      b.glb('bench', 4.8, 0, -4.4, { targetW: 1.8, targetH: 0.85, targetD: 0.65, collide: true });

      const trail = starTrail(b, [[-17.5, -3.2], [-15, -3.3], [-13, -3.4], [-10.5, -3.0], [-5.0, -2.4], [-3.4, -2.2], [0.6, -3.0], [1.9, -3.0], [5.2, -2.6], [8.0, -2.4], [11.0, -2.6], [13.0, -2.2]]);
      const barkDog = critter(-6.2, -4.0, 3.0, 'bark', '🐶');
      const ringBike = critter(9.5, -3.9, 2.8, 'honk', '🚲');
      let wasIn = [false, false];
      const cycle = 14;
      const redLen = 8;
      return (k) => {
        const now = performance.now() / 1000;
        const force = (sig.userData['forceUntil'] as number | undefined) ?? 0;
        const ph = k.time % cycle;
        const green = now < force || ph >= redLen;
        (rd.material as THREE.MeshStandardMaterial).color.setHex(green ? 0x450a0a : 0xef4444);
        (grn.material as THREE.MeshStandardMaterial).color.setHex(green ? 0x22c55e : 0x14532d);
        // carros
        const run = !green;
        carA.position.z = run && ph >= 0.5 && ph < 4.5 ? -12 + 24 * ((ph - 0.5) / 4) : 60;
        carB.position.z = run && ph >= 3.5 && ph < 7.5 ? 12 - 24 * ((ph - 3.5) / 4) : 60;
        dog.position.y = 0.7 + 0.05 * Math.sin(k.time * 3);
        // regra da rua: só atravessa na faixa e com sinal verde (sem bronca: volta para a calçada)
        const p = k.player;
        if (p.x > -1.3 && p.x < 2.5) {
          const onCross = Math.abs(p.z + 3.0) < 1.4;
          if (!green) {
            k.hint('O sinal está vermelho. Espere o sinal verde.');
            k.push(p.x < 0.6 ? -1.9 : 3.1, p.z);
          } else if (!onCross) {
            k.hint('Atravesse só na faixa de pedestres.');
            k.push(p.x < 0.6 ? -1.9 : 3.1, p.z);
          }
        }
        // poças: splash!
        puddles.forEach(([px, pz], i) => {
          const inside = Math.hypot(p.x - px, p.z - pz) < 0.9;
          if (inside && !wasIn[i]) {
            k.splash(px, pz);
            k.sfx('splash');
            k.popup('💦', px, 1.4, pz, 1.0);
          }
          wasIn[i] = inside;
        });
        if (Math.hypot(p.x + 6.2, p.z + 4.0) < 2.4) k.hint('Que cachorrinho! Passe devagar, sem fazer barulho.');
        if (Math.hypot(p.x - 9.5, p.z + 3.9) < 2.4) k.hint('Cuidado com a bicicleta!');
        trail(k);
        barkDog(k);
        ringBike(k);
        // ---- cones
        cones.forEach((c) => {
          c.cool -= k.dt;
          const busy = c.g.userData['busy'] as boolean | undefined;
          const dist = Math.hypot(p.x - c.x, p.z - c.z);
          // bateu no cone: ele amassa feito sanfona e lança a criança girando por cima dele
          if (!busy && c.run !== 'run' && c.run !== 'gone' && dist < 0.98 && c.cool <= 0) {
            c.cool = 3;
            c.squash = 0;
            k.sfx('boingDeep');
            k.fun('launch', c.x - p.x, c.z - p.z);
            k.popup('💫', c.x, 1.6, c.z, 1.1);
          }
          if (c.squash >= 0) {
            c.squash += k.dt;
            const t = c.squash;
            c.g.scale.set(1 + 0.5 * Math.exp(-t * 2) * Math.abs(Math.cos(t * 14)), 0.35 + 0.65 * Math.min(1, t * 1.3) + Math.sin(t * 16) * 0.12 * Math.exp(-t * 2.5), 1);
            if (t > 1.3) {
              c.squash = -1;
              c.g.scale.set(1, 1, 1);
            }
          }
          // cone disfarçado: levanta as perninhas e sai correndo, assustadinho
          if (c.run === 'idle' && dist < 3.2) {
            c.run = 'run';
            c.legs.visible = c.eyes.visible = true;
            k.sfx('squeak');
            k.popup('😱', c.x, 1.7, c.z, 1.1);
            k.say('Olha! O cone saiu correndo!');
          }
          if (c.run === 'run') {
            c.runT += k.dt;
            c.x += k.dt * 6.5;
            c.z += (-2.2 - c.z) * Math.min(1, k.dt * 3);
            c.g.position.set(c.x, 0.3 + Math.abs(Math.sin(c.runT * 22)) * 0.16, c.z);
            c.legs.rotation.x = Math.sin(c.runT * 26) * 0.7;
            c.col.fill(999);
            if (Math.floor(c.runT * 5) % 3 === 0) k.sfx('squeak');
            if (c.x > -2.6) {
              c.run = 'gone';
              c.g.visible = false;
              k.popup('😅', c.x, 1.6, c.z, 1.1);
            }
          }
          if (c.topple >= 0) {
            c.topple += k.dt;
            c.g.rotation.z = c.topple < 0.3 ? (c.topple / 0.3) * 1.45 : c.topple < 2.6 ? 1.45 : Math.max(0, 1.45 * (1 - (c.topple - 2.6) / 0.4));
            if (c.topple > 3) {
              c.topple = -1;
              c.g.rotation.z = 0;
              k.sfx('boing');
            }
          }
        });
        // ---- cachorrinho: ou lambe a tela inteira, ou late tão alto que a criança e os cones caem de costas
        if (!dogDone && Math.hypot(p.x + 6.2, p.z + 4.0) < 2.2) {
          dogDone = true;
          k.sfx('bark');
          if (Math.random() < 0.5) {
            k.gag('lick');
          } else {
            k.shake(0.8);
            k.fun('fall');
            cones.forEach((c) => c.run !== 'gone' && (c.topple = 0));
            k.popup('🐶', -6.2, 1.8, -4.0, 1.6);
          }
        }
      };
    },
  },

  // ============================================================ CASA DA TITIA
  {
    id: 'casa-titia', world: 6, name: 'Na casa da titia', icon: '🏡',
    intro: 'Chegamos na casa da titia!',
    story: [{ icon: '🤗', text: 'Eu cumprimento a titia.' }, { icon: '👟', text: 'Eu tiro os sapatos e deixo na sapateira.' }, { icon: '🧱', text: 'Eu brinco com a minha prima, um de cada vez.' }, { icon: '🍰', text: 'Eu como o lanche e agradeço.' }],
    sky: 0xfde68a, floor: 0xd4a373, wall: 0xfecdd3,
    steps: [
      { label: 'Cumprimentar a titia', icon: '🤗', say: '{nome}, vá até a titia e dê um oi.', x: 4.6, z: -1.6, look: [4.6, -3.0], action: 'titia1' },
      { label: 'Tirar os sapatos', icon: '👟', say: 'Tire os sapatos e deixe na sapateira.', x: -4.2, z: 2.6, look: [-4.2, 3.4], action: 'titia2' },
      { label: 'Brincar com a prima', icon: '🧱', say: 'Vá brincar de blocos com a sua prima.', x: -0.4, z: -0.6, look: [0.8, -0.6], action: 'titia3' },
      { label: 'Lanchar com a titia', icon: '🍰', say: 'Hora do lanche! Vá até a mesa.', x: 3.0, z: 3.3, look: [3.0, 1.8], action: 'titia4' },
    ],
    spawn: [-4.2, 3.6] as [number, number],
    furnish: (b) => {
      b.glb('loungeSofaLong', -2.0, 0, -4.1, { targetW: 4.2, targetH: 1.35, targetD: 1.4, collide: true });
      b.glb('lampRoundFloor', 0.8, 0, -4.3, { targetW: 0.55, targetH: 2.1, targetD: 0.55, collide: true });
      npcTag(b, 'titia', 'titia', 'menina', 4.6, -3.0, 0, { top: 0xf59e0b, pants: 0x7c3aed, hair: 0x4a2511 });
      b.glb('sideTableDrawers', -6.4, 0, 2.0, { rotY: Math.PI / 2, targetW: 2.0, targetH: 1.2, targetD: 1.0, collide: true });
      const sh = b.pivot('shoesT', -4.2, 0, 3.4);
      b.box(0.22, 0.15, 0.5, 0x22c55e, -0.18, 0, 0, false, sh);
      b.box(0.22, 0.15, 0.5, 0x22c55e, 0.18, 0, 0, false, sh);
      npcTag(b, 'primo', 'prima', 'menina', 1.5, -0.6, -Math.PI / 2, { top: 0xec4899, pants: 0x0ea5e9, hair: 0x1f1f1f });
      const tower = b.pivot('tower', 0.5, 0, -0.6);
      [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6].forEach((c, i) => b.box(0.4, 0.3, 0.4, c, 0, i * 0.3, 0, false, tower));
      tower.scale.setScalar(0.05);
      b.glb('tableCoffee', 3.0, 0, 1.8, { targetW: 2.2, targetH: 0.7, targetD: 1.2, collide: true });
      item(b, 'cake', 'cake', 3.0, 0.7, 1.8, 0.6, 0.4, 0.6);
      b.glb('rugRound', 0, 0, 0.5, { targetW: 5.0, targetH: 0.04, targetD: 5.0 });
      b.glb('pottedPlant', 6.0, 0, -4.3, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },

  // ============================================================ VOLTA DA TITIA
  {
    id: 'volta-titia', world: 6, name: 'Tchau, titia!', icon: '🚗',
    intro: 'Hora de ir embora. Vamos nos despedir da titia.',
    story: [{ icon: '🤗', text: 'Eu agradeço e abraço a titia.' }, { icon: '👟', text: 'Eu calço os sapatos.' }, { icon: '👋', text: 'Eu dou tchau.' }, { icon: '🚗', text: 'Eu entro no carro e coloco o cinto de segurança.' }],
    sky: 0x7dd3fc, outdoor: true, w: 22, d: 12, spawn: [-5, -1.5], cam: [5.2, 7.2],
    floor: 0x86efac, wall: 0,
    steps: [
      { label: 'Agradecer e abraçar', icon: '🤗', say: '{nome}, agradeça e abrace a titia.', x: -3.0, z: -1.5, look: [-3.0, -3.0], action: 'titiaBye1' },
      { label: 'Calçar os sapatos', icon: '👟', say: 'Calce os sapatos.', x: -1.0, z: 0.8, look: [-1.0, 1.6], action: 'titiaBye2' },
      { label: 'Dar tchau', icon: '👋', say: 'Dê tchau para a titia.', x: 1.5, z: 0.5, look: [-3.0, -3.0], action: 'titiaBye3' },
      { label: 'Entrar no carro', icon: '🚗', say: 'O carro chegou! Entre e coloque o cinto de segurança.', x: 4.4, z: 0.9, look: [5.6, 0.9], action: 'boardCar' },
    ],
    furnish: (b) => {
      b.box(22, 0.06, 2.6, 0xe2e8f0, 0, 0, -3.0);
      b.box(22, 0.04, 3.6, 0x475569, 0, 0, 1.6);
      b.glb('building-type-a', -3.0, 0, -6.2, { folder: 'props', targetW: 6.2, targetH: 4.8, targetD: 3.2, collide: true });
      const w = npcTag(b, 'titia', 'titiaWave', 'menina', -3.0, -3.0, 0, { top: 0xf59e0b, pants: 0x7c3aed, hair: 0x4a2511 });
      void w;
      const sh = b.pivot('shoesT', -1.0, 0, 1.6);
      b.box(0.22, 0.15, 0.5, 0x22c55e, -0.18, 0, 0, false, sh);
      b.box(0.22, 0.15, 0.5, 0x22c55e, 0.18, 0, 0, false, sh);
      const car = b.pivot('car', 30, 0, 0.9);
      b.glb('suv', 0, 0, 0, { folder: 'vehicles', rotY: -Math.PI / 2, targetW: 2.0, targetH: 1.7, targetD: 4.2, parent: car });
      b.glb('tree-large', 8.5, 0, -4.0, { folder: 'props', targetW: 2.2, targetH: 3.8, targetD: 2.2, collide: true });
      b.glb('fence', 1.5, 0, -4.3, { folder: 'props', targetW: 1.5, targetH: 0.95, targetD: 0.25, collide: true });
      b.col(-12, 12, 2.6, 6);
    },
  },

  // ============================================================ CAMINHO DA VOVÓ (obstáculos)
  {
    id: 'caminho-vovo', world: 7, name: 'A caminho da vovó', icon: '🌉',
    intro: 'Vamos visitar a vovó no sítio! O caminho tem uma ponte, patinhos e um portão.',
    story: [{ icon: '🪵', text: 'No caminho eu passo pelos troncos e pedras.' }, { icon: '🌉', text: 'Eu atravesso a ponte com cuidado.' }, { icon: '🦆', text: 'Eu passo devagarinho pelos patinhos.' }, { icon: '🚪', text: 'Eu abro o portão e bato na porta da vovó.' }],
    sky: 0x7dd3fc, outdoor: true, w: 44, d: 14, spawn: [-19, -3.0], cam: [5.4, 7.4],
    floor: 0x86efac, wall: 0,
    steps: [
      { label: 'Passar pelos troncos', icon: '🪵', say: '{nome}, siga a trilha e passe pelos troncos e pedras.', x: -8.5, z: -3.0, look: [-6, -3.0], action: 'logs' },
      { label: 'Atravessar a ponte', icon: '🌉', say: 'Chegamos no riacho. Atravesse pela ponte, com cuidado.', x: 4.0, z: -3.0, look: [6, -3.0], action: 'bridge' },
      { label: 'Passar pelos patinhos', icon: '🦆', say: 'Passe pelos patinhos devagarinho.', x: 9.0, z: -3.2, look: [11, -3.0], action: 'ducks' },
      { label: 'Abrir o portão', icon: '🚪', say: 'Abra o portão do sítio.', x: 10.8, z: -3.0, look: [11.4, -3.0], action: 'openGate' },
      { label: 'Bater na porta', icon: '👵', say: 'Vá até a porta da vovó e bata.', x: 17.0, z: -3.0, look: [17, -4.6], action: 'knockVovo' },
    ],
    furnish: (b) => {
      // trilha de terra
      b.box(44, 0.04, 3.4, 0xd6b98c, 0, 0, -3.1);
      // riacho com ponte (a água bloqueia: só passa pela ponte)
      b.box(3.6, 0.03, 14, 0x38bdf8, 0, 0, 0);
      b.col(-1.8, 1.8, -7, -3.9);
      b.col(-1.8, 1.8, -2.1, 7);
      b.box(4.6, 0.05, 1.8, 0x92400e, 0, 0.03, -3.0);
      for (const z of [-3.95, -2.05]) {
        b.box(4.4, 0.45, 0.08, 0xa16207, 0, 0.05, z);
        for (const x of [-2.1, 0, 2.1]) b.box(0.1, 0.6, 0.1, 0x78350f, x, 0.05, z);
      }
      // casa da vovó
      houseDoor(b, 17.0, 'vdoor', 'building-type-b');
      const vovo = npcTag(b, 'vovo', 'vovoDoor', 'menina', 17.4, -4.0, 0, { top: 0xa78bfa, pants: 0x475569, hair: 0xd1d5db });
      vovo.visible = false;
      b.glb('building-type-c', -17, 0, -6.5, { folder: 'props', targetW: 6.0, targetH: 4.6, targetD: 3.2, collide: true });
      // portão com cerca
      const gate = b.pivot('gate', 11.5, 0, -1.5);
      b.box(0.1, 0.9, 3.0, 0xa16207, 0, 0, -1.5, false, gate);
      b.box(0.12, 0.15, 3.0, 0x78350f, 0, 0.35, -1.5, false, gate);
      const gateCol: Collider = [11.3, 11.7, -4.6, -1.4];
      b.colliders.push(gateCol);
      for (let z = -6.8; z < -4.6; z += 0.9) b.box(0.1, 0.9, 0.6, 0xa16207, 11.5, 0, z, true);
      for (let z = -1.1; z < 6.4; z += 0.9) b.box(0.1, 0.9, 0.6, 0xa16207, 11.5, 0, z, true);
      // obstáculos: troncos, pedras, patinhos
      b.glb('tree-log', -14, 0, -3.2, { folder: 'props', targetW: 2.2, targetH: 0.8, targetD: 0.8, collide: true });
      b.glb('rock-a', -12, 0, -4.4, { folder: 'props', targetW: 1.1, targetH: 0.9, targetD: 1.1, collide: true });
      b.glb('tree-log', -10.5, 0, -2.2, { folder: 'props', targetW: 2.0, targetH: 0.8, targetD: 0.8, collide: true });
      b.glb('rock-b', 14, 0, 2.5, { folder: 'props', targetW: 1.2, targetH: 1.0, targetD: 1.2, collide: true });
      b.glb('tree-large', -6, 0, -5.8, { folder: 'props', targetW: 2.2, targetH: 3.8, targetD: 2.2, collide: true });
      b.glb('tree', 5, 0, -5.8, { folder: 'props', targetW: 2.0, targetH: 3.5, targetD: 2.0, collide: true });
      const ducks = [[6.2, -3.8], [7.3, -2.7], [8.2, -3.6]].map(([x, z]) => {
        const d = emojiSprite('🦆', 0.9);
        d.position.set(x, 0.45, z);
        b.group.add(d);
        return d;
      });
      for (const x of [-9, -3, 7]) b.glb('grass-large', x, 0, 1.5, { folder: 'props', targetW: 1.4, targetH: 0.7, targetD: 1.4 });
      for (const [x, z] of [[-5.5, 2.5], [3.5, 3.5], [13, 4]]) b.sph(0.2, 0xf472b6, x, 0.2, z);

      const trail = starTrail(b, [[-17, -3.0], [-15, -2.4], [-12, -3.3], [-8.6, -3.0], [-5, -3.0], [-0.1, -3.0], [3.0, -3.0], [5.5, -2.0], [8.5, -2.0], [10.0, -3.0], [13.0, -3.0], [15.0, -2.4]]);
      const quacks = [critter(6.2, -3.8, 2.0, 'quack', '🦆'), critter(8.2, -3.6, 2.0, 'quack', '🦆')];
      return (k) => {
        trail(k);
        quacks.forEach((q) => q(k));
        ducks.forEach((d, i) => (d.position.y = 0.45 + 0.06 * Math.sin(k.time * 4 + i)));
        if (gate.userData['open']) gateCol.fill(999);
        const p = k.player;
        if (Math.abs(p.x) < 3.2 && (p.z < -4.3 || p.z > -1.7) && p.z > -6.5) k.hint('A água é funda. Atravesse pela ponte.');
        if (p.x > 4.8 && p.x < 9.4 && Math.abs(p.z + 3.2) < 1.8) k.hint('Patinhos! Passe devagarinho.');
      };
    },
  },

  // ============================================================ CASA DA VOVÓ
  {
    id: 'casa-vovo', world: 7, name: 'Na casa da vovó', icon: '🍰',
    intro: 'Que cheirinho bom! Chegamos na casa da vovó.',
    story: [{ icon: '🙏', text: 'Eu peço a bênção para a vovó.' }, { icon: '🥣', text: 'Eu ajudo a vovó a fazer o bolo.' }, { icon: '⏰', text: 'O bolo vai ao forno, e eu espero o cheirinho.' }, { icon: '🍰', text: 'Eu como o bolo com a vovó.' }],
    sky: 0xfde68a, floor: 0xd9a066, tile: 0xfef3c7, wall: 0xfed7aa,
    steps: [
      { label: 'Pedir a bênção', icon: '🙏', say: '{nome}, vá até a vovó e peça a bênção.', x: -4.2, z: -1.2, look: [-4.2, -2.6], action: 'vovo1' },
      { label: 'Misturar o bolo', icon: '🥣', say: 'Ajude a vovó a misturar a massa do bolo.', x: 0.5, z: -2.7, look: [0.5, -4.2], action: 'vovo2' },
      { label: 'Pôr no forno', icon: '⏰', say: 'Agora, coloque o bolo no forno.', x: 5.0, z: -2.5, look: [5.0, -4.1], action: 'vovo3' },
      { label: 'Comer o bolo', icon: '🍰', say: 'O bolo ficou pronto! Vá comer com a vovó.', x: -1.0, z: 2.8, look: [-1.0, 1.4], action: 'vovo4' },
    ],
    furnish: (b) => {
      npcTag(b, 'vovo', 'vovo', 'menina', -4.2, -2.6, 0, { top: 0xa78bfa, pants: 0x475569, hair: 0xd1d5db });
      b.glb('loungeChairRelax', -5.6, 0, -4.0, { targetW: 1.2, targetH: 1.2, targetD: 1.2, collide: true });
      b.glb('kitchenCabinet', 0.5, 0, -4.1, { targetW: 1.4, targetH: 1.05, targetD: 1.4, collide: true });
      b.glb('kitchenStove', 5.0, 0, -4.1, { targetW: 1.4, targetH: 1.35, targetD: 1.4, collide: true });
      b.glb('hoodModern', 5.0, 2.4, -4.3, { targetW: 1.4, targetH: 1.0, targetD: 0.9 });
      const bowl = b.pivot('bowl', 0.5, 1.05, -4.0);
      b.glb('bowl', 0, 0, 0, { folder: 'food', targetW: 0.6, targetH: 0.3, targetD: 0.6, parent: bowl });
      const spoon = b.pivot('spoon', 0.5, 1.3, -4.0);
      b.glb('cooking-spoon', 0, 0, 0, { folder: 'food', targetW: 0.1, targetH: 0.5, targetD: 0.1, parent: spoon });
      item(b, 'tray', 'cake', 0.5, 1.4, -3.6, 0.5, 0.3, 0.5);
      b.glb('table', -1.0, 0, 1.4, { targetW: 2.4, targetH: 1.0, targetD: 1.4, collide: true });
      item(b, 'cake', 'cake', -1.0, 1.0, 1.4, 0.7, 0.45, 0.7);
      b.glb('rugRound', -1.0, 0, 1.0, { targetW: 4.4, targetH: 0.04, targetD: 4.4 });
      b.glb('pottedPlant', -6.2, 0, 3.4, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },

  // ============================================================ JARDIM DA VOVÓ
  {
    id: 'jardim-vovo', world: 7, name: 'No sítio da vovó', icon: '🐔',
    intro: 'Agora vamos passear pelo sítio da vovó!',
    story: [{ icon: '🌽', text: 'Eu dou milho para as galinhas.' }, { icon: '💧', text: 'Eu rego a horta.' }, { icon: '🍎', text: 'Eu colho uma fruta da árvore.' }, { icon: '📖', text: 'No final, a vovó conta uma história.' }],
    sky: 0x7dd3fc, outdoor: true, w: 20, d: 12, spawn: [0, 3.4], cam: [4.8, 7.2],
    floor: 0x86efac, wall: 0,
    steps: [
      { label: 'Dar milho às galinhas', icon: '🌽', say: '{nome}, dê milho para as galinhas.', x: -3.0, z: 1.6, look: [-3.0, 0.5], action: 'jardim1' },
      { label: 'Regar a horta', icon: '💧', say: 'Agora, regue a horta.', x: 5.0, z: 0.0, look: [5.0, -1.6], action: 'jardim2' },
      { label: 'Colher uma fruta', icon: '🍎', say: 'Colha uma fruta da árvore.', x: -6.0, z: 3.2, look: [-6.8, 3.0], action: 'jardim3' },
      { label: 'Ouvir a história da vovó', icon: '📖', say: 'Sente no banco. A vovó vai contar uma história.', x: 0.4, z: 2.2, look: [0.4, 0.9], action: 'vovoStory' },
    ],
    furnish: (b) => {
      b.box(5, 0.05, 3, 0xd6b98c, -3.0, 0, -0.5);
      for (const [id, x, z] of [['hen1', -3.8, -0.5], ['hen2', -2.2, -0.8]] as [string, number, number][]) {
        const g = b.pivot(id, x, 0, z);
        g.add(emojiSprite('🐔', 1.0));
        g.children[0].position.y = 0.5;
      }
      item(b, 'corn', 'corn', -3.0, 1.0, 1.4, 0.3, 0.35, 0.3);
      b.box(3, 0.1, 2, 0x78350f, 5.0, 0, -2.4);
      const sprout = b.pivot('sprout', 5.0, 0.1, -2.4);
      for (const x of [-1, -0.3, 0.4, 1]) b.sph(0.18, 0xea580c, x, 0.15, 0, sprout);
      for (const x of [-1, -0.3, 0.4, 1]) b.sph(0.14, 0x16a34a, x, 0.4, 0, sprout);
      b.glb('tree-large', -7.0, 0, 3.0, { folder: 'props', targetW: 2.4, targetH: 4.0, targetD: 2.4, collide: true });
      item(b, 'fruit', 'apple', -7.0, 3.0, 2.6, 0.32, 0.34, 0.32);
      b.glb('bench', 0.4, 0, 0.9, { targetW: 2.0, targetH: 0.85, targetD: 0.7, collide: true });
      npcTag(b, 'vovo', 'vovoSit', 'menina', 1.5, 0.9, -Math.PI / 2, { top: 0xa78bfa, pants: 0x475569, hair: 0xd1d5db });
      b.glb('fence', -8.8, 0, -4.8, { folder: 'props', targetW: 1.5, targetH: 0.95, targetD: 0.25, collide: true });
      b.glb('building-type-b', 6.0, 0, -6.5, { folder: 'props', targetW: 7.4, targetH: 5.2, targetD: 3.4, collide: true });
      const sun = emojiSprite('☀️', 2.2);
      sun.position.set(7, 6, -6);
      b.group.add(sun);
    },
  },
  // ============================================================ OS DIAS DA SEMANA (quando tem aula?)
  {
    id: 'dias-semana', world: 2, name: 'Os dias da semana', icon: '📅',
    intro: 'Vamos aprender quando tem aula e quando não tem.',
    story: [
      { icon: '🏫', text: 'De segunda a sexta tem aula. Eu vou para a escola.' },
      { icon: '🏠', text: 'No sábado e no domingo não tem aula. A escola está fechada.' },
      { icon: '😌', text: 'Todo mundo descansa: a professora, os amigos e eu.' },
      { icon: '🔁', text: 'Na segunda-feira a escola abre de novo. A rotina sempre volta.' },
    ],
    sky: 0xbfdbfe, floor: 0xf1f5f9, tile: 0xe2e8f0, wall: 0xdbeafe,
    steps: [
      { label: 'Segunda a sexta: tem aula', icon: '🏫', say: '{nome}, vá até os dias verdes. Esses são os dias de escola.', x: -1.8, z: -2.5, look: [-1.8, -4.5], action: 'dias1' },
      { label: 'Sábado: não tem aula', icon: '😌', say: 'Agora, vá até o sábado, o dia amarelo.', x: 3.6, z: -2.5, look: [3.6, -4.5], action: 'dias2' },
      { label: 'Domingo: não tem aula', icon: '🏠', say: 'Agora, vá até o domingo.', x: 5.6, z: -0.6, look: [5.4, -4.5], action: 'dias3' },
      { label: 'Segunda: a escola volta', icon: '🔁', say: 'Por último, volte para a segunda-feira.', x: -5.4, z: -2.5, look: [-5.4, -4.5], action: 'dias4' },
    ],
    furnish: (b) => {
      const names = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
      names.forEach((n, i) => {
        const x = -5.4 + i * 1.8;
        const school = i < 5;
        const g = b.pivot('d' + (i + 1), x, 0, -4.5);
        b.box(1.5, 1.9, 0.12, school ? 0x4ade80 : 0xfde047, 0, 0.6, 0, false, g);
        b.box(1.3, 0.5, 0.14, 0xffffff, 0, 1.75, 0.01, false, g);
        const lab = labelSprite(n, school ? '#bbf7d0' : '#fef08a', school ? '#14532d' : '#713f12');
        lab.scale.set(1.45, 0.36, 1);
        lab.position.set(0, 2.0, 0.12);
        g.add(lab);
        const ic = emojiSprite(school ? '🏫' : '🏠', 0.9);
        ic.position.set(0, 1.25, 0.12);
        g.add(ic);
      });
      // faixas no chão: escola (5 dias) e descanso (2 dias)
      b.box(9.0, 0.03, 1.0, 0x86efac, -2.7, 0, -3.1);
      b.box(3.6, 0.03, 1.0, 0xfde68a, 4.5, 0, -3.1);
      const t1 = labelSprite('🏫 DIAS DE ESCOLA', '#86efac', '#14532d');
      t1.scale.set(3.2, 0.8, 1);
      t1.position.set(-2.7, 3.6, -4.6);
      const t2 = labelSprite('😌 DIAS DE DESCANSO', '#fde68a', '#713f12');
      t2.scale.set(3.2, 0.8, 1);
      t2.position.set(4.5, 3.6, -4.6);
      b.group.add(t1, t2);
      const cal = emojiSprite('📅', 1.3);
      cal.position.set(0, 3.7, -4.6);
      b.group.add(cal);
      b.glb('rugRound', 0, 0, 2.0, { targetW: 4.0, targetH: 0.04, targetD: 4.0 });
    },
  },

  // ============================================================ SÁBADO E DOMINGO (sem aula)
  {
    id: 'fim-de-semana', world: 2, name: 'Sábado e domingo', icon: '😌',
    intro: 'Hoje é fim de semana! No sábado e no domingo não tem escola.',
    story: [
      { icon: '⏰', text: 'No fim de semana não tem aula. Eu não preciso do despertador.' },
      { icon: '🥞', text: 'Eu tomo café da manhã com calma.' },
      { icon: '🪁', text: 'Eu brinco, passeio e posso visitar a vovó e a titia.' },
      { icon: '🎒', text: 'No domingo à noite eu arrumo a mochila, porque segunda tem escola.' },
    ],
    sky: 0xfde68a, floor: 0xd9a066, wall: 0xfef9c3,
    steps: [
      { label: 'Acordar sem despertador', icon: '⏰', say: '{nome}, hoje é sábado e não tem escola. Vá até o despertador e veja que ele está desligado.', x: -5.0, z: -2.6, look: [-5.0, -4.2], action: 'fds1' },
      { label: 'Café da manhã com calma', icon: '🥞', say: 'Agora, vá à mesa tomar café, sem pressa.', x: 1.5, z: 1.1, look: [1.5, -0.5], action: 'fds2' },
      { label: 'Brincar e passear', icon: '🪁', say: 'Hoje é dia de brincar! Pegue a pipa.', x: -3.5, z: 2.0, look: [-3.5, 3.4], action: 'fds3' },
      { label: 'Domingo à noite: arrumar a mochila', icon: '🎒', say: 'Agora é domingo à noite. Amanhã tem escola! Vá arrumar a mochila.', x: 5.0, z: 2.0, look: [5.0, 2.8], action: 'fds4' },
    ],
    furnish: (b) => {
      b.glb('sideTable', -5.0, 0, -4.4, { targetW: 0.9, targetH: 0.8, targetD: 0.7, collide: true });
      const clock = emojiSprite('⏰', 0.6);
      clock.position.set(-5.0, 1.25, -4.4);
      const no = emojiSprite('🚫', 0.9);
      no.position.set(-5.0, 1.25, -4.3);
      no.visible = false;
      b.group.add(clock, no);
      b.props['noClock'] = no;
      b.glb('bedSingle', -5.6, 0, 0.0, { rotY: Math.PI / 2, targetW: 2.4, targetH: 1.0, targetD: 3.0, collide: true });
      tableSet(b, 1.5, -0.5);
      item(b, 'cake', 'pancakes', 1.5, 1.0, -0.5, 0.7, 0.25, 0.7);
      const kite = b.pivot('kite', -3.5, 0, 3.6);
      const diamond = b.box(0.5, 0.7, 0.04, 0xef4444, 0, 0.3, 0, false, kite);
      diamond.rotation.z = Math.PI / 4;
      b.box(0.08, 0.5, 0.03, 0x3b82f6, 0, -0.45, 0, false, kite);
      const hanger = b.pivot('uniform', 3.3, 0, -4.2);
      b.box(0.5, 0.6, 0.1, 0xffffff, 0, 0.9, 0, false, hanger);
      b.box(0.46, 0.45, 0.1, 0x1e3a8a, 0, 0.35, 0, false, hanger);
      const nb = b.pivot('notebook', 4.2, 0, 0.6);
      b.box(0.5, 0.05, 0.38, 0x3b82f6, 0, 0.5, 0, false, nb);
      const pack = b.pivot('pack', 5, 0, 2.8);
      pack.add(makePack());
      const wk = labelSprite('📅 FIM DE SEMANA: SEM ESCOLA', '#fef08a', '#713f12');
      wk.scale.set(3.6, 0.9, 1);
      wk.position.set(0, 3.5, -4.8);
      b.group.add(wk);
      b.glb('rugRound', 1.5, 0, 2.6, { targetW: 3.4, targetH: 0.04, targetD: 3.4 });
    },
  },

  // ============================================================ BRINCANDO COM A TITIA
  {
    id: 'titia-brincar', world: 6, name: 'Brincando com a titia', icon: '💃',
    intro: 'A titia preparou várias brincadeiras. Que divertido!',
    story: [{ icon: '💃', text: 'Eu danço com a titia.' }, { icon: '🖍️', text: 'Eu faço um desenho.' }, { icon: '📸', text: 'Eu tiro uma foto com a titia.' }, { icon: '🎁', text: 'Eu dou o desenho de presente.' }],
    sky: 0xfde68a, floor: 0xd4a373, wall: 0xfecdd3,
    steps: [
      { label: 'Dançar com a titia', icon: '💃', say: '{nome}, vá dançar com a titia!', x: 0.6, z: 0.4, look: [2.2, 0.4], action: 'tb1' },
      { label: 'Desenhar para a titia', icon: '🖍️', say: 'Agora, sente na mesinha e faça um desenho para a titia.', x: -3.5, z: 2.1, look: [-3.5, 0.8], action: 'tb2' },
      { label: 'Tirar uma foto', icon: '📸', say: 'Vamos tirar uma foto com a titia? Vá até ela.', x: 1.2, z: 2.4, look: [2.2, 0.4], action: 'tb3' },
      { label: 'Dar o desenho de presente', icon: '🎁', say: 'Entregue o seu desenho para a titia.', x: 0.7, z: -0.8, look: [2.2, -0.8], action: 'tb4' },
    ],
    furnish: (b) => {
      b.glb('loungeSofaLong', -2.0, 0, -4.1, { targetW: 4.2, targetH: 1.35, targetD: 1.4, collide: true });
      b.glb('lampRoundFloor', 1.2, 0, -4.3, { targetW: 0.55, targetH: 2.1, targetD: 0.55, collide: true });
      npcTag(b, 'titia', 'titia', 'menina', 2.4, 0.4, -Math.PI / 2, { top: 0xf59e0b, pants: 0x7c3aed, hair: 0x4a2511 });
      b.glb('desk', -3.5, 0, 0.8, { targetW: 1.6, targetH: 0.83, targetD: 0.9, collide: true });
      b.glb('chairDesk', -3.5, 0, 1.65, { rotY: Math.PI, targetW: 0.65, targetH: 0.9, targetD: 0.65, collide: true });
      const paper = b.pivot('drawing', -3.5, 0.84, 0.8);
      b.box(0.5, 0.01, 0.36, 0xffffff, 0, 0, 0, false, paper);
      b.box(0.14, 0.012, 0.12, 0xef4444, -0.1, 0.01, 0, false, paper);
      b.sph(0.06, 0xfacc15, 0.12, 0.04, 0.0, paper);
      paper.visible = false;
      const note = emojiSprite('🎶', 1.0);
      note.position.set(2.4, 2.8, 0.4);
      b.group.add(note);
      b.glb('rugRound', 1.0, 0, 0.4, { targetW: 5.0, targetH: 0.04, targetD: 5.0 });
      b.glb('pottedPlant', 6.0, 0, -4.3, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },

  // ============================================================ TARDE COM A VOVÓ
  {
    id: 'vovo-tarde', world: 7, name: 'Tarde com a vovó', icon: '🧶',
    intro: 'Hoje a vovó preparou uma tarde bem gostosa.',
    story: [{ icon: '🧶', text: 'A vovó me ensina tricô, um ponto de cada vez.' }, { icon: '🃏', text: 'No jogo, cada um joga na sua vez.' }, { icon: '📖', text: 'A vovó conta uma história.' }, { icon: '🤗', text: 'No fim eu dou um abraço na vovó.' }],
    sky: 0xfde68a, floor: 0xd9a066, tile: 0xfef3c7, wall: 0xfed7aa,
    steps: [
      { label: 'Aprender tricô', icon: '🧶', say: '{nome}, a vovó vai ensinar tricô. Vá até ela.', x: -1.0, z: 0.9, look: [-1.0, -0.3], action: 'vt1' },
      { label: 'Jogo da memória', icon: '🃏', say: 'Agora, vamos jogar o jogo da memória. Cada um joga na sua vez.', x: 3.6, z: 2.3, look: [3.6, 0.9], action: 'vt2' },
      { label: 'Ouvir a história da vovó', icon: '📖', say: 'Sente no sofá. A vovó vai contar uma história.', x: -3.0, z: -2.6, look: [-3.0, -4.1], action: 'vovoStorySofa' },
      { label: 'Abraço na vovó', icon: '🤗', say: 'Que tal um abraço bem apertado na vovó?', x: -1.0, z: 0.9, look: [-1.0, -0.3], action: 'vt4' },
    ],
    furnish: (b) => {
      b.glb('loungeSofaLong', -3.0, 0, -4.1, { targetW: 3.4, targetH: 1.35, targetD: 1.4, collide: true });
      b.glb('loungeChairRelax', -5.6, 0, -1.0, { rotY: Math.PI / 2, targetW: 1.2, targetH: 1.2, targetD: 1.2, collide: true });
      npcTag(b, 'vovo', 'vovo', 'menina', -1.0, -0.4, 0, { top: 0xa78bfa, pants: 0x475569, hair: 0xd1d5db });
      const yarn = b.pivot('yarn', -0.4, 0.3, 0.3);
      b.sph(0.18, 0xf472b6, 0, 0, 0, yarn);
      b.cyl(0.008, 0.5, 0xd6b98c, 0.1, 0.1, 0, false, yarn).rotation.z = 0.7;
      b.glb('tableCoffee', 3.6, 0, 0.9, { targetW: 2.2, targetH: 0.7, targetD: 1.2, collide: true });
      for (let i = 0; i < 6; i++) {
        const card = b.pivot('card' + i, 3.0 + (i % 3) * 0.55, 0.72, 0.65 + Math.floor(i / 3) * 0.5);
        b.box(0.4, 0.02, 0.4, 0xf59e0b, 0, 0, 0, false, card);
        b.box(0.3, 0.022, 0.3, 0xfef3c7, 0, 0, 0, false, card);
      }
      b.glb('rugRound', 0.5, 0, 0.6, { targetW: 5.0, targetH: 0.04, targetD: 5.0 });
      b.glb('lampRoundFloor', -6.2, 0, -4.2, { targetW: 0.55, targetH: 2.1, targetD: 0.55, collide: true });
      b.glb('pottedPlant', 6.2, 0, -4.2, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },
  // ============================================================ COMO EU ME SINTO? (sentimentos)
  {
    id: 'sentimentos', world: 5, name: 'Como eu me sinto?', icon: '😊',
    intro: 'Vamos conhecer os sentimentos: feliz, triste, bravo e com medo.',
    story: [
      { icon: '😢', text: 'Às vezes o meu amigo fica triste. Eu percebo pela cara dele.' },
      { icon: '🤗', text: 'Eu posso perguntar: quer um abraço?' },
      { icon: '😀', text: 'Eu também sinto: feliz, triste, bravo ou com medo. Todos os sentimentos são normais.' },
      { icon: '🌸', text: 'Quando fico agitado, eu respiro: cheira a flor, sopra a pena.' },
    ],
    sky: 0xfde68a, floor: 0xd9a066, wall: 0xfef3c7,
    steps: [
      { label: 'Olhar a cara do amigo', icon: '👀', say: '{nome}, vá até o seu amigo e olhe a cara dele.', x: -1.8, z: 0.4, look: [-3.5, 0.0], action: 'sent1' },
      { label: 'Perguntar: quer um abraço?', icon: '🤗', say: 'Chegue pertinho e pergunte se ele quer um abraço.', x: -3.5, z: 1.9, look: [-3.5, 0.0], action: 'sent2' },
      { label: 'Mostrar como eu me sinto', icon: '😀', say: 'E você? Vá até as carinhas e veja como a gente pode se sentir.', x: 0, z: -2.3, look: [0, -4.5], action: 'sent3' },
      { label: 'Respirar para acalmar', icon: '🌸', say: 'Vamos respirar juntos: devagar, devagarinho.', x: 3.6, z: 1.2, look: [3.6, 0], action: 'sent4' },
    ],
    furnish: (b) => {
      const faces: [string, string, string][] = [['😀', 'Feliz', '#fef08a'], ['😢', 'Triste', '#bfdbfe'], ['😠', 'Bravo', '#fecaca'], ['😨', 'Medo', '#ddd6fe']];
      faces.forEach(([e, n, bg], i) => {
        const g = b.pivot('f' + (i + 1), -4.5 + i * 3, 2.2, -4.6);
        b.box(2.0, 2.2, 0.1, 0xffffff, 0, 0, 0, false, g);
        const sp = emojiSprite(e, 1.4);
        sp.position.set(0, 0.2, 0.1);
        const lab = labelSprite(n, bg, '#334155');
        lab.scale.set(1.5, 0.38, 1);
        lab.position.set(0, -0.75, 0.1);
        g.add(sp, lab);
      });
      b.npc('amigo', 'menino', -3.5, 0.0, 0, { top: 0xf97316, pants: 0x1e3a8a, hair: 0x3b2314 });
      const face = b.pivot('face', -3.5, 2.35, 0.0);
      face.add(emojiSprite('😢', 1.0));
      const breath = b.pivot('breath', 3.6, 1.2, -0.6);
      b.sph(0.3, 0xf9a8d4, 0, 0, 0, breath);
      b.glb('rugRound', 3.6, 0, 0.9, { targetW: 2.6, targetH: 0.04, targetD: 2.6 });
      b.glb('rugRound', -2.0, 0, 0.8, { targetW: 4.4, targetH: 0.04, targetD: 4.4 });
      b.glb('pottedPlant', 6.2, 0, -4.2, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },

  // ============================================================ BRINCAR COM UM AMIGO
  {
    id: 'brincar-junto', world: 5, name: 'Brincar com um amigo', icon: '🤝',
    intro: 'Vamos brincar com uma amiga! Primeiro a gente conversa, depois brinca.',
    story: [
      { icon: '👋', text: 'Para começar, eu digo oi.' },
      { icon: '🙋', text: 'Eu pergunto: posso brincar com você?' },
      { icon: '⏳', text: 'Cada um espera a sua vez. Esperar é difícil, mas logo chega.' },
      { icon: '🤝', text: 'Eu divido o brinquedo e agradeço.' },
    ],
    sky: 0xbfdbfe, floor: 0xd9a066, wall: 0xdbeafe,
    steps: [
      { label: 'Dizer oi', icon: '👋', say: '{nome}, vá até a sua amiga e diga oi.', x: -1.4, z: -0.2, look: [-3.0, -1.5], action: 'brin1' },
      { label: 'Pedir para brincar', icon: '🙋', say: 'Agora pergunte: posso brincar com você?', x: 0.6, z: -1.4, look: [-3.0, -1.5], action: 'brin2' },
      { label: 'Esperar a minha vez', icon: '⏳', say: 'A amiga vai primeiro no balanço. Venha esperar a sua vez.', x: -2.0, z: 1.5, look: [-3.5, -0.6], action: 'brin3' },
      { label: 'Dividir e agradecer', icon: '⚽', say: 'Vamos dividir a bola com a amiga.', x: 3.0, z: 0.5, look: [-3.0, 0.5], action: 'brin4' },
    ],
    furnish: (b) => {
      const sw = b.pivot('swing', -3.8, 0, -1.2);
      b.box(0.12, 2.6, 0.12, 0x92400e, -0.6, 0, 0, false, sw);
      b.box(0.12, 2.6, 0.12, 0x92400e, 0.6, 0, 0, false, sw);
      b.box(1.5, 0.12, 0.12, 0x92400e, 0, 2.5, 0, false, sw);
      b.box(0.8, 0.08, 0.35, 0xef4444, 0, 0.6, 0, false, sw);
      b.col(-4.6, -3.0, -1.5, -0.9);
      b.npc('friend', 'menina', -3.0, -1.5, 0, { top: 0x14b8a6, pants: 0x7c3aed, hair: 0x1f1f1f });
      const ball = b.pivot('ball', 3.0, 0.4, 0.5);
      ball.add(emojiSprite('⚽', 0.7));
      b.glb('rugRound', 0, 0, 0.2, { targetW: 6.0, targetH: 0.04, targetD: 6.0 });
      b.glb('pottedPlant', 6.2, 0, -4.2, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
      b.glb('tree-small', -6.0, 0, -4.2, { folder: 'props', targetW: 1.4, targetH: 2.6, targetD: 1.4 });
    },
  },

  // ============================================================ PEDIR AJUDA
  {
    id: 'pedir-ajuda', world: 5, name: 'Pedir ajuda', icon: '🆘',
    intro: 'Quando a gente não consegue, pode pedir ajuda. Vamos treinar!',
    story: [
      { icon: '🧸', text: 'Às vezes eu não consigo sozinho.' },
      { icon: '🙋', text: 'Eu vou até um adulto e levanto a mão.' },
      { icon: '💬', text: 'Eu digo: preciso de ajuda, por favor.' },
      { icon: '🙏', text: 'Pedir ajuda é inteligente. Depois eu agradeço.' },
    ],
    sky: 0xddd6fe, floor: 0xd9a066, wall: 0xe9d5ff,
    steps: [
      { label: 'Perceber: eu não alcanço', icon: '🧸', say: '{nome}, o brinquedo está muito alto. Vá até a estante.', x: -4.5, z: -2.4, look: [-4.5, -4.2], action: 'ajuda1' },
      { label: 'Ir até a professora', icon: '🙋', say: 'Eu não alcanço. Vou pedir ajuda. Vá até a professora e levante a mão.', x: 1.0, z: 0.4, look: [3.5, -3.0], action: 'ajuda2' },
      { label: 'Dizer: preciso de ajuda', icon: '🆘', say: 'Chegue pertinho e diga: preciso de ajuda.', x: 3.4, z: -1.6, look: [3.5, -3.0], action: 'ajuda3' },
      { label: 'Agradecer', icon: '🙏', say: 'A professora pegou o brinquedo. Vá agradecer.', x: -4.5, z: -2.4, look: [-4.5, -4.2], action: 'ajuda4' },
    ],
    furnish: (b) => {
      b.glb('bookcaseOpen', -4.5, 0, -4.3, { targetW: 2.2, targetH: 3.4, targetD: 1.0, collide: true });
      const toy = b.pivot('toy', -4.5, 3.0, -3.9);
      toy.add(emojiSprite('🧸', 0.9));
      const teacher = b.npc('teacher', 'menina', 3.5, -3.0, 0, { top: 0x9333ea, pants: 0x1e3a8a, hair: 0x5c2d16 }, 'professora');
      const tag = labelSprite(famWord('professora'), '#ddd6fe', '#4c1d95');
      tag.position.set(0, 2.32, 0);
      teacher.add(tag);
      b.glb('desk', 0.5, 0, -3.8, { targetW: 1.6, targetH: 0.83, targetD: 0.9, collide: true });
      b.glb('rugRound', 0, 0, 0.8, { targetW: 4.6, targetH: 0.04, targetD: 4.6 });
      b.glb('pottedPlant', 6.2, 0, 3.6, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },
  // ============================================================ ONTEM, HOJE E AMANHÃ (dinâmica: usa o dia de verdade)
  {
    id: 'ontem-hoje-amanha', world: 2, name: 'Ontem, hoje e amanhã', icon: '🗓️',
    intro: 'Vamos ver o que aconteceu ontem, o que acontece hoje e o que vem amanhã.',
    story: [
      { icon: '⏪', text: 'Ontem é o dia que já passou.' },
      { icon: '📍', text: 'Hoje é o dia em que estou agora.' },
      { icon: '⏩', text: 'Amanhã é o dia que vem depois.' },
      { icon: '🌙', text: 'Quando eu durmo, o dia muda.' },
    ],
    sky: 0xbfdbfe, floor: 0xf1f5f9, tile: 0xe2e8f0, wall: 0xdbeafe,
    steps: [
      { label: 'Ontem foi {ontem}', icon: '⏪', say: '{nome}, vá até o quadro cinza: é o ontem.', x: -4, z: -2.3, look: [-4, -4.5], action: 'oha1' },
      { label: 'Hoje é {hoje}', icon: '📍', say: 'Agora, vá até o quadro amarelo: é o hoje.', x: 0, z: -2.3, look: [0, -4.5], action: 'oha2' },
      { label: 'Amanhã será {amanha}', icon: '⏩', say: 'Agora, vá até o quadro verde: é o amanhã.', x: 4, z: -2.3, look: [4, -4.5], action: 'oha3' },
      { label: 'Dormir e o dia muda', icon: '🌙', say: 'Venha para o meio da sala. Vamos ver o que acontece quando a gente dorme.', x: 0, z: 1.2, look: [0, -2], action: 'oha4' },
    ],
    furnish: (b) => {
      const defs: [string, number, number, string][] = [['ontem', -1, -4, '#cbd5e1'], ['hoje', 0, 0, '#fde047'], ['amanha', 1, 4, '#86efac']];
      const titles: Record<string, string> = { ontem: 'ONTEM', hoje: 'HOJE', amanha: 'AMANHÃ' };
      const colors: Record<string, number> = { ontem: 0xcbd5e1, hoje: 0xfde047, amanha: 0x86efac };
      for (const [id, off, x, bg] of defs) {
        const g = b.pivot(id, x, 0, -4.5);
        b.box(2.8, 2.8, 0.12, colors[id], 0, 0.5, 0, false, g);
        b.box(2.5, 0.8, 0.14, 0xffffff, 0, 2.1, 0.01, false, g);
        const t = labelSprite(titles[id], bg, '#1e293b');
        t.scale.set(2.3, 0.58, 1);
        t.position.set(0, 2.15, 0.12);
        const dn = labelSprite(dayName(off).toUpperCase(), '#ffffff', '#334155');
        dn.scale.set(2.4, 0.6, 1);
        dn.position.set(0, 1.35, 0.12);
        g.add(t, dn);
        const icons = planIcons(weekState.week, dayIndex(off));
        icons.forEach((e, i) => {
          const sp = emojiSprite(e, 0.85);
          sp.position.set((i - (icons.length - 1) / 2) * 0.85, 0.4, 0.12);
          g.add(sp);
        });
      }
      const moon = emojiSprite('🌙', 1.6);
      moon.position.set(6, 3.2, -4.6);
      b.group.add(moon);
      b.glb('rugRound', 0, 0, 1.4, { targetW: 4.4, targetH: 0.04, targetD: 4.4 });
    },
  },

  // ============================================================ AMIGOS DE TODOS OS JEITOS (inclusão)
  {
    id: 'amigos-todos-os-jeitos', world: 5, name: 'Amigos de todos os jeitos', icon: '🌈',
    intro: 'Vamos conhecer amigos de todos os jeitos. Todo mundo pode brincar junto!',
    story: [
      { icon: '♿', text: 'Alguns amigos usam cadeira de rodas. Eu vou devagar para a gente ir juntos.' },
      { icon: '🤟', text: 'Alguns amigos são surdos e conversam em Libras, com as mãos.' },
      { icon: '🎧', text: 'Alguns amigos se incomodam com barulho. Eu falo baixinho.' },
      { icon: '🌈', text: 'Todos somos diferentes, e todos brincam juntos.' },
    ],
    sky: 0xfef9c3, floor: 0xd9a066, wall: 0xfce7f3,
    steps: [
      { label: 'Brincar com o Léo', icon: '♿', say: '{nome}, vá até o Léo. Ele usa cadeira de rodas.', x: -4.5, z: 0.6, look: [-4.5, -1.2], action: 'incl1' },
      { label: 'Dizer oi em Libras', icon: '🤟', say: 'Agora, vá até a Maya. Ela é surda e conversa em Libras.', x: -1.5, z: 0.6, look: [-1.5, -1.2], action: 'incl2' },
      { label: 'Falar baixinho', icon: '🎧', say: 'Agora, vá até o Davi. Ele usa abafador de barulho.', x: 1.5, z: 0.6, look: [1.5, -1.2], action: 'incl3' },
      { label: 'Todos juntos', icon: '🌈', say: 'Venha para o meio. Agora todos brincam juntos!', x: 0, z: 2.8, look: [0, -1.2], action: 'incl4' },
    ],
    furnish: (b) => {
      const friend = (id: string, emoji: string, badge: string, name: string, x: number, bg: string) => {
        const g = b.pivot(id, x, 0, -1.2);
        const sp = emojiSprite(emoji, 2.1);
        sp.position.y = 1.2;
        const bd = emojiSprite(badge, 0.8);
        bd.position.set(0.85, 2.3, 0);
        const tag = labelSprite(name, bg, '#334155');
        tag.position.set(0, 2.55, 0);
        g.add(sp, bd, tag);
      };
      friend('fA', '🧑‍🦽', '♿', 'Léo', -4.5, '#bae6fd');
      friend('fB', '🧏', '🤟', 'Maya', -1.5, '#fbcfe8');
      friend('fC', '🧒', '🎧', 'Davi', 1.5, '#bbf7d0');
      friend('fD', '🧑‍🦯', '🦯', 'Bia', 4.5, '#fde68a');
      const inf = labelSprite('♾️ 🌈 🌻', '#ffffff', '#6d28d9');
      inf.scale.set(3, 0.75, 1);
      inf.position.set(0, 3.6, -4.6);
      b.group.add(inf);
      b.glb('rugRound', 0, 0, 1.2, { targetW: 8.0, targetH: 0.04, targetD: 5.0 });
      b.glb('pottedPlant', 6.2, 0, -4.2, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
      b.glb('pottedPlant', -6.2, 0, -4.2, { targetW: 0.9, targetH: 1.3, targetD: 0.9, collide: true });
    },
  },
];
