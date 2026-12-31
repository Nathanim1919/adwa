import * as THREE from 'three';
import { Character } from '../characters/Character.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ALLY_SIGHT = 18; // metres
const WAKES_AT = 36; // metres

/** Strikes. `hit` is the active window as a fraction of the clip, measured from the animation data (see dev/measure.mjs). */
export const MOVES = {
  slash1: { clip: 'atkA', rec: 'atkARec', speed: 1.15, hit: [0.42, 0.76], reach: 1.75, arc: 75, dmg: 8, lunge: 3.0, next: 'slash2' },
  slash2: { clip: 'atkB', rec: 'atkBRec', speed: 1.15, hit: [0.38, 0.66], reach: 1.75, arc: 85, dmg: 10, lunge: 2.8, next: 'finisher' },
  finisher: {
    clip: 'atkC',
    speed: 1.45,
    start: 0.08,
    hit: [0.28, 0.42],
    reach: 1.95,
    arc: 100,
    dmg: 18,
    lunge: 4.2,
    end: 0.72,
    knock: 1,
    big: 1,
  },
  heavy: {
    clip: 'heavy',
    speed: 1.15,
    hit: [0.22, 0.36],
    reach: 1.95,
    arc: 70,
    dmg: 22,
    lunge: 3.4,
    end: 0.7,
    knock: 1,
    breaks: 1,
    big: 1,
  },
  dash: { clip: 'dash', speed: 1.25, start: 0.08, hit: [0.16, 0.32], reach: 2.0, arc: 70, dmg: 18, lunge: 9, end: 0.62, knock: 1, big: 1 },
  jab: { clip: 'jab', speed: 1.1, hit: [0.25, 0.6], reach: 1.35, arc: 60, dmg: 4, lunge: 2 },
  bash: { clip: 'shieldBash', speed: 1.3, hit: [0.08, 0.3], reach: 1.5, arc: 80, dmg: 6, lunge: 4, end: 0.7, stagger: 1.2 },
};
/** Shared body for player and NPCs: position, facing, health, strikes and reactions. */
export class Body {
  constructor(game, ch, x, z, yaw = 0) {
    this.game = game;
    this.ch = ch;
    this.pos = new THREE.Vector3(x, game.terrain.height(x, z), z);
    this.vel = new THREE.Vector3();
    this.yaw = yaw;
    this.radius = 0.3;
    this.hp = this.maxHp = 100;
    this.state = 'free';
    this.move = null;
    this.struck = new Set();
    this.stunT = 0;
    this.speed = 0;
    this.onGround = true;
    this.stride = 0;
    game.scene.add(ch.root);
    this.sync();
  }
  sync() {
    this.ch.root.position.copy(this.pos);
    this.ch.root.rotation.y = this.yaw;
  }
  turnTo(a, k) {
    this.yaw += wrap(a - this.yaw) * Math.min(1, k);
  }
  face(t, k = 1) {
    this.turnTo(Math.atan2(t.x - this.pos.x, t.z - this.pos.z), k);
  }
  distTo(b) {
    return Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z);
  }
  get busy() {
    return this.state !== 'free';
  }
  strike(name) {
    const m = MOVES[name];
    this.move = { ...m, name, phase: 'swing' };
    this.state = 'attack';
    this.struck.clear();
    this.buffer = null;
    this.lungeT = 0;
    const vol = this === this.game.player ? 1 : 0.8;
    this.ch.once(m.clip, {
      speed: m.speed * (this.tempo || 1),
      start: m.start || 0,
      end: m.end || 1,
      fade: 0.07,
      hold: !!m.rec,
      out: 0.25,
      done: () => {
        if (this.state !== 'attack' || this.move?.name !== name) return;
        if (this.buffer && m.next && this.buffer === 'attack') return this.strike(m.next);
        if (m.rec) {
          this.move.phase = 'rec';
          this.ch.once(m.rec, {
            speed: 1.7,
            fade: 0.05,
            end: 0.55,
            out: 0.22,
            done: () => {
              if (this.state === 'attack' && this.move?.name === name) this.free();
            },
          });
        } else this.free();
      },
    });
    const d = this.ch.clips[m.clip].duration,
      w = Math.max(0, ((m.hit[0] - (m.start || 0)) * d) / m.speed / (this.tempo || 1) - 0.07);
    this.game.after(w, () => {
      if (this.state === 'attack' && this.move?.name === name) {
        this.game.audio.whoosh(vol * (m.big ? 1.3 : 1));
        this.game.fightSounds.effort(this, m.big);
        if (this.trail) this.trail.on = m.big ? 0.3 : 0.2;
      }
    });
    return true;
  }
  free() {
    this.state = 'free';
    this.move = null;
  }
  /** Advance lunge and test the active window against `foes`. */
  updateStrike(dt, foes) {
    const m = this.move;
    if (!m || m.phase !== 'swing') return;
    const t = this.ch.actionTime;
    if (t < m.hit[1]) {
      const ok = !this.focusFoe || this.distTo(this.focusFoe) > 0.95;
      if (ok) {
        this.vel.x = Math.sin(this.yaw) * m.lunge * 0.75;
        this.vel.z = Math.cos(this.yaw) * m.lunge * 0.75;
      }
    }
    if (t < m.hit[0] || t > m.hit[1]) return;
    for (const f of foes) {
      if (this.struck.has(f) || f.out) continue;
      const dx = f.pos.x - this.pos.x,
        dz = f.pos.z - this.pos.z,
        d = Math.hypot(dx, dz);
      if (d > m.reach + (f.radius || 0.3) * 0.5 || Math.abs(f.pos.y - this.pos.y) > 1.3) continue;
      if (d > 0.5 && Math.abs(wrap(Math.atan2(dx, dz) - this.yaw)) > (m.arc * Math.PI) / 180) continue;
      this.struck.add(f);
      this.game.resolveHit(this, f, m);
    }
  }
  knock(from, power) {
    const a = Math.atan2(this.pos.x - from.pos.x, this.pos.z - from.pos.z);
    this.vel.x = Math.sin(a) * power;
    this.vel.z = Math.cos(a) * power;
  }
  /** Carry the staff upright like a walking stick, and level it into a striking grip when needed. */
  carry(dt, ready) {
    const s = this.weapon?.userData.staff;
    if (!s) return;
    const k = Math.min(1, dt * (ready ? 16 : 5));
    s.rotation.x += ((ready ? 0 : -1.12) - s.rotation.x) * k;
    s.position.y += ((ready ? 0 : -0.05) - s.position.y) * k;
  }
  /** Integrate movement, terrain and collisions, and place footsteps. */
  integrate(dt, extra) {
    const p = this.pos;
    if (this.state !== 'free' || this.isNpc) {
      const k = Math.exp(-dt * 7);
      this.vel.x *= k;
      this.vel.z *= k;
    }
    const ox = p.x,
      oz = p.z;
    p.x += this.vel.x * dt;
    p.z += this.vel.z * dt;
    this.game.collision.resolve(p, this.radius, p.y + 0.05, extra);
    const L = 268;
    p.x = Math.max(-L, Math.min(L, p.x));
    p.z = Math.max(-L, Math.min(L, p.z));
    const g = this.game.terrain.height(p.x, p.z);
    if (this.onGround) {
      if (this.game.terrain.normal(p.x, p.z).y < 0.66 && g > p.y) {
        p.x = ox;
        p.z = oz;
      } else p.y += (g - p.y) * Math.min(1, dt * 22);
      if (p.y < g) p.y = g;
    }
    const v = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-4);
    this.speed += (v - this.speed) * Math.min(1, dt * 12);
    if (this.onGround && v > 0.5) {
      this.stride += v * dt;
      const L2 = v > 5 ? 1.35 : v > 2.4 ? 1.1 : 0.55;
      if (this.stride > L2) {
        this.stride = 0;
        const d = p.distanceTo(this.game.camera.position);
        if (d < 22) {
          this.game.audio.step(v > 2.6, Math.max(0, d - 4));
          if (v > 3) this.game.fx.dust(p.x, p.y, p.z, v > 5 ? 3 : 1, 0.5);
        }
      }
    }
    this.sync();
  }
}

/** A villager: stands, works, talks, walks to places, and can spar. */
export class Npc extends Body {
  static async create(game, o) {
    const ch = await Character.create(o.kind, { scale: o.scale, tint: o.tint });
    return new Npc(game, ch, o);
  }
  constructor(game, ch, o) {
    super(game, ch, o.x, o.z, o.yaw || 0);
    Object.assign(this, {
      isNpc: true,
      name: o.name,
      title: o.title || '',
      idle: o.idle || 'idle',
      home: { x: o.x, z: o.z, yaw: o.yaw || 0 },
      tempo: 1,
      skill: o.skill || 0.5,
      out: false,
    });
    this.baseHp = this.maxHp = this.hp = o.hp || 60;
    ch.play(this.idle);
    ch.mixer.update(Math.random() * 3);
    this.collider = { t: 0, x: 0, z: 0, r: 0.24, top: 1e9 };
    this.ch.setMood(o.mood || {});
    if (o.sitY) this.sitY = o.sitY;
  }
  walkTo(x, z, { run = false, stop = 0.35 } = {}) {
    this.dest = { x, z, run, stop };
    return new Promise((r) => {
      this.arrive?.();
      this.arrive = r;
    });
  }
  async follow(pts, o) {
    this.walking = true;
    for (const [x, z] of pts) await this.walkTo(x, z, { ...o, stop: 0.8 });
    this.walking = false;
  }
  spar(foe, on = true) {
    this.foe = on ? foe : null;
    this.hp = this.maxHp;
    this.out = false;
    this.ai = { t: 0.4 + Math.random() * 0.5, mode: 'circle', dir: Math.random() < 0.5 ? 1 : -1 };
    if (!on) {
      this.free();
      this.ch.release(0.3);
      this.ch.play(this.idle);
    }
  }
  /** In a battle a soldier faces whoever threatens him most, and no more than a few crowd one man. */
  retarget() {
    const g = this.game,
      p = g.player,
      c = (b) => g.foes.reduce((n, f) => n + (f !== this && !f.out && f.foe === b ? 1 : 0), 0);
    let best = p,
      s = p.out ? 1e9 : this.distTo(p) * 0.8 + c(p) * 5;
    for (const a of g.allies)
      if (!a.out && !a.hidden) {
        const v = this.distTo(a) + c(a) * 6;
        if (v < s) {
          s = v;
          best = a;
        }
      }
    if (best !== this.foe) {
      this.release();
      this.hush?.();
      this.foe = best;
    }
  }
  /** Someone who holds his place waits until an enemy comes near, or strikes him. */
  isThreatened() {
    const { player, allies } = this.game;
    return this.hp < this.maxHp || [player, ...allies].some((other) => !other.out && this.distTo(other) < WAKES_AT);
  }
  /** Runs after Belay, each friend to a side of their own. */
  keepUp() {
    const { player, allies } = this.game;
    const side = (allies.indexOf(this) - (allies.length - 1) / 2) * 2.6;
    const x = player.pos.x + side;
    const z = player.pos.z + 2.5;
    const away = Math.hypot(x - this.pos.x, z - this.pos.z);
    this.pace = away > 14 ? 6.4 : undefined;
    if (away > 5 || this.dest) this.dest = { x, z, run: true, stop: 1.2 };
  }
  update(dt) {
    if (this.riding) return;
    if (
      !this.ally &&
      this.foe &&
      !this.out &&
      this.state === 'free' &&
      this.game.allies.length &&
      !this.duelist &&
      (this.reT = (this.reT ?? Math.random() * 2) - dt) < 0
    ) {
      this.reT = 2 + Math.random() * 2;
      this.retarget();
    }
    if (this.ally && this.state === 'free') {
      let b = null,
        bd = 1e9;
      const { battlefield } = this.game;
      const sight = battlefield ? ALLY_SIGHT : Infinity; // in the great battle friends stay with Belay
      bd = sight;
      for (const f of [...this.game.foes, ...(battlefield?.enemiesNear(this.pos, 7) ?? [])]) {
        const d = this.distTo(f);
        if (!f.out && d < bd) {
          bd = d;
          b = f;
        }
      }
      if (b !== this.foe) {
        this.hush?.();
        if (!b) {
          this.gunMode = 'port';
        }
        this.foe = b;
        this.ai = { t: 0.3, mode: 'circle', dir: 1 };
      }
      if (battlefield && !b) this.keepUp();
    }
    if (this.holds) this.holds = !this.isThreatened();
    this.collider.x = this.pos.x;
    this.collider.z = this.pos.z;
    const far = this.pos.distanceTo(this.game.camera.position);
    this.ch.root.visible = !this.hidden && (far < 95 || !!this.dest);
    this.ch.setDetail(far < 20);
    if (this.foe && !this.out && !this.holds) this.fight(dt);
    else if (this.dest) this.travel(dt);
    else {
      this.vel.multiplyScalar(Math.exp(-dt * 9));
      if (!this.busy && !this.out) this.ch.play(this.idle, 0.35);
    }
    if (this.stunT > 0 && (this.stunT -= dt) <= 0 && this.state === 'stun') {
      this.free();
      this.ch.release(0.25);
    }
    const p = this.game.player;
    this.ch.look =
      !this.foe && !this.dest && p && this.distTo(p) < 5 && !this.noLook ? p.ch.bones.Head.getWorldPosition(new THREE.Vector3()) : null;
    if (this.sitY) {
      this.sync();
      this.ch.root.position.y += this.sitY;
    } else this.integrate(dt, this.foe || this.dest ? null : undefined);
    if (far < 60 || (this.game.frame + this.maxHp) % 3 === 0) this.ch.update(far < 60 ? dt : dt * 3);
    this.trail?.update(dt, this.weapon);
    this.carry(dt, !!this.foe || this.idle === 'swordIdle');
  }
  travel(dt) {
    const d = this.dest,
      dx = d.x - this.pos.x,
      dz = d.z - this.pos.z,
      l = Math.hypot(dx, dz);
    if (l < d.stop) {
      this.dest = null;
      const a = this.arrive;
      this.arrive = null;
      a?.();
      return;
    }
    const v = d.run ? this.pace || 4.7 : 1.45;
    this.turnTo(Math.atan2(dx, dz), dt * 6);
    this.vel.set(Math.sin(this.yaw) * v, 0, Math.cos(this.yaw) * v);
    this.ch.play(d.run ? 'jog' : 'walk', 0.25, d.run ? (((0.98 * 1.43) / this.ch.height) * v) / 4.7 : (1.5 * 1.43) / this.ch.height);
  }
  fight(dt) {
    const f = this.foe,
      a = this.ai,
      d = this.distTo(f);
    this.focusFoe = f;
    if (this.state === 'attack' && this.move) {
      if (this.ch.actionTime < (this.move?.hit[0] || 0) * 0.8) this.face(f.pos, dt * 7);
      this.updateStrike(dt, [f]);
      return;
    }
    if (this.state !== 'free') return;
    this.face(f.pos, dt * 8);
    a.t -= dt;
    if (this.guardT > 0) this.guardT -= dt;
    const atPlayer = f === this.game.player,
      token = this.ally || !atPlayer ? null : this.game.attackToken;
    let fx = 0,
      sx = 0;
    if (a.mode === 'circle') {
      fx = d > 3.1 ? 1 : d < 2.1 ? -0.8 : 0;
      sx = a.dir * 0.7;
      if (a.t <= 0 && (!token || token === this || token.out) && !f.out) {
        a.mode = 'close';
        a.t = 2.2;
        if (!this.ally && atPlayer) this.game.attackToken = this;
      } else if (a.t <= 0) {
        a.t = 0.5 + Math.random();
        a.dir *= -1;
      }
    } else if (a.mode === 'close') {
      fx = 1.5;
      if (d < 1.65) {
        a.mode = 'wind';
        a.t = 0.34 / this.tempo;
        if (atPlayer) this.game.telegraph(this);
      } else if (a.t <= 0) {
        if (d > 3 && this.skill > 0.6 && !this.fists) {
          this.strike('dash');
          a.mode = 'rest';
          a.t = 1;
        } else {
          a.mode = 'circle';
          a.t = 1;
          this.release();
        }
      }
    } else if (a.mode === 'wind') {
      if (a.t <= 0) {
        const r = Math.random();
        this.strike(this.fists ? 'jab' : r < 0.22 * this.skill * 2 ? 'heavy' : 'slash1');
        if (Math.random() < this.skill) this.buffer = 'attack';
        a.mode = 'rest';
        a.t = 1.1 + (1 - this.skill);
      }
    } else {
      fx = d < 2.3 ? -0.6 : 0;
      sx = a.dir * 0.4;
      if (a.t <= 0) {
        a.mode = 'circle';
        a.t = (0.4 + Math.random() * 1.2) / (0.6 + this.skill);
        a.dir = Math.random() < 0.5 ? 1 : -1;
        this.release();
      }
    }
    const s = 1.7,
      fw = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const vx = (fw[0] * fx + fw[1] * sx) * s,
      vz = (fw[1] * fx - fw[0] * sx) * s;
    this.vel.x += (vx - this.vel.x) * Math.min(1, dt * 8);
    this.vel.z += (vz - this.vel.z) * Math.min(1, dt * 8);
    this.ch.play(this.guardT > 0 ? 'shieldIdle' : this.speed > 0.5 ? 'walk' : 'swordIdle', 0.22, fx < 0 ? -1.3 : 1.5);
  }
  release() {
    if (this.game.attackToken === this) this.game.attackToken = null;
  }
  /** Decide whether this fighter reads and guards an incoming strike. */
  guards(m) {
    if (m.breaks || m.shot || this.fists || !this.ai) return false;
    if ((this.chain || 0) >= 4 - this.skill * 1.6 && m.name !== 'fury') {
      this.chain = 0;
      this.ai.mode = 'close';
      this.ai.t = 0.8;
      if (!this.ally && this.foe === this.game.player) this.game.attackToken = this;
      return true;
    }
    if (this.state !== 'free') return false;
    return Math.random() < this.skill * 0.55;
  }
}
