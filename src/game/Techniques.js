import * as THREE from 'three';
import { MOVES, Body } from './Fighter.js';
import { spear, hold } from '../characters/gear.js';
import { aimBone } from '../characters/RifleHold.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Belay's wider repertoire. Each move answers a question the enemy asks: a guard, a crowd, a gun, an opening. */
Object.assign(MOVES, {
  kick: { clip: 'frontKick', speed: 1.35, hit: [0.32, 0.54], reach: 1.6, arc: 65, dmg: 7, lunge: 2.2, end: 0.86, breaks: 1, kick: 1 },
  whirl: {
    clip: 'atkB',
    speed: 1.0,
    start: 0.16,
    hit: [0.22, 0.74],
    reach: 2.15,
    arc: 180,
    dmg: 16,
    lunge: 1.2,
    end: 0.92,
    knock: 1,
    big: 1,
    spin: 1,
  },
  cleave: {
    clip: 'heavy',
    speed: 1.35,
    start: 0.05,
    hit: [0.2, 0.38],
    reach: 2.05,
    arc: 80,
    dmg: 30,
    lunge: 4.6,
    end: 0.7,
    knock: 1,
    breaks: 1,
    big: 1,
  },
  riposte: {
    clip: 'dash',
    speed: 1.55,
    start: 0.1,
    hit: [0.15, 0.36],
    reach: 2.25,
    arc: 80,
    dmg: 36,
    lunge: 10,
    end: 0.62,
    knock: 1,
    breaks: 1,
    big: 1,
  },
});
const SWEEP = { name: 'sweep', dmg: 12, knock: 1, breaks: 1, big: 1 },
  SPEAR = { name: 'spear', dmg: 58, knock: 1, breaks: 1, big: 1 },
  TRAMPLE = { name: 'trample', knock: 1, breaks: 1, big: 1 };

/** What a strike turns into, given the blows before it. Attack, heavy = whirl. Attack, attack, heavy = cleave. */
export function heavyAfter(m) {
  return m?.name === 'slash1' ? 'whirl' : m?.name === 'slash2' ? 'cleave' : 'heavy';
}

/** Methods mixed into Player. */
export const Techniques = {
  /** An opening lasts a moment after a parry or a perfect dodge: the next strike becomes a riposte. */
  openCounter(foe) {
    this.counterT = 1.3;
    this.counterFoe = foe;
    this.game.hintOnce('counter', '[attack] now: counter while the guard is open');
  },
  tryCounter() {
    if (!(this.counterT > 0)) return false;
    const f = this.counterFoe;
    this.counterT = 0;
    if (!f || f.out || this.distTo(f) > 5) return false;
    this.focusFoe = f;
    this.face(f.pos);
    this.crouch = false;
    this.game.slowmo(0.45, 0.35);
    this.game.ui.flash('COUNTER', 'መልሶ ማጥቃት');
    this.game.unlocked('counter');
    this.invuln = Math.max(this.invuln, 0.5);
    return this.strike('riposte');
  },
  doKick(want) {
    this.aim(want);
    this.crouch = false;
    this.game.unlocked('kickTried');
    return this.strike('kick');
  },
  /** Run, then crouch: drop under a blow or a rifle shot and take the legs. */
  slide() {
    this.state = 'slide';
    this.slideT = 0.62;
    this.invuln = Math.max(this.invuln, 0.45);
    this.swept = new Set();
    this.buffer = null;
    const g = this.game;
    g.audio.burst(420, 0.7, 0.28, 0.04, 0.5, 'lowpass', 160);
    g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 12, 1);
    this.ch.once('slide', { speed: 1, fade: 0.1, hold: true });
  },
  duringSlide(dt) {
    this.slideT -= dt;
    const v = 3 + 9 * Math.max(0, this.slideT);
    this.vel.x = Math.sin(this.yaw) * v;
    this.vel.z = Math.cos(this.yaw) * v;
    const g = this.game;
    if (Math.random() < dt * 40) g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1, 0.8);
    for (const f of g.targetsAround(this.pos))
      if (!f.out && !this.swept.has(f) && this.distTo(f) < 1.35) {
        this.swept.add(f);
        g.resolveHit(this, f, SWEEP);
        g.unlocked('sweep');
      }
    if (this.slideT <= 0) {
      this.free();
      this.ch.release(0.22);
      if (this.buffer) {
        const b = this.buffer;
        this.buffer = null;
        this.aim(null);
        this.strike(b === 'heavy' ? 'cleave' : 'dash');
      }
    }
  },
  throwSpear(want) {
    const g = this.game;
    if (!(this.spears > 0)) {
      if (this.spears === 0 && this.maxSpears) g.ui.hint('No spears left. Walk over a fallen spear to take it back.', 3);
      return;
    }
    const f = this.pick(26, want ?? wrap(g.rig.yaw + Math.PI));
    if (f) this.face(f.pos);
    else this.yaw = g.rig.yaw + Math.PI;
    this.focusFoe = null;
    this.spears--;
    this.state = 'attack';
    this.move = { name: 'throw', phase: 'swing', hit: [9, 9], reach: 0, lunge: 0 };
    this.crouch = false;
    const w = this.weapon;
    w.visible = false;
    const s = hold(this.ch, spear());
    this.ch.once('throw', {
      speed: 1.55,
      fade: 0.08,
      end: 0.82,
      out: 0.2,
      done: () => {
        w.visible = true;
        s.removeFromParent();
        if (this.move?.name === 'throw') this.free();
      },
    });
    const d = this.ch.clips.throw.duration / 1.55;
    g.after(d * 0.42, () => {
      if (this.move?.name !== 'throw') {
        s.removeFromParent();
        w.visible = true;
        return;
      }
      const from = s.getWorldPosition(V());
      from.y = Math.max(from.y, this.pos.y + this.ch.height * 0.9);
      s.removeFromParent();
      const lead = f?.isPost ? 0 : 0.25; // a straw man stands still, and its `vel` is a swing, not a direction
      const to =
        f && !f.out
          ? V(f.pos.x + (lead && f.vel.x * lead), f.pos.y + (f.isPost ? 1.1 : f.ch.height * 0.66), f.pos.z + (lead && f.vel.z * lead))
          : from.clone().add(V(Math.sin(this.yaw) * 22, -1, Math.cos(this.yaw) * 22));
      g.spears.launch(from, to, this);
      g.audio.whoosh(1.2);
      g.unlocked('throw');
    });
  },
  /** Grief and rage at a friend's death. Belay hits harder and faster and hardly guards himself. */
  setRage(on) {
    this.rage = on;
    this.tempo = on ? 1.14 : 1;
    this.baseMood = on ? { browDown: 1, frown: 0.75, wide: 0.35 } : { browUp: 0.3, smile: 0.25 };
    this.ch.setMood(this.baseMood);
    this.trail.mat.uniforms.c.value.set(...(on ? [2.0, 0.42, 0.22] : [1, 0.9, 0.7]));
    this.game.audio.heart = on;
    document.body.classList.toggle('rage', on);
  },

  /* -------------------------------------------------------------- horseback */
  mounted(dt) {
    const h = this.riding,
      g = this.game,
      I = g.input;
    if (!h || h.k < 1) return;
    const fight = g.inFight && this.control && this.sword;
    if (this.weapon) this.weapon.visible = fight || this.cutT > 0;
    if (this.out) return;
    this.cutT = Math.max(0, (this.cutT || 0) - dt);
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    this.invuln -= dt;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      near = (r) => [...g.foes, ...(g.battlefield?.enemiesNear(this.pos, r) ?? [])].filter((f) => !f.out && this.distTo(f) < r);
    if (fight && (I.hit('attack') || I.hit('heavy')) && this.cutT <= 0.12) {
      let side = -1,
        b = 1e9;
      for (const f of near(5)) {
        const d = this.distTo(f);
        if (d < b) {
          b = d;
          side = (f.pos.x - this.pos.x) * fz - (f.pos.z - this.pos.z) * fx > 0 ? 1 : -1;
        }
      }
      this.cutT = this.cutL = I.hit('heavy') ? 0.62 : 0.48;
      this.cutBig = I.hit('heavy');
      this.cutSide = side;
      this.cutHit = new Set();
      g.audio.whoosh(this.cutBig ? 1.4 : 1.1);
      this.trail.on = 0.28;
    }
    if (this.cutT > 0) {
      const u = 1 - this.cutT / this.cutL,
        s = this.cutSide,
        a = -2.3 + 4.2 * (u * u * (3 - 2 * u)),
        out = V(fz * s, 0, -fx * s),
        F = V(fx, 0, fz),
        dir = out
          .clone()
          .multiplyScalar(Math.cos(a * 0.55) * 0.9 + 0.15)
          .addScaledVector(F, Math.cos(a) * 0.7)
          .addScaledVector(V(0, 1, 0), -Math.sin(a) * 0.85 - 0.25)
          .normalize(),
        w = Math.min(1, Math.min(u, 1 - u) * 9),
        ch = this.ch;
      aimBone(ch, 'spine_02', 'spine_03', V(0, 1, 0).addScaledVector(out, 0.38).addScaledVector(F, 0.2), w * 0.7);
      aimBone(ch, 'upperarm_r', 'lowerarm_r', dir, w);
      aimBone(ch, 'lowerarm_r', 'hand_r', dir.clone().addScaledVector(F, 0.15), w);
      aimBone(ch, 'hand_r', 'middle_01_r', dir, w);
      if (u > 0.3 && u < 0.75)
        for (const f of near(2.9)) {
          if (this.cutHit.has(f)) continue;
          const l = (f.pos.x - this.pos.x) * fz - (f.pos.z - this.pos.z) * fx;
          if (l * s < -0.55) continue;
          this.cutHit.add(f);
          g.resolveHit(this, f, {
            name: 'cavalry',
            dmg: (this.cutBig ? 20 : 14) + h.v * 2.4,
            big: h.v > 4 || this.cutBig,
            knock: h.v > 4 || this.cutBig,
            breaks: h.v > 6,
          });
          g.unlocked('cavalry');
        }
    }
    if (g.inFight && h.v > 4.8)
      for (const f of near(2.2)) {
        const dx = f.pos.x - this.pos.x,
          dz = f.pos.z - this.pos.z,
          a = dx * fx + dz * fz,
          l = Math.abs(dx * fz - dz * fx);
        if (a > 0.2 && a < 2 && l < 0.62 && g.time - (f.trodT || -9) > 1.4) {
          f.trodT = g.time;
          g.resolveHit(this, f, { ...TRAMPLE, dmg: 10 + h.v * 2.6 });
          h.v *= 0.82;
          g.audio.land(1.2);
          g.unlocked('trample');
        }
      }
    this.trail.update(dt, this.weapon);
    if (!(this.cutT > 0) && this.weapon && fight) aimBone(this.ch, 'hand_r', 'middle_01_r', V(fx, 0.25, fz), 0.4);
  },
};

/** Thrown spears: a flat arc, a hit test along the way, and a spear left standing where it lands. */
export class Spears {
  constructor(game) {
    this.g = game;
    this.air = [];
    this.down = [];
  }
  mesh() {
    const o = new THREE.Group(),
      s = spear();
    s.position.y = -0.2;
    o.add(s);
    this.g.scene.add(o);
    return o;
  }
  launch(from, to, by) {
    const d = to.clone().sub(from),
      t = d.length() / 25,
      v = d.multiplyScalar(1 / t);
    v.y += 4.9 * t;
    this.air.push({ o: this.mesh(), p: from.clone(), v, by, t: 0 });
  }
  /** Leaves a spear for the player to pick up. */
  place(x, z) {
    const o = this.mesh();
    o.position.set(x, this.g.terrain.height(x, z) + 1.0, z);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.16, -1, 0.1).normalize());
    this.down.push({ o, t: 0 });
  }
  update(dt) {
    const g = this.g,
      T = g.terrain;
    for (let i = this.air.length - 1; i >= 0; i--) {
      const s = this.air[i],
        a = s.p.clone();
      s.t += dt;
      s.v.y -= 9.8 * dt;
      s.p.addScaledVector(s.v, dt);
      const dir = s.v.clone().normalize();
      s.o.position.copy(s.p);
      s.o.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      let done = false;
      for (const f of g.targetsAround(s.p, 4)) {
        if (f.out) continue;
        const c = V(f.pos.x, Math.max(f.pos.y + 0.2, Math.min(f.pos.y + 1.8, s.p.y)), f.pos.z),
          ab = s.p.clone().sub(a),
          k = Math.max(0, Math.min(1, c.clone().sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq())));
        if (a.clone().addScaledVector(ab, k).distanceTo(c) < 0.5) {
          g.resolveHit(s.by, f, SPEAR);
          done = true;
          break;
        }
      }
      const y = T.height(s.p.x, s.p.z),
        tip = s.p.clone().addScaledVector(dir, 1.15);
      if (!done && tip.y < T.height(tip.x, tip.z)) {
        g.audio.land(0.5);
        g.fx.dust(s.p.x, y, s.p.z, 5, 0.5);
        this.down.push({ o: s.o, t: 0 });
        this.air.splice(i, 1);
      } else if (done) {
        s.o.position.set(s.p.x, y + 0.06, s.p.z);
        s.o.rotation.set(Math.PI / 2, 0, Math.random() * 6);
        this.down.push({ o: s.o, t: 0 });
        this.air.splice(i, 1);
      } else if (s.t > 5) {
        s.o.removeFromParent();
        this.air.splice(i, 1);
      }
    }
    const p = g.player;
    if (p.maxSpears && !p.riding && p.control)
      for (let i = this.down.length - 1; i >= 0; i--) {
        const s = this.down[i];
        s.t += dt;
        if (s.t > 0.6 && p.spears < p.maxSpears && Math.hypot(s.o.position.x - p.pos.x, s.o.position.z - p.pos.z) < 1.25) {
          p.spears++;
          s.o.removeFromParent();
          this.down.splice(i, 1);
          g.audio.clack(0.4);
          g.ui.hint(`Spear taken (${p.spears} of ${p.maxSpears})`, 1.6);
        }
      }
  }
}
export { Body };
