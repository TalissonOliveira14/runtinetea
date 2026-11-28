import * as THREE from 'three';
import type { ActionId } from './rooms';
import type { ClothBlanket } from './cloth';
import { Action, ActionCtx, V, ease, seg, lerp, fly } from './action-kit';

const BED_Y = 0.8; // altura do colchão
const cloth = (c: ActionCtx) => c.props['blanket'].userData['cloth'] as ClothBlanket;
const lieTarget = (c: ActionCtx) => V(-4.6, 0.98, -4.1 + c.H);

/** Mantém a criança deitada na cama (usado pelas etapas em que ela já está dormindo) */
function stayInBed(c: ActionCtx): void {
  c.root.position.copy(lieTarget(c));
  c.root.rotation.y = 0;
  c.pose.lie = -Math.PI / 2;
  c.props['blanket'].position.y = BED_Y;
}

function setLamp(c: ActionCtx, k: number): void {
  const lamp = c.props['lamp'];
  const glow = lamp?.userData['glow'] as THREE.PointLight | undefined;
  if (glow) glow.intensity = 5 * k;
}

/**
 * Hora da história: a criança pega o livro, vai até a cama e deita. A mamãe aparece ao lado
 * da cama, com o livro, e a tela da história se abre. A etapa só termina quando a história acaba.
 */
export const NIGHT_ACTIONS: Partial<Record<ActionId, Action>> = {
  bedtimeStory: {
    duration: 7.4,
    ownsMove: true,
    hold: (c) => c.time > 6.9 && !c.storyDone(),
    start(c) {
      c.state.start = c.root.position.clone();
      c.state.from = c.props['book'].position.clone();
      c.audio.sfx('whoosh');
    },
    update(c, _p, dt) {
      const t = c.time;
      const bk = c.props['book'];
      const mom = c.props['mom'];

      // ---- 1) pega o livro da estante
      if (!c.state.held) {
        c.reach('r', bk.getWorldPosition(new THREE.Vector3()), ease(seg(t, 0.1, 0.7)));
        fly(bk, c.state.from, c.at(0, 0.62, 0.22), ease(seg(t, 0.4, 1.4)), 0.5);
        c.pose.lean = 0.2 * Math.sin(Math.PI * seg(t, 0.1, 1.4));
      }
      if (t >= 1.4)
        c.once('hold', () => {
          c.state.held = true;
          c.hold(bk);
          bk.rotation.x = -0.5;
          c.audio.sfx('pop');
          c.say('Que livro bonito!');
        });

      // ---- 2) anda até a beirada da cama, 3) deita
      const side = V(-2.75, 0, -2.1);
      if (t < 3.4) {
        const w = ease(seg(t, 1.4, 3.4));
        c.root.position.set(lerp(c.state.start.x, side.x, w), 0, lerp(c.state.start.z, side.z, w));
        c.moving = t > 1.4;
        if (t > 1.4) c.look(-4.6, -2.6, dt);
      } else {
        const l = ease(seg(t, 3.4, 5.6));
        const target = lieTarget(c);
        c.root.position.lerpVectors(side, target, l);
        c.root.position.y = lerp(0, target.y, l) + Math.sin(Math.PI * l) * 0.3;
        c.pose.lie = (-Math.PI / 2) * l;
        c.root.rotation.y += (0 - c.root.rotation.y) * (1 - Math.exp(-6 * dt));
        c.moving = t < 4.3;
      }

      // ---- cobertinha cobre a criança
      const cl = cloth(c);
      cl.params.raise = 0.45 * ease(seg(t, 5.3, 6.5));
      c.props['blanket'].position.y = BED_Y;
      cl.update();

      // ---- a mamãe chega com um brilho e pega o livro
      if (mom) {
        if (t >= 5.0) {
          c.once('momIn', () => {
            mom.visible = true;
            c.audio.sfx('sparkle');
            c.fx.sparkle(V(-2.75, 1.3, -3.5), 26);
            c.fx.popup('👩', V(-2.75, 2.4, -3.5), 1.6, 1.0);
          });
          mom.scale.setScalar(Math.max(0.001, ease(seg(t, 5.0, 5.7))));
        }
        if (t >= 5.7)
          c.once('give', () => {
            const o = c.release();
            if (o) {
              mom.attach(o);
              o.position.set(0.12, 1.12, 0.36);
              o.rotation.set(-0.45, 0, 0);
              o.scale.setScalar(0.85);
            }
            c.audio.sfx('pop');
          });
      }
      if (t >= 6.6) c.once('story', () => c.openStory());
      if (t >= 7) c.every('mompop', dt, 4.5, () => c.fx.popup(['📖', '🌙', '💫'][Math.floor(Math.random() * 3)], V(-2.75, 2.5, -3.5), 1.6, 0.7));
    },
    end(c) {
      c.lock(true);
      stayInBed(c);
      const cl = cloth(c);
      cl.params.raise = 0.45;
      cl.update();
      c.moving = false;
    },
  },

  // ================================================================ A MAMÃE APAGA O ABAJUR
  momLights: {
    duration: 6.2,
    ownsMove: true,
    update(c, _p, dt) {
      const t = c.time;
      stayInBed(c);
      const mom = c.props['mom'];
      c.once('say', () => c.say('Boa noite, {nome}. Eu te amo.'));

      // a mamãe vira para o abajur, apaga, e volta a olhar para a criança
      const turn = ease(seg(t, 0.7, 1.6)) * (1 - ease(seg(t, 3.4, 4.3)));
      if (mom) mom.rotation.y = (-Math.PI / 2) * (1 + turn);
      if (t >= 1.9)
        c.once('click', () => {
          c.audio.sfx('close');
          c.fx.popup('💡', V(-2.9, 2.0, -4.3), 1.4, 0.8);
        });
      setLamp(c, 1 - ease(seg(t, 1.9, 2.5)));
      c.setLight(lerp(0.55, 0.28, ease(seg(t, 1.9, 3.0))));
      if (t >= 4.2)
        c.once('love', () => {
          c.audio.sfx('sparkle');
          c.fx.popup('💖', V(-4.3, 1.9, -3.2), 1.8, 0.9);
          c.fx.sparkle(V(-4.6, 1.4, -3.4), 16);
        });
      void dt;
    },
    end(c) {
      c.lock(true);
      stayInBed(c);
      setLamp(c, 0);
      c.setLight(0.28);
      const mom = c.props['mom'];
      if (mom) mom.rotation.y = -Math.PI / 2;
      c.moving = false;
    },
  },

  // ================================================================ DORMIR
  sleepNow: {
    duration: 5.6,
    ownsMove: true,
    update(c, p) {
      const t = c.time;
      stayInBed(c);
      const mom = c.props['mom'];
      c.once('say', () => c.say('Durma bem, {nome}. Até amanhã.'));
      c.props['zzz'].visible = p > 0.15;
      c.props['zzz'].position.set(-4.6, 2.6, -3.6);
      if (p > 0.15) c.once('zz', () => c.fx.popup('😴', V(-4.6, 2.2, -3.4), 2, 1.0));
      // a mamãe vai embora na pontinha dos pés (brilhinho)
      if (mom) {
        const k = ease(seg(t, 1.2, 2.4));
        mom.scale.setScalar(Math.max(0.001, 1 - k));
        if (k >= 1 && mom.visible)
          c.once('momOut', () => {
            mom.visible = false;
            c.fx.sparkle(V(-2.75, 1.3, -3.5), 18);
          });
      }
      c.setLight(lerp(0.28, 0.1, ease(seg(p, 0.1, 1))));
    },
    end(c) {
      c.lock(true);
      stayInBed(c);
      c.props['zzz'].visible = true;
      c.setLight(0.1);
      c.moving = false;
    },
  },
};
