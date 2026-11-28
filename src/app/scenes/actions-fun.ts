import * as THREE from 'three';
import type { Sfx } from '../core/audio.service';
import { Action, ActionCtx, V, ease, seg, lerp, fly, rnd, drop } from './action-kit';
import { emojiSprite } from './fx';

type P3 = [number, number, number];

/** Descrição simples de uma atividade (a maioria das etapas das fases novas) */
interface Spec {
  d: number; // duração em segundos
  say?: string;
  sayAt?: number;
  say2?: string; // segunda fala (resposta de quem está junto)
  say2At?: number;
  pulse?: string[]; // objetos que "pulsam" para chamar a atenção
  dance?: boolean; // a criança dança (balança e pula)
  swap?: { prop: string; emoji: string; at: number; size?: number }[]; // troca a carinha de um personagem
  breathe?: string; // objeto que enche e esvazia devagar (respiração guiada)
  sfx?: Sfx;
  sfxEvery?: number;
  sfxFrom?: number;
  sfxTo?: number;
  emojis?: string[];
  emojiEvery?: number;
  reach?: string; // a mão direita segue este objeto
  lean?: number;
  fly?: { prop: string; to: P3; from?: number; until?: number; arc?: number; hideAtEnd?: boolean }[];
  show?: [string, number][]; // [objeto, momento 0..1] aparece (com brilho)
  hide?: [string, number][];
  wiggle?: { prop: string; amp?: number; speed?: number }[];
  grow?: { prop: string; from: number; to: number; t0?: number; t1?: number }[];
  water?: P3; // jato de água
  sparkle?: number;
  confetti?: number;
  endPop?: string;
  sit?: { x: number; z: number; yaw: number; stand: [number, number] };
}

function activity(s: Spec): Action {
  return {
    duration: s.d,
    ownsMove: !!s.sit,
    start(c) {
      c.state.start = c.root.position.clone();
      const from: Record<string, THREE.Vector3> = {};
      for (const f of s.fly ?? []) {
        const o = c.props[f.prop];
        if (o) from[f.prop] = o.position.clone();
      }
      c.state.from = from;
      if (s.water) c.audio.water(true);
    },
    update(c, p, dt) {
      if (s.say && p >= (s.sayAt ?? 0.08)) c.once('say', () => c.say(s.say!));
      if (s.say2 && p >= (s.say2At ?? 0.6)) c.once('say2', () => c.say(s.say2!));
      for (const name of s.pulse ?? []) {
        const o = c.props[name];
        if (o) o.scale.setScalar(1 + 0.12 * Math.abs(Math.sin(c.time * 4)));
      }
      for (const sw of s.swap ?? []) {
        const o = c.props[sw.prop];
        if (o && p >= sw.at)
          c.once('swap' + sw.prop, () => {
            [...o.children].forEach((ch) => {
              o.remove(ch);
              const sp = ch as THREE.Sprite;
              sp.material?.map?.dispose();
              sp.material?.dispose();
            });
            o.add(emojiSprite(sw.emoji, sw.size ?? 1.0));
            c.audio.sfx('sparkle');
          });
      }
      if (s.breathe) {
        const o = c.props[s.breathe];
        if (o) o.scale.setScalar(1 + 0.55 * (0.5 - 0.5 * Math.cos((c.time / 4.6) * Math.PI * 2)));
      }
      if (s.dance) {
        c.pose.sway = Math.sin(c.time * 6) * 0.14;
        c.pose.y = Math.abs(Math.sin(c.time * 6)) * 0.08;
        c.root.rotation.y = c.faceYaw + Math.sin(c.time * 3) * 0.6;
      }

      if (s.sit) {
        const seat = V(s.sit.x, -0.36, s.sit.z);
        if (p < 0.12) {
          const k = ease(seg(p, 0, 0.12));
          c.root.position.lerpVectors(c.state.start, seat, k);
          c.root.rotation.y = lerp(c.faceYaw, s.sit.yaw, k);
          c.moving = true;
        } else if (p < 0.88) {
          c.moving = false;
          c.root.position.copy(seat);
          c.root.rotation.y = s.sit.yaw;
          c.setAnim('sit');
          c.pose.lean = s.lean ?? 0;
        } else {
          c.setAnim(undefined);
          c.pose.lean = 0;
          const k = ease(seg(p, 0.88, 1));
          c.root.position.lerpVectors(seat, V(s.sit.stand[0], 0, s.sit.stand[1]), k);
          c.moving = p < 0.98;
        }
      } else {
        c.pose.lean = (s.lean ?? 0.12) * Math.sin(Math.PI * seg(p, 0.1, 0.9));
      }

      for (const f of s.fly ?? []) {
        const o = c.props[f.prop];
        const from = (c.state.from as Record<string, THREE.Vector3>)[f.prop];
        if (!o || !from) continue;
        fly(o, from, V(...f.to), ease(seg(p, f.from ?? 0.2, f.until ?? 0.7)), f.arc ?? 0.6);
      }
      for (const [name, at] of s.show ?? []) {
        const o = c.props[name];
        if (o && p >= at && !o.visible)
          c.once('show' + name, () => {
            o.visible = true;
            c.audio.sfx('sparkle');
            c.fx.sparkle(o.getWorldPosition(new THREE.Vector3()).add(V(0, 1.0, 0)), 18);
          });
      }
      for (const [name, at] of s.hide ?? []) {
        const o = c.props[name];
        if (o && p >= at) o.visible = false;
      }
      for (const w of s.wiggle ?? []) {
        const o = c.props[w.prop];
        if (o) o.rotation.z = Math.sin(c.time * (w.speed ?? 8)) * (w.amp ?? 0.15) * Math.sin(Math.PI * seg(p, 0.05, 0.95));
      }
      for (const g of s.grow ?? []) {
        const o = c.props[g.prop];
        if (o) o.scale.setScalar(Math.max(0.001, lerp(g.from, g.to, ease(seg(p, g.t0 ?? 0.15, g.t1 ?? 0.85)))));
      }
      if (s.reach && p > 0.05 && p < 0.7) {
        const o = c.props[s.reach];
        if (o) c.reach('r', o.getWorldPosition(new THREE.Vector3()), ease(seg(p, 0.05, 0.2)));
      }
      if (s.sfx && p >= (s.sfxFrom ?? 0.15) && p <= (s.sfxTo ?? 0.85)) c.every('sfx', dt, s.sfxEvery ?? 0.6, () => c.audio.sfx(s.sfx!));
      if (s.emojis && p > 0.1 && p < 0.92) {
        const list = s.emojis;
        c.every('em', dt, s.emojiEvery ?? 1.1, () => {
          c.state.emi = ((c.state.emi as number | undefined) ?? -1) + 1;
          c.fx.popup(list[c.state.emi % list.length], c.at(rnd() * 0.5, 1.25, 0.2), 1.5, 0.8);
        });
      }
      if (s.water && p > 0.1 && p < 0.9) {
        const w = s.water;
        c.every('w', dt, 0.03, () => drop(c, w[0] + rnd() * 0.05, w[1], w[2] + rnd() * 0.05, rnd() * 0.3, 0, rnd() * 0.3, 0.5));
      }
      if (s.sparkle !== undefined && p >= s.sparkle)
        c.once('sp', () => {
          c.fx.sparkle(c.at(0, 1.1, 0.3), 22);
          c.audio.sfx('sparkle');
        });
      if (s.confetti !== undefined && p >= s.confetti)
        c.once('cf', () => {
          c.fx.confetti(c.root.position.x, 1.8, c.root.position.z, 60);
          c.audio.sfx('fanfare');
        });
      if (s.endPop && p > 0.92) c.once('endpop', () => c.fx.popup(s.endPop!, c.at(0, 1.4, 0.1), 1.8, 1.1));
    },
    end(c) {
      if (s.water) c.audio.water(false);
      for (const f of s.fly ?? []) {
        const o = c.props[f.prop];
        if (!o) continue;
        o.position.set(...f.to);
        if (f.hideAtEnd) o.visible = false;
      }
      for (const [name] of s.show ?? []) if (c.props[name]) c.props[name].visible = true;
      for (const [name] of s.hide ?? []) if (c.props[name]) c.props[name].visible = false;
      for (const w of s.wiggle ?? []) if (c.props[w.prop]) c.props[w.prop].rotation.z = 0;
      for (const name of s.pulse ?? []) if (c.props[name]) c.props[name].scale.setScalar(1);
      if (s.breathe && c.props[s.breathe]) c.props[s.breathe].scale.setScalar(1);
      if (s.dance) c.root.rotation.y = c.faceYaw;
      for (const g of s.grow ?? []) if (c.props[g.prop]) c.props[g.prop].scale.setScalar(Math.max(0.001, g.to));
      if (s.sit) {
        c.setAnim(undefined);
        c.root.position.set(s.sit.stand[0], 0, s.sit.stand[1]);
      }
    },
  };
}

/** Passa a criança até um ponto, mostra uma mensagem e um emoji (usado nos obstáculos) */
const checkpoint = (say: string, emoji: string, d = 2.6): Action =>
  activity({ d, say, emojis: [emoji], emojiEvery: 0.8, sparkle: 0.3, endPop: '✅', lean: 0 });

/** História contada por alguém (mamãe ou vovó) com a criança sentada */
const storyAction = (who: string, seat: { x: number; z: number; yaw: number; stand: [number, number] }): Action => ({
  duration: 3,
  ownsMove: true,
  hold: (c) => c.time > 2.6 && !c.storyDone(),
  start(c) {
    c.state.start = c.root.position.clone();
  },
  update(c, p) {
    const s = V(seat.x, -0.36, seat.z);
    const k = ease(seg(p, 0, 0.7));
    c.root.position.lerpVectors(c.state.start, s, k);
    c.root.rotation.y = lerp(c.faceYaw, seat.yaw, k);
    c.moving = p < 0.7;
    if (p >= 0.7) c.setAnim('sit');
    if (p >= 0.85) c.once('story', () => c.openStory(who));
  },
  end(c) {
    c.setAnim(undefined);
    c.root.position.set(seat.stand[0], 0, seat.stand[1]);
  },
});

/** Entra no carro (cinto!) e o carro vai embora */
const boardCar: Action = {
  duration: 7,
  ownsMove: true,
  start(c) {
    c.state.start = c.root.position.clone();
  },
  update(c, p) {
    const t = c.time;
    const car = c.props['car'];
    const kCar = ease(seg(t, 0, 1.6));
    car.position.x = lerp(30, 5.6, kCar);
    const k = ease(seg(t, 1.8, 3.2));
    c.root.position.lerpVectors(c.state.start, V(5.0, 0, 0.9), k);
    c.root.rotation.y = lerp(c.faceYaw, Math.PI / 2, k);
    c.moving = t > 1.8 && t < 3.2;
    if (t >= 3.4)
      c.once('in', () => {
        c.setVisible(false);
        c.audio.sfx('close');
        c.say('Cinto de segurança. Clique!');
        c.fx.popup('🔒', V(5.6, 2.4, 0.9), 1.6, 1.0);
      });
    if (t >= 4.4) {
      c.once('go', () => c.audio.sfx('honk'));
      car.position.x = 5.6 - 40 * Math.pow(seg(t, 4.4, 7), 2);
    }
    void p;
  },
  end(c) {
    c.setVisible(false);
  },
};

export const FUN_ACTIONS: Record<string, Action> = {
  // ================================================================ LANCHE DA TARDE
  lanche1: activity({ d: 4.5, water: [-3.5, 1.25, -3.75], sfx: 'scrub', sfxEvery: 0.5, emojis: ['🧼', '🫧'], lean: 0.25, sparkle: 0.9, endPop: '🧼' }),
  lanche2: activity({ d: 4, reach: 'juice', sfx: 'open', sfxFrom: 0.02, sfxTo: 0.1, fly: [{ prop: 'juice', to: [0.5, 1.0, -0.2], from: 0.3, until: 0.8 }], emojis: ['🥛'], endPop: '🥛', lean: 0.2 }),
  lanche3: activity({ d: 6.5, say: 'Nham, nham, nham! Esse bolo está tão bom que até a colher quer mais!', sfx: 'munch', sfxEvery: 0.7, sfxFrom: 0.2, sfxTo: 0.85, grow: [{ prop: 'cake', from: 1, to: 0.3, t0: 0.2, t1: 0.85 }], emojis: ['😋', '🍰'], endPop: '😋', lean: 0.2 }),
  lanche4: activity({ d: 5, say: 'Obrigado pelo lanche!', fly: [{ prop: 'juice', to: [-3.5, 1.1, -3.9], from: 0.3, until: 0.8 }], emojis: ['🙏', '💛'], endPop: '💛' }),

  // ================================================================ LIÇÃO DE CASA
  licao1: activity({ d: 3.8, reach: 'notebook', fly: [{ prop: 'notebook', to: [0, 0.88, 0.8], from: 0.3, until: 0.85 }], sfx: 'whoosh', sfxFrom: 0.2, sfxTo: 0.3, emojis: ['📓'], lean: 0.2 }),
  licao2: activity({ d: 9, sit: { x: 0, z: 1.54, yaw: Math.PI, stand: [0, 2.4] }, lean: 0.22, sfx: 'scrub', sfxEvery: 0.28, emojis: ['✏️', '🔢', '🔤', '⭐'], emojiEvery: 1.3, sparkle: 0.93, endPop: '📝' }),
  licao3: activity({ d: 4.6, say: 'Mamãe, pode me ajudar?', emojis: ['🙋', '💬'], sparkle: 0.5, endPop: '✅', lean: 0 }),
  licao4: activity({ d: 4, fly: [{ prop: 'notebook', to: [5, 0.7, 2.8], from: 0.2, until: 0.75, arc: 1.0, hideAtEnd: true }], sfx: 'pop', sfxFrom: 0.75, sfxTo: 0.8, emojis: ['🎒'], endPop: '🎒', lean: 0.25 }),

  // ================================================================ JANTAR
  jantar1: activity({ d: 4.5, fly: [{ prop: 'plates', to: [1.5, 1.05, -0.5], from: 0.25, until: 0.85, arc: 1.0 }], sfx: 'pop', sfxFrom: 0.85, sfxTo: 0.9, emojis: ['🍽️'], endPop: '🍽️' }),
  jantar2: activity({ d: 4.5, say: 'Pessoal, vamos jantar!', show: [['mom', 0.45], ['dad', 0.55]], emojis: ['📣', '👨‍👩‍👧'], lean: 0 }),
  jantar3: activity({ d: 8.5, say: 'Hmm! Que cheirinho gostoso. Nham nham!', sit: { x: -0.48, z: -0.5, yaw: Math.PI / 2, stand: [-0.45, 0.6] }, lean: 0.12, sfx: 'munch', sfxEvery: 0.8, sfxFrom: 0.2, sfxTo: 0.8, grow: [{ prop: 'meal', from: 1, to: 0.25, t0: 0.2, t1: 0.82 }], emojis: ['😋', '💬', '🍽️'], endPop: '😋' }),
  jantar4: activity({ d: 5, say: 'Obrigado! Estava delicioso.', fly: [{ prop: 'plates', to: [3.5, 1.1, -3.9], from: 0.3, until: 0.85, arc: 1.0 }], emojis: ['🙏', '💛'], endPop: '💛' }),

  // ================================================================ PADARIA
  padaria1: activity({ d: 4, say: 'Tire a senha e espere a sua vez.', fly: [{ prop: 'ticket', to: [-3.0, 1.4, -2.3], from: 0.3, until: 0.8, arc: 0.4 }], emojis: ['🎟️'], endPop: '🎟️' }),
  padaria2: activity({ d: 6.5, say: 'Esperar a vez é difícil, mas logo chega a sua.', emojis: ['⏳', '🔢', '😌'], emojiEvery: 1.5, sfx: 'chime', sfxFrom: 0.8, sfxTo: 0.9, lean: 0 }),
  padaria3: activity({ d: 4, say: 'Hmm, que pão quentinho e cheiroso!', reach: 'bread', fly: [{ prop: 'bread', to: [2.0, 1.15, -2.2], from: 0.3, until: 0.8 }], emojis: ['🥖'], endPop: '🥖' }),
  padaria4: activity({ d: 5, say: 'Aqui está. Obrigado!', fly: [{ prop: 'coins', to: [0.6, 1.05, -3.2], from: 0.2, until: 0.6, arc: 0.8 }], show: [['coins', 0.01]], emojis: ['🪙', '👋'], sparkle: 0.7, endPop: '🥖' }),

  // ================================================================ CABELEIREIRO
  cabelo1: activity({ d: 4.5, water: [-4.5, 1.25, -3.8], sfx: 'scrub', sfxEvery: 0.5, emojis: ['🫧', '💧'], lean: 0.2, endPop: '✨' }),
  cabelo2: activity({ d: 9, say: 'Fique paradinho. A tesoura faz barulhinho, mas não dói.', sit: { x: 1.5, z: -2.51, yaw: Math.PI, stand: [1.5, -1.0] }, show: [['cape', 0.2]], hide: [], sfx: 'scrub', sfxEvery: 0.35, sfxFrom: 0.3, sfxTo: 0.8, emojis: ['✂️', '😌'], emojiEvery: 1.6, endPop: '💇' }),
  cabelo3: activity({ d: 4.5, say: 'Uau! Agora você parece uma estrela de cinema!', sfx: 'giggle', sfxEvery: 9, sfxFrom: 0.3, emojis: ['😍', '✨'], sparkle: 0.4, endPop: '😍', lean: 0 }),
  cabelo4: activity({ d: 4.8, say: 'Obrigado!', fly: [{ prop: 'lolly', to: [3.0, 1.2, -1.0], from: 0.2, until: 0.65 }], emojis: ['🍭', '🙏'], endPop: '🍭' }),

  // ================================================================ FESTA
  festa1: activity({ d: 4.5, say: 'Dê o presente e diga parabéns!', reach: 'gift', fly: [{ prop: 'gift', to: [1.5, 1.1, -1.0], from: 0.25, until: 0.8, arc: 1.2 }], emojis: ['🎁', '🎉'], sparkle: 0.85, lean: 0.2 }),
  festa2: activity({ d: 7, sfx: 'chime', sfxEvery: 0.9, emojis: ['🎵', '🎶', '🎉'], emojiEvery: 0.9, wiggle: [{ prop: 'bl1' }, { prop: 'bl2', speed: 6 }, { prop: 'bl3', speed: 10 }], confetti: 0.7, lean: 0 }),
  festa3: activity({ d: 5.5, say: 'Cada um espera a sua vez de pegar o bolo. Vamos esperar com calma.', emojis: ['⏳', '😌', '🧍'], emojiEvery: 1.4, lean: 0 }),
  festa4: activity({ d: 6.5, say: 'Que delícia! Esse bolo é o melhor do mundo!', sfx: 'munch', sfxEvery: 0.7, sfxFrom: 0.2, sfxTo: 0.85, grow: [{ prop: 'cake', from: 1, to: 0.35, t0: 0.2, t1: 0.85 }], emojis: ['😋', '🎂'], endPop: '🎂', lean: 0.2 }),

  // ================================================================ BIBLIOTECA
  biblio1: activity({ d: 4.2, say: 'Na biblioteca a gente fala baixinho. Shhh.', emojis: ['🤫', '📚'], emojiEvery: 1.2, lean: 0 }),
  biblio2: activity({ d: 4, reach: 'libbook', fly: [{ prop: 'libbook', to: [0, 0.95, 0.4], from: 0.3, until: 0.85, arc: 1.0 }], emojis: ['📕'], endPop: '📕' }),
  biblio3: activity({ d: 9, sit: { x: 0, z: 1.59, yaw: Math.PI, stand: [0, 2.5] }, lean: 0.18, sfx: 'whoosh', sfxEvery: 1.8, sfxFrom: 0.2, sfxTo: 0.85, emojis: ['📖', '💡', '🌟'], emojiEvery: 1.8, endPop: '📖' }),
  biblio4: activity({ d: 4.5, say: 'Devolva o livro no lugar. Obrigado!', fly: [{ prop: 'libbook', to: [-4.6, 1.5, -3.7], from: 0.2, until: 0.75, arc: 1.0 }], emojis: ['📚', '🙏'], endPop: '✅' }),

  // ================================================================ CAMINHO DA TITIA
  cones: checkpoint('Muito bem! Você desviou dos cones.', '🚧'),
  dog: checkpoint('Passou pelo cachorrinho com calma. Muito bem!', '🐕'),
  waitSignal: {
    duration: 6.5,
    update(c, p, dt) {
      c.once('say', () => c.say('Pare na calçada e espere o sinal ficar verde.'));
      if (p > 0.1 && p < 0.9) c.every('em', dt, 1.4, () => c.fx.popup('🚦', c.at(0, 1.4, 0.2), 1.4, 0.9));
      if (p > 0.9) c.once('go', () => c.audio.sfx('chime'));
    },
    end(c) {
      const sg = c.props['signal'];
      if (sg) sg.userData['forceUntil'] = performance.now() / 1000 + 14;
    },
  },
  crossed: checkpoint('Você atravessou na faixa, com o sinal verde. Que cuidado!', '🦓', 3),
  ringBell: {
    duration: 6,
    update(c, p) {
      const door = c.props['tdoor'];
      const titia = c.props['titiaDoor'];
      c.reach('r', V(c.stand.x + 0.9, 1.2, -4.5), p < 0.4 ? ease(seg(p, 0.05, 0.2)) : 0);
      if (p > 0.2) c.once('bell', () => {
        c.audio.sfx('chime');
        c.fx.popup('🔔', c.at(0.3, 1.5, 0.2), 1.6, 1.0);
      });
      if (door) door.rotation.y = -1.5 * ease(seg(p, 0.5, 0.75));
      if (p > 0.55 && titia)
        c.once('tit', () => {
          titia.visible = true;
          c.audio.sfx('open');
          c.fx.sparkle(V(14.5, 1.3, -4.0), 24);
          c.say('Oi, {nome}! Que bom que você chegou!');
        });
      if (p > 0.85) c.once('ok', () => c.fx.popup('💛', c.at(0, 1.4, 0.1), 1.8, 1.1));
    },
  },

  // ================================================================ CASA DA TITIA
  titia1: activity({ d: 5, say: 'Oi, titia! Que saudade!', emojis: ['👋', '💛', '🤗'], emojiEvery: 1, sparkle: 0.6, endPop: '🤗', lean: 0 }),
  titia2: activity({ d: 4.5, say: 'Os sapatos ficam na sapateira.', reach: 'shoesT', fly: [{ prop: 'shoesT', to: [-6.2, 0.6, 2.0], from: 0.3, until: 0.85, arc: 0.8 }], lean: 0.35, emojis: ['👟'], endPop: '👟' }),
  titia3: activity({ d: 7, sfx: 'giggle', sfxEvery: 3.5, sfxFrom: 0.4, say: 'Vamos construir uma torre juntos? Um bloco de cada vez.', grow: [{ prop: 'tower', from: 0.05, to: 1, t0: 0.2, t1: 0.8 }], emojis: ['🧱', '😄', '🤝'], emojiEvery: 1.3, sparkle: 0.85, lean: 0.2 }),
  titia4: activity({ d: 6.5, say: 'Obrigado, titia! Está uma delícia.', sfx: 'munch', sfxEvery: 0.7, sfxFrom: 0.25, sfxTo: 0.85, grow: [{ prop: 'cake', from: 1, to: 0.3, t0: 0.25, t1: 0.85 }], emojis: ['😋', '💛'], endPop: '💛', lean: 0.2 }),
  titiaBye1: activity({ d: 5, say: 'Obrigada por tudo, titia! Eu adorei brincar com você.', emojis: ['🤗', '💛'], sparkle: 0.5, endPop: '💛', lean: 0 }),
  titiaBye2: activity({ d: 4, say: 'Calce os sapatos antes de ir embora.', fly: [{ prop: 'shoesT', to: [-1.5, 0.0, -0.2], from: 0.2, until: 0.6, arc: 0.5, hideAtEnd: true }], emojis: ['👟'], sparkle: 0.7, lean: 0.3 }),
  titiaBye3: activity({ d: 4.6, say: 'Tchau, titia! Até a próxima!', emojis: ['👋', '💛'], emojiEvery: 0.8, wiggle: [{ prop: 'titiaWave', amp: 0.3, speed: 9 }], lean: 0 }),
  boardCar,

  // ================================================================ CAMINHO DA VOVÓ
  logs: checkpoint('Muito bem! Você passou pelos troncos e pedras.', '🪵'),
  bridge: checkpoint('Atravessou a ponte com cuidado, pelo meio. Parabéns!', '🌉', 3),
  ducks: checkpoint('Os patinhos ficaram felizes. Você passou devagarzinho!', '🦆'),
  openGate: {
    duration: 4,
    update(c, p) {
      const g = c.props['gate'];
      c.reach('r', V(11.3, 1.0, -3.0), ease(seg(p, 0.05, 0.25)) * (p < 0.7 ? 1 : 0));
      if (p > 0.2) c.once('o', () => c.audio.sfx('open'));
      if (g) g.rotation.y = -1.6 * ease(seg(p, 0.25, 0.7));
      if (p > 0.7) {
        c.once('free', () => {
          if (g) g.userData['open'] = true;
          c.say('Não esqueça de fechar o portão depois.');
        });
      }
      if (p > 0.85) c.once('ok', () => c.fx.popup('🚪', c.at(0, 1.4, 0.1), 1.6, 1.0));
    },
  },
  knockVovo: {
    duration: 6,
    update(c, p, dt) {
      const door = c.props['vdoor'];
      const vovo = c.props['vovoDoor'];
      c.reach('r', V(c.stand.x + 0.5, 1.3, -4.5), p < 0.4 ? ease(seg(p, 0.05, 0.2)) : 0);
      if (p > 0.2 && p < 0.5) c.every('k', dt, 0.5, () => c.audio.sfx('close'));
      if (door) door.rotation.y = -1.5 * ease(seg(p, 0.5, 0.75));
      if (p > 0.55 && vovo)
        c.once('v', () => {
          vovo.visible = true;
          c.audio.sfx('open');
          c.fx.sparkle(V(c.stand.x + 0.3, 1.3, -4.0), 24);
          c.say('Oi, meu bem! A vovó estava esperando você!');
        });
      if (p > 0.85) c.once('ok', () => c.fx.popup('👵', c.at(0, 1.4, 0.1), 1.8, 1.1));
    },
  },

  // ================================================================ CASA DA VOVÓ
  vovo1: activity({ d: 5, say: 'Bênção, vovó!', emojis: ['🙏', '💛', '👵'], emojiEvery: 1.1, sparkle: 0.6, endPop: '💛', lean: 0.1 }),
  vovo2: activity({ d: 7, say: 'Misture, misture! Cuidado para a massa não pular na sua cara!', wiggle: [{ prop: 'spoon', amp: 0.5, speed: 7 }], sfx: 'scrub', sfxEvery: 0.3, emojis: ['🥣', '🥚', '🍰'], emojiEvery: 1.4, lean: 0.25 }),
  vovo3: activity({ d: 7, say: 'Agora o bolo vai ao forno. Vamos esperar o cheirinho.', fly: [{ prop: 'tray', to: [5.0, 1.0, -3.7], from: 0.1, until: 0.4, arc: 0.6 }], sfx: 'close', sfxFrom: 0.4, sfxTo: 0.45, emojis: ['⏰', '🔥', '👃'], emojiEvery: 1.3, lean: 0.1 }),
  vovo4: activity({ d: 6.5, say: 'Que delícia, vovó! Obrigado!', sfx: 'munch', sfxEvery: 0.7, sfxFrom: 0.25, sfxTo: 0.85, grow: [{ prop: 'cake', from: 1, to: 0.3, t0: 0.25, t1: 0.85 }], emojis: ['😋', '💛'], endPop: '💛', lean: 0.2 }),
  jardim1: activity({ d: 6, sfx: 'cluck', sfxEvery: 0.7, sfxFrom: 0.4, sfxTo: 0.9, say: 'Espalhe o milho para as galinhas.', fly: [{ prop: 'corn', to: [-3.0, 0.15, 0.5], from: 0.3, until: 0.7, arc: 0.8 }], wiggle: [{ prop: 'hen1', amp: 0.2, speed: 10 }, { prop: 'hen2', amp: 0.2, speed: 8 }], emojis: ['🌽', '🐔', '🐥'], emojiEvery: 1.2, lean: 0.3 }),
  jardim2: activity({ d: 5.5, say: 'Regue a horta com cuidado.', water: [5.0, 1.0, -1.6], sfx: 'scrub', sfxEvery: 0.5, grow: [{ prop: 'sprout', from: 0.4, to: 1, t0: 0.3, t1: 0.9 }], emojis: ['💧', '🥕', '🌱'], emojiEvery: 1.2, lean: 0.2 }),
  jardim3: activity({ d: 5, say: 'Que fruta bonita! Pegue com as duas mãos.', fly: [{ prop: 'fruit', to: [-6.8, 0.9, 3.0], from: 0.25, until: 0.75, arc: 0.5 }], emojis: ['🍎', '😋'], sparkle: 0.8, lean: 0.1 }),
  // ================================================================ ESCOLA: PROFESSORA
  bomDiaProf: activity({ d: 5, say: 'Bom dia, professora!', say2: 'Bom dia, {nome}! Que bom ver você aqui!', say2At: 0.45, wiggle: [{ prop: 'teacher', amp: 0.12, speed: 7 }], emojis: ['👋', '☀️', '🍎'], emojiEvery: 1.1, sparkle: 0.55, endPop: '😊', lean: 0 }),

  // ================================================================ OS DIAS DA SEMANA
  dias1: activity({ d: 12, say: 'De segunda-feira até sexta-feira a gente vai para a escola. Lá a professora ensina coisas legais e a gente encontra os amigos. São cinco dias de escola.', pulse: ['d1', 'd2', 'd3', 'd4', 'd5'], emojis: ['🏫', '📚', '🧑‍🏫', '🎒'], emojiEvery: 1.6, lean: 0, sparkle: 0.9 }),
  dias2: activity({ d: 13, say: 'No sábado a escola está fechada. Não tem aula. A professora e todo mundo que trabalha na escola descansam em casa com a família. Você também pode descansar e brincar.', pulse: ['d6'], emojis: ['😌', '🏠', '🧸'], emojiEvery: 1.8, lean: 0, sparkle: 0.9 }),
  dias3: activity({ d: 12, say: 'No domingo também não tem aula. É dia de descansar, comer com a família e visitar a vovó e a titia. São dois dias de descanso.', pulse: ['d7'], emojis: ['🏠', '👨‍👩‍👧', '💛'], emojiEvery: 1.6, lean: 0, sparkle: 0.9 }),
  dias4: activity({ d: 12, say: 'Depois do domingo vem a segunda-feira, e a escola abre de novo. A rotina volta. Assim é toda semana: cinco dias de escola e dois dias de descanso.', pulse: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'], emojis: ['🔁', '📅', '🏫'], emojiEvery: 1.6, lean: 0, confetti: 0.85 }),

  // ================================================================ SÁBADO E DOMINGO
  fds1: activity({ d: 8, say2: 'Sem despertador! Hoje o sono pode ser longo e gostoso.', say2At: 0.4, show: [['noClock', 0.3]], emojis: ['😴', '☀️', '🚫'], emojiEvery: 1.4, sparkle: 0.8, lean: 0.1 }),
  fds2: activity({ d: 8, sfx: 'munch', sfxEvery: 0.8, sfxFrom: 0.25, sfxTo: 0.85, say: 'Sem pressa para ir à escola. Hmm, panquecas!', grow: [{ prop: 'cake', from: 1, to: 0.3, t0: 0.25, t1: 0.85 }], emojis: ['🥞', '😋', '🥛'], emojiEvery: 1.4, endPop: '😋', lean: 0.2 }),
  fds3: activity({ d: 8, say: 'No fim de semana a gente brinca, passeia e visita a família. Olha a pipa voando!', reach: 'kite', fly: [{ prop: 'kite', to: [-1.5, 3.4, 2.6], from: 0.25, until: 0.9, arc: 1.2 }], sfx: 'whoosh', sfxEvery: 1.6, sfxFrom: 0.3, sfxTo: 0.8, emojis: ['🪁', '⚽', '🎨'], emojiEvery: 1.3, confetti: 0.9, lean: 0.1 }),
  fds4: activity({ d: 11, say: 'Domingo à noite a gente prepara tudo. Amanhã é segunda-feira e tem escola: uniforme separado e mochila pronta!', pulse: ['uniform'], fly: [{ prop: 'notebook', to: [5, 0.7, 2.8], from: 0.35, until: 0.75, arc: 1.0, hideAtEnd: true }], emojis: ['📅', '🎒', '👕', '😴'], emojiEvery: 1.5, sparkle: 0.85, endPop: '✅', lean: 0.2 }),

  // ================================================================ BRINCANDO COM A TITIA
  tb1: activity({ d: 9, say: 'Vamos dançar! Balance o corpo devagar, e depois mais rápido!', dance: true, wiggle: [{ prop: 'titia', amp: 0.22, speed: 7 }], sfx: 'chime', sfxEvery: 0.55, emojis: ['🎵', '💃', '🕺', '🎶'], emojiEvery: 0.9, confetti: 0.75, lean: 0 }),
  tb2: activity({ d: 9, sit: { x: -3.5, z: 1.54, yaw: Math.PI, stand: [-3.5, 2.4] }, say: 'Vou desenhar um arco-íris com uma casinha e um sol!', show: [['drawing', 0.55]], sfx: 'scrub', sfxEvery: 0.28, emojis: ['🖍️', '🌈', '🏠', '☀️'], emojiEvery: 1.4, sparkle: 0.92, lean: 0.2 }),
  tb3: activity({ d: 6, say: 'Sorria! Diga xis!', say2: 'Que foto linda! Ficamos lindos!', say2At: 0.7, sfx: 'giggle', sfxEvery: 2.5, sfxFrom: 0.3, emojis: ['😁', '🤳'], emojiEvery: 1.2, wiggle: [{ prop: 'titia', amp: 0.1, speed: 6 }], sparkle: 0.55, endPop: '📸', lean: 0 }),
  tb4: activity({ d: 7, say: 'Titia, eu fiz este desenho para você!', say2: 'Que lindo! Vou colocar na geladeira!', say2At: 0.5, fly: [{ prop: 'drawing', to: [2.2, 1.3, -0.3], from: 0.2, until: 0.55, arc: 0.8 }], wiggle: [{ prop: 'titia', amp: 0.25, speed: 9 }], emojis: ['🎁', '💛', '🥰'], emojiEvery: 1.1, confetti: 0.8, endPop: '💛', lean: 0.1 }),

  // ================================================================ TARDE COM A VOVÓ
  vt1: activity({ d: 9, say: 'Passe a lã por cima, puxe por baixo... um ponto de cada vez, bem devagarinho.', say2: 'Isso, meu bem! Você aprende rapidinho!', say2At: 0.55, reach: 'yarn', wiggle: [{ prop: 'yarn', amp: 0.4, speed: 5 }], sfx: 'scrub', sfxEvery: 0.9, emojis: ['🧶', '🧣', '🪡'], emojiEvery: 1.5, sparkle: 0.9, lean: 0.25 }),
  vt2: activity({ d: 11, say: 'No jogo da memória cada um joga na sua vez. Primeiro a vovó... agora é a sua vez!', say2: 'Acertou! Muito bem, {nome}!', say2At: 0.7, wiggle: [{ prop: 'card1', amp: 0.4, speed: 6 }, { prop: 'card4', amp: 0.4, speed: 7 }], emojis: ['🃏', '🤔', '🎉'], emojiEvery: 1.6, sfx: 'chime', sfxFrom: 0.7, sfxTo: 0.8, sparkle: 0.72, lean: 0.15 }),
  vt4: activity({ d: 6, say: 'Vovó, eu te amo! Obrigado pela tarde.', say2: 'Eu também amo você, meu bem!', say2At: 0.5, wiggle: [{ prop: 'vovo', amp: 0.18, speed: 8 }], emojis: ['🤗', '💛', '😘'], emojiEvery: 0.9, sparkle: 0.5, confetti: 0.8, endPop: '💛', lean: 0 }),
  vovoStorySofa: storyAction('vovó', { x: -3.0, z: -3.85, yaw: 0, stand: [-3.0, -2.6] }),
  // ================================================================ SENTIMENTOS
  sent1: activity({ d: 10, say: 'O seu amigo está triste. Quando alguém está triste, a boca fica para baixo e os olhos ficam molhadinhos.', pulse: ['face'], emojis: ['😢', '👀', '💙'], emojiEvery: 1.8, lean: 0 }),
  sent2: activity({ d: 9, say: 'Oi, você está triste? Quer um abraço?', say2: 'Quero, sim! Obrigado! Agora eu estou melhor.', say2At: 0.55, swap: [{ prop: 'face', emoji: '😊', at: 0.6, size: 1.0 }], emojis: ['🤗', '💛'], emojiEvery: 1.2, sparkle: 0.7, wiggle: [{ prop: 'amigo', amp: 0.12, speed: 7 }], lean: 0.1 }),
  sent3: activity({ d: 14, say: 'E você, como se sente? Pode ser feliz, triste, bravo ou com medo. Todos os sentimentos são normais, e a gente sempre pode pedir ajuda.', pulse: ['f1', 'f2', 'f3', 'f4'], emojis: ['😀', '😢', '😠', '😨'], emojiEvery: 1.6, lean: 0, sparkle: 0.9 }),
  sent4: activity({ d: 16, say: 'Cheira a flor, devagar... e sopra a pena, devagarinho. Mais uma vez.', breathe: 'breath', emojis: ['🌸', '🪶', '🌸', '🪶'], emojiEvery: 2.3, lean: 0, sparkle: 0.92, endPop: '😌' }),

  // ================================================================ BRINCAR COM UM AMIGO
  brin1: activity({ d: 6, say: 'Oi! Eu me chamo {nome}.', say2: 'Oi! Que legal te ver!', say2At: 0.5, emojis: ['👋', '😊'], emojiEvery: 1.1, wiggle: [{ prop: 'friend', amp: 0.14, speed: 7 }], sparkle: 0.6, lean: 0 }),
  brin2: activity({ d: 7, say: 'Posso brincar com você?', say2: 'Pode sim! Vamos brincar!', say2At: 0.5, emojis: ['🙋', '💬', '🤝'], emojiEvery: 1.3, wiggle: [{ prop: 'friend', amp: 0.2, speed: 9 }], sparkle: 0.7, endPop: '🤝', lean: 0 }),
  brin3: activity({ d: 12, say: 'A amiga vai primeiro no balanço. Eu espero a minha vez. Esperar é difícil, mas logo chega.', say2: 'Agora é a minha vez!', say2At: 0.7, wiggle: [{ prop: 'swing', amp: 0.18, speed: 3.2 }, { prop: 'friend', amp: 0.08, speed: 3.2 }], emojis: ['⏳', '😌', '1️⃣', '2️⃣'], emojiEvery: 2.4, sfx: 'chime', sfxFrom: 0.68, sfxTo: 0.72, lean: 0 }),
  brin4: activity({ d: 9, say: 'Vamos dividir a bola. Toma, é a sua vez!', say2: 'Obrigada por brincar comigo!', say2At: 0.6, fly: [{ prop: 'ball', to: [-3.0, 1.0, 0.5], from: 0.2, until: 0.55, arc: 1.4 }], wiggle: [{ prop: 'friend', amp: 0.2, speed: 8 }], emojis: ['⚽', '🤝', '💛'], emojiEvery: 1.4, confetti: 0.75, endPop: '💛', lean: 0.1 }),

  // ================================================================ PEDIR AJUDA
  ajuda1: activity({ d: 8, say: 'O brinquedo está muito alto. Eu não alcanço. Posso pedir ajuda!', reach: 'toy', pulse: ['toy'], emojis: ['🧸', '😕', '💡'], emojiEvery: 1.8, lean: 0.1 }),
  ajuda2: activity({ d: 5, say: 'Vou até a professora e levanto a mão.', emojis: ['🙋', '🧑‍🏫'], emojiEvery: 1.2, wiggle: [{ prop: 'teacher', amp: 0.08, speed: 6 }], lean: 0 }),
  ajuda3: activity({ d: 9, say: 'Professora, eu preciso de ajuda, por favor.', say2: 'Claro! Obrigada por pedir ajuda. Vamos lá!', say2At: 0.55, emojis: ['🆘', '🙏', '💬'], emojiEvery: 1.4, wiggle: [{ prop: 'teacher', amp: 0.18, speed: 8 }], sparkle: 0.7, lean: 0 }),
  ajuda4: activity({ d: 9, say: 'Obrigado pela ajuda!', say2: 'Pedir ajuda é uma coisa muito inteligente!', say2At: 0.5, fly: [{ prop: 'toy', to: [-4.5, 1.2, -2.0], from: 0.2, until: 0.6, arc: 0.8 }], emojis: ['🧸', '🙏', '🌟'], emojiEvery: 1.3, confetti: 0.75, endPop: '🌟', lean: 0.1 }),
  // ================================================================ ONTEM, HOJE E AMANHÃ
  oha1: activity({ d: 13, say: 'Ontem foi {ontem}. {plano-1}. Ontem já passou: a gente não volta nele, mas pode lembrar.', pulse: ['ontem'], emojis: ['⏪', '🌙', '💭'], emojiEvery: 2, lean: 0 }),
  oha2: activity({ d: 13, say: 'Hoje é {hoje}. {plano0}. Hoje é o dia em que a gente está agora.', pulse: ['hoje'], emojis: ['☀️', '📍', '😀'], emojiEvery: 2, lean: 0, sparkle: 0.9 }),
  oha3: activity({ d: 14, say: 'Amanhã vai ser {amanha}. {plano1}. Amanhã ainda não chegou: primeiro vem a noite, e a gente dorme.', pulse: ['amanha'], emojis: ['⏩', '🌅', '🗓️'], emojiEvery: 2, lean: 0, sparkle: 0.9 }),
  oha4: activity({ d: 13, say: 'Quando a gente dorme, o dia muda. O amanhã vira hoje, e o hoje vira ontem. E assim os dias vão passando.', pulse: ['ontem', 'hoje', 'amanha'], emojis: ['🌙', '😴', '☀️', '🔁'], emojiEvery: 2.2, confetti: 0.88, lean: 0 }),

  // ================================================================ AMIGOS DE TODOS OS JEITOS
  incl1: activity({ d: 9, say: 'Oi, Léo! Quer brincar com a gente? Eu vou devagar, para a gente ir juntos.', say2: 'Oi! Quero sim!', say2At: 0.55, wiggle: [{ prop: 'fA', amp: 0.1, speed: 6 }], emojis: ['👋', '♿', '🤝'], emojiEvery: 1.4, sparkle: 0.7, lean: 0 }),
  incl2: activity({ d: 13, say: 'A Maya é surda e conversa em Libras, com as mãos. Para dizer oi, a gente levanta a mão aberta e balança. Oi, Maya!', say2: 'A Maya responde oi com as mãos!', say2At: 0.7, wiggle: [{ prop: 'fB', amp: 0.16, speed: 8 }], emojis: ['🤟', '👋', '👀'], emojiEvery: 1.6, sparkle: 0.75, lean: 0 }),
  incl3: activity({ d: 13, say: 'O Davi usa abafador, porque barulho alto incomoda. Eu falo baixinho. E tudo bem ele querer um cantinho quieto.', wiggle: [{ prop: 'fC', amp: 0.08, speed: 5 }], emojis: ['🎧', '🤫', '💙'], emojiEvery: 1.8, sparkle: 0.8, lean: 0 }),
  incl4: activity({ d: 11, say: 'Agora todos juntos! Cada um brinca do seu jeito, e todos são bem-vindos.', wiggle: [{ prop: 'fA', amp: 0.14, speed: 7 }, { prop: 'fB', amp: 0.14, speed: 8 }, { prop: 'fC', amp: 0.14, speed: 9 }, { prop: 'fD', amp: 0.14, speed: 6 }], emojis: ['🌈', '♾️', '🤝', '🌻'], emojiEvery: 1.2, confetti: 0.5, endPop: '🌈', lean: 0 }),
  vovoStory: storyAction('vovó', { x: 0.4, z: 2.6, yaw: Math.PI, stand: [0.4, 3.4] }),
};

