import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Assets } from '../core/Assets.js';
import { coatMaterial, furMaterial, tackMaterials } from '../characters/horseLook.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  { clamp, lerp } = THREE.MathUtils,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (t) => t * t * (3 - 2 * t),
  X = V(1, 0, 0),
  Y = V(0, 1, 0);
const LEGS = ['f_l', 'f_r', 'h_l', 'h_r'],
  SEAT = V(0, 1.375, -0.035),
  G = 15;
/** The four natural gaits. off: when each hoof lands [near fore, off fore, near hind, off hind]; duty: share of the stride a hoof stays down. */
const GAITS = [
  { v: 0, off: [0.25, 0.75, 0, 0.5], duty: 0.58, len: (v) => 0.72 + 0.46 * v, lift: 0.085, bob: 0.01, beats: 2, rock: 0.012 },
  { v: 2.3, off: [0, 0.5, 0.5, 0], duty: 0.36, len: (v) => 0.75 + 0.47 * v, lift: 0.15, bob: 0.03, beats: 2, rock: 0.008 },
  { v: 5.0, off: [0.36, 0.66, 0, 0.34], duty: 0.29, len: (v) => 0.85 + 0.41 * v, lift: 0.22, bob: 0.045, beats: 1, rock: 0.06 },
  { v: 8.2, off: [0.46, 0.6, 0, 0.13], duty: 0.2, len: (v) => 1.0 + 0.37 * v, lift: 0.27, bob: 0.05, beats: 1, rock: 0.075 },
];
export const PACE = { walk: 1.65, trot: 3.7, canter: 6.4, gallop: 11 };

/** A horse with weight. Hooves are planted on the ground and the joints follow; the rider sits on a sprung back. */
export class Horse {
  static async create(game, o) {
    const gltf = await Assets.model('horse');
    return new Horse(game, clone(gltf.scene), gltf.scene, o);
  }
  constructor(game, model, src, { name, x, z, yaw = 0, scale = 1, coat, master }) {
    Object.assign(this, {
      game,
      name,
      master,
      scale,
      yaw,
      v: 0,
      w: 0,
      vy: 0,
      onGround: true,
      cyc: Math.random(),
      t: Math.random() * 20,
      gait: 0,
      rider: null,
      follow: true,
      collider: { t: 0, x, z, r: 0.52, top: 1e9 },
      radius: 0.55,
      seatY: 0,
      seatV: 0,
      k: 0,
      tailA: 0.1,
      tailV: 0,
      sway: 0,
      swayV: 0,
      nod: 0,
      headYaw: 0,
      graze: 0,
      breath: 0,
      land: 0,
      slope: 0,
      sound: 0,
    });
    this.pos = V(x, game.terrain.height(x, z), z);
    this.y = this.pos.y;
    this.pitch = this.roll = 0;
    this.root = new THREE.Group();
    this.root.add(model);
    this.root.scale.setScalar(scale);
    game.scene.add(this.root);
    this.J = null;
    src.traverse((n) => {
      if (n.userData.joints) this.J = n.userData.joints;
    });
    this.b = {};
    model.traverse((n) => {
      if (n.isBone) this.b[n.name] = n;
    });
    const tack = tackMaterials(master),
      skel = [];
    model.traverse((m) => {
      if (!m.isSkinnedMesh) return;
      const n = m.name;
      m.material = n === 'coat' ? coatMaterial(coat) : n === 'hair' ? furMaterial(coat.hair) : tack[n];
      m.castShadow = ['coat', 'hair', 'blanket', 'saddle'].includes(n);
      m.receiveShadow = true;
      m.frustumCulled = false;
      skel.push(m);
    });
    const j = (n, r) => {
      const a = this.J[n];
      return V(r ? -a[0] : a[0], a[1], a[2]);
    };
    this.legs = LEGS.map((n, i) => {
      const f = n[0],
        r = n[2] === 'r',
        rest = [1, 2, 3, 4].map((k) => j(f + k, r));
      rest.push(j(f + 5, r));
      const toe = rest[4].clone().setY(0);
      return {
        n,
        i,
        f,
        side: r ? -1 : 1,
        rest,
        toe,
        plant: this.world(toe),
        from: V(),
        off: GAITS[0].off[i],
        down: true,
        u: 0,
        len: [0, 1, 2].map((k) => rest[k].distanceTo(rest[k + 1])),
        bones: [1, 2, 3, 4].map((k) => this.b[`${f}${k}_${n[2]}`]),
      };
    });
    this.legs.forEach((l) => {
      l.plant.y = game.terrain.height(l.plant.x, l.plant.z);
    });
    this.reins = this.strip(28, tack.straps);
    this.irons = [1, -1].map((s) => {
      const g = new THREE.Group(),
        a = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1, 0.005), tack.straps),
        r = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 7, 18), tack.brass);
      g.add(a, r);
      g.userData = { a, r, s };
      a.castShadow = true;
      this.root.add(g);
      return g;
    });
    this.pose(0);
  }
  world(p) {
    return p
      .clone()
      .applyMatrix4(
        this.root.matrixWorld.compose(
          this.pos,
          new THREE.Quaternion().setFromAxisAngle(Y, this.yaw),
          V(this.scale, this.scale, this.scale),
        ),
      );
  }
  place(x, z, yaw) {
    if (this.rider) this.dismount(true);
    this.pos.set(x, this.game.terrain.height(x, z), z);
    this.y = this.pos.y;
    this.yaw = yaw;
    this.v = this.w = 0;
    for (const l of this.legs) {
      l.plant.copy(this.neutral(l));
      l.toeW = l.plant.clone();
      l.down = true;
      l.st = 0;
    }
    this.collider.x = x;
    this.collider.z = z;
    this.pose(0);
    this.straps();
  }
  distTo(b) {
    return Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z);
  }
  strip(n, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 2 * 3), 3));
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        new Float32Array(n * 2 * 2 * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2 * 2 * 2), 2));
    const I = [];
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < n - 1; i++) {
        const a = (s * n + i) * 2;
        I.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    g.setIndex(I);
    const m = new THREE.Mesh(g, mat.clone());
    m.material.side = THREE.DoubleSide;
    m.material.color.set(0x2c1710);
    m.material.roughness = 1;
    m.material.map = m.material.normalMap = null;
    m.frustumCulled = false;
    m.userData.n = n;
    this.root.add(m);
    return m;
  }

  /* ---------------------------------------------------------------- will */
  update(dt) {
    if (dt <= 0) return;
    this.t += dt;
    const g = this.game,
      r = this.rider,
      p = g.player;
    let want = null,
      speed = 0;
    if (r && this.k >= 1) {
      if (r === p) {
        const I = g.input,
          on = p.control && I.enabled && !g.talking,
          mv = on ? I.move : { x: 0, y: 0, l: 0 },
          cy = g.rig.yaw;
        if (on && I.hit('crouch')) {
          this.amble = !this.amble;
          g.ui.hint(this.amble ? 'Walking pace. [crouch] to trot again' : 'Trotting. Hold [run] to gallop', 3);
        }
        if (mv.l > 0.12) {
          want = Math.atan2(mv.x * Math.cos(cy) + mv.y * Math.sin(cy), -mv.x * Math.sin(cy) + mv.y * Math.cos(cy));
          speed = I.running ? PACE.gallop : this.amble || mv.l < 0.55 ? PACE.walk : PACE.trot;
        }
        if (on && I.hit('jump') && this.onGround && this.v > 2.4) this.jump();
        if (on && I.hit('interact')) this.dismount();
      } else if (r.dest) {
        const d = r.dest,
          dx = d.x - this.pos.x,
          dz = d.z - this.pos.z,
          l = Math.hypot(dx, dz);
        if (l < Math.max(d.stop, 1.3)) {
          r.dest = null;
          const a = r.arrive;
          r.arrive = null;
          a?.();
        } else {
          want = Math.atan2(dx, dz);
          const gap = r.leading ? Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) : 0;
          speed = r.leading ? (gap > 11 ? PACE.walk : r.leadPace || PACE.trot) : d.run ? PACE.canter : PACE.trot;
          if (l < 5) speed = Math.min(speed, 1.2 + l * 0.5);
        }
      }
    } else if (!r) {
      const m = this.master,
        d = this.distTo(m),
        called = this.called;
      if (called && d < 3) this.called = false;
      if ((this.follow || called) && !this.hold && d > (this.v > 0.3 ? 2.5 : 4.2)) {
        const a = Math.atan2(m.pos.x - this.pos.x, m.pos.z - this.pos.z);
        want = a;
        speed = d > 22 ? PACE.gallop : d > 11 ? PACE.canter * 0.9 : d > 6.5 ? PACE.trot : PACE.walk;
      }
    }
    if (g.talking && r === p) {
      want = null;
      speed = 0;
    }
    this.move(dt, want, speed);
    this.pose(dt);
    if (r) this.seat(dt);
    this.straps();
    this.collider.x = this.pos.x;
    this.collider.z = this.pos.z;
  }
  jump() {
    this.vy = 4.3 + this.v * 0.1;
    this.onGround = false;
    this.game.audio.step(true);
    this.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, 8, 0.8);
    this.sound = 0;
  }
  /** Momentum, turning circle, hills and walls. */
  move(dt, want, speed) {
    const g = this.game,
      T = g.terrain,
      p = this.pos;
    let turn = 0;
    if (want !== null) {
      const e = wrap(want - this.yaw),
        max = lerp(2.5, 0.95, Math.min(1, this.v / 11));
      turn = clamp(e * 2.6, -max, max);
      if (Math.abs(e) > 0.7) speed *= clamp(1.25 - Math.abs(e) * 0.42, 0.12, 1);
    }
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      rise = (T.height(p.x + fx * 0.9, p.z + fz * 0.9) - T.height(p.x - fx * 0.9, p.z - fz * 0.9)) / 1.8;
    this.slope += (rise - this.slope) * Math.min(1, dt * 5);
    speed *= clamp(1 - Math.max(0, this.slope - 0.08) * 1.1, this.eager ? 0.7 : 0.25, 1); // an eager horse hardly slows on a hill
    if (this.onGround) {
      const dv = speed - this.v,
        a = dv > 0 ? 3.4 - this.v * 0.13 : 5.2;
      this.v += clamp(dv, -a * dt, a * dt);
      this.w += (turn - this.w) * Math.min(1, dt * 5.5);
    }
    if (this.v < 0.02 && !speed) this.v = 0;
    if (this.onGround && this.v < 0.5 && want !== null) this.v = Math.min(0.5, this.v + dt * 1.2);
    this.yaw += this.w * dt;
    const ox = p.x,
      oz = p.z;
    p.x += fx * this.v * dt;
    p.z += fz * this.v * dt;
    const c = this.collider,
      o = c.off;
    c.off = true;
    const pc = this.rider?.collider,
      po = pc?.off;
    if (pc) pc.off = true;
    g.collision.resolve(p, this.radius, p.y + 0.25, g.npcColliders);
    const n = { x: p.x + fx * 0.95 * this.scale, z: p.z + fz * 0.95 * this.scale },
      nx = n.x,
      nz = n.z;
    g.collision.resolve(n, 0.36, p.y + 0.25, g.npcColliders);
    p.x += n.x - nx;
    p.z += n.z - nz;
    c.off = o;
    if (pc) pc.off = po;
    const L = 266;
    p.x = clamp(p.x, -L, L);
    p.z = clamp(p.z, -L, L);
    if (T.normal(p.x, p.z).y < 0.72 && T.height(p.x, p.z) > T.height(ox, oz)) {
      p.x = ox;
      p.z = oz;
      this.v *= Math.exp(-dt * 12);
    }
    const real = ((p.x - ox) * fx + (p.z - oz) * fz) / dt;
    if (real < this.v - 0.4) this.v = Math.max(0, lerp(this.v, Math.max(0, real), Math.min(1, dt * 8)));
    const h = T.height(p.x, p.z);
    if (!this.onGround) {
      this.vy -= G * dt;
      p.y += this.vy * dt;
      if (p.y <= h && this.vy < 0) {
        this.land = clamp(-this.vy * 0.035, 0.05, 0.2);
        p.y = h;
        this.onGround = true;
        this.vy = 0;
        for (const l of this.legs) this.plant(l, this.neutral(l, 0.1));
        g.audio.land(1);
        g.fx.dust(p.x, p.y, p.z, 14, 1.2);
        if (this.rider === g.player) g.rig.shake(0.35);
      }
    } else p.y = h;
  }
  /* ---------------------------------------------------------------- body */
  neutral(l, ahead = 0) {
    const q = this.world(l.toe),
      fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    q.x += fx * this.v * ahead;
    q.z += fz * this.v * ahead;
    if (Math.abs(this.w) > 0.01) {
      const a = this.w * Math.min(ahead, 0.35),
        dx = q.x - this.pos.x,
        dz = q.z - this.pos.z;
      q.x = this.pos.x + dx * Math.cos(a) + dz * Math.sin(a);
      q.z = this.pos.z + dz * Math.cos(a) - dx * Math.sin(a);
    }
    q.y = this.game.terrain.height(q.x, q.z);
    return q;
  }
  plant(l, q) {
    l.plant.copy(q);
    l.down = true;
    l.u = 0;
    const g = this.game,
      d = this.pos.distanceTo(g.camera.position);
    if (d > 34 || this.v < 0.15) return;
    const s = clamp(this.v / 9, 0.12, 1) / (1 + d * 0.09),
      a = g.audio;
    a.tone?.(l.f === 'f' ? 132 : 112, 0.16 * s, 0.07, { f2: 58 });
    a.burst(900 + Math.random() * 500, 1.2, 0.16 * s, 0.002, 0.045);
    if (this.v > 3) g.fx.dust(q.x, q.y, q.z, this.v > 7 ? 3 : 1, 0.6);
  }
  pose(dt) {
    const T = this.game.terrain,
      v = this.v,
      moving = v > 0.12 || Math.abs(this.w) > 0.35,
      spin = Math.abs(this.w) * 0.55,
      s = this.scale;
    let gi = 0;
    for (let i = 1; i < 4; i++) if (v > GAITS[i].v + (this.gait >= i ? -0.35 : 0.25)) gi = i;
    this.gait = gi;
    const A = GAITS[gi];
    this.bobK = lerp(this.bobK ?? 0, moving ? Math.min(1, v / 1.2) : 0, Math.min(1, dt * 4));
    this.lift = lerp(this.lift ?? 0.08, A.lift, Math.min(1, dt * 4));
    this.rock = lerp(this.rock ?? 0, A.rock, Math.min(1, dt * 3));
    this.bob = lerp(this.bob ?? 0, A.bob, Math.min(1, dt * 3));
    this.duty = lerp(this.duty ?? 0.58, A.duty, Math.min(1, dt * 5));
    const eff = Math.max(v, spin),
      freq = eff / A.len(eff) / Math.sqrt(s);
    if (moving && this.onGround) this.cyc += freq * dt;
    const swingT = (1 - this.duty) / Math.max(freq, 0.4),
      stanceT = this.duty / Math.max(freq, 0.4);
    /* hooves: planted while down, swinging to where the body will be */
    for (const l of this.legs) {
      l.off += (wrap((A.off[l.i] - l.off) * 6.2832) / 6.2832) * Math.min(1, dt * 3.5);
      const ph = (((this.cyc - l.off) % 1) + 1) % 1;
      l.toeW ||= l.plant.clone();
      if (!this.onGround) {
        const up = this.vy > 0 ? 1 : 0.35,
          q = this.world(
            l.toe.clone().add(l.f === 'f' ? V(0, 0.34 * up + 0.04, 0.06 + 0.12 * (1 - up)) : V(0, 0.1 + 0.22 * (1 - up), -0.26 * up)),
          );
        l.toeW.lerp(q, Math.min(1, dt * 11));
        if (l.toeW.distanceTo(q) > 1) l.toeW.copy(q);
        l.down = false;
        l.curl = lerp(l.curl || 0, l.f === 'f' ? 0.9 : 0.4, Math.min(1, dt * 9));
        continue;
      }
      if (moving && l.st) {
        l.st = 0;
        l.plant.copy(l.toeW);
        l.down = true;
      }
      if (moving) {
        if (ph < this.duty) {
          if (!l.down) {
            const q = this.neutral(l, stanceT * 0.5);
            if (q.distanceTo(l.toeW) > 0.3) {
              q.copy(l.toeW);
              q.y = T.height(q.x, q.z);
            }
            this.plant(l, q);
          }
          const gap = l.plant.distanceTo(this.world(l.toe));
          if (gap > 0.8 * s) l.late = 1;
          if (l.late) {
            const q = this.neutral(l, 0.06),
              d = l.plant.distanceTo(q),
              m = Math.min(1, ((v * 1.6 + 2.5) * dt) / Math.max(d, 0.01));
            l.plant.lerp(q, m);
            l.plant.y = T.height(l.plant.x, l.plant.z);
            if (d < 0.12) l.late = 0;
          }
          /* a hoof left too far behind takes a quick low step */ l.toeW.copy(l.plant);
          if (l.late) l.toeW.y += 0.07;
          l.trail = ph / this.duty;
          l.curl = Math.max(0, l.trail - 0.72) * 1.9 * Math.min(1, v / 2);
        } else {
          if (l.down) {
            l.from.copy(l.toeW);
            l.down = false;
            l.late = 0;
          }
          const u = (ph - this.duty) / (1 - this.duty),
            q = this.neutral(l, stanceT * 0.5 + swingT * (1 - u));
          l.toeW.lerpVectors(l.from, q, ease(u));
          const gnd = T.height(l.toeW.x, l.toeW.z);
          l.toeW.y = Math.max(gnd, lerp(l.from.y, q.y, u)) + Math.sin(Math.PI * Math.pow(u, 0.8)) * this.lift * s * (l.f === 'h' ? 0.8 : 1);
          l.curl = Math.sin(Math.PI * Math.min(1, u * 1.15)) * lerp(0.7, 1.25, Math.min(1, v / 8)) + (1 - u) * 0.3 * Math.min(1, v / 2);
        }
      } else {
        const q = this.neutral(l),
          off = Math.hypot(q.x - l.plant.x, q.z - l.plant.z),
          busy = this.legs.some((o) => o !== l && o.st > 0);
        if (!l.st && (!l.down || (!busy && off > 0.09))) {
          l.st = 1e-3;
          l.from.copy(l.toeW);
          l.down = true;
        }
        if (l.st) {
          l.st += dt / 0.34;
          const u = Math.min(1, l.st);
          l.toeW.lerpVectors(l.from, q, ease(u));
          l.toeW.y = lerp(l.from.y, q.y, u) + Math.sin(Math.PI * u) * 0.05;
          l.curl = Math.sin(Math.PI * u) * 0.5;
          if (u >= 1) {
            l.st = 0;
            l.plant.copy(q);
          }
        } else {
          l.toeW.copy(l.plant);
          l.curl = (l.curl || 0) * 0.8;
        }
      }
    }
    /* trunk: rides on the terrain under both ends, with the lift and rock of each gait */
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      hf = T.height(this.pos.x + fx * 0.4 * s, this.pos.z + fz * 0.4 * s),
      hb = T.height(this.pos.x - fx * 0.55 * s, this.pos.z - fz * 0.55 * s),
      c = this.cyc * 6.2832;
    this.land *= Math.exp(-dt * 6);
    const K = this.bobK * (this.onGround ? 1 : 0),
      rk = Math.sin(c + 0.6) * this.rock * K * (A.beats === 1 ? 1 : 0) + Math.sin(c * 2) * this.rock * K * (A.beats === 2 ? 1 : 0);
    const gy = this.onGround ? Math.min((hf + hb) / 2, this.pos.y + 0.1) : this.pos.y,
      yy =
        gy - (0.028 + 0.012 * Math.min(1, v / 4)) * s + Math.cos(c * A.beats + (A.beats === 1 ? 2.1 : 0.4)) * this.bob * K * s - this.land;
    this.y = dt ? lerp(this.y, yy, this.onGround ? Math.min(1, dt * 20) : 1) : yy;
    const pt = this.onGround ? -Math.atan2(hf - hb, 0.95 * s) * 0.9 : -clamp(this.vy * 0.075, -0.32, 0.34);
    this.pitch += (pt - this.pitch) * Math.min(1, dt * (this.onGround ? 8 : 5));
    const ln = clamp(((-v * this.w) / 9.8) * 0.55, -0.24, 0.24);
    this.roll += (ln - this.roll) * Math.min(1, dt * 5);
    const R = this.root;
    R.position.set(this.pos.x, this.y, this.pos.z);
    R.quaternion.setFromEuler(new THREE.Euler(this.pitch + rk, this.yaw, this.roll + Math.sin(c) * 0.012 * K, 'YXZ'));
    R.updateMatrixWorld(true);
    const inv = R.matrixWorld.clone().invert(),
      J = this.J,
      B = this.b;
    const flex = gi === 3 || gi === 2 ? Math.sin(c + 2.2) * 0.13 * K * Math.min(1, v / 9) : 0,
      hq = new THREE.Quaternion().setFromAxisAngle(X, flex),
      hp = V(...J.hips);
    B.hips.quaternion.copy(hq);
    for (const l of this.legs) this.solve(l, inv, hq, hp);
    /* neck, head and tail: they balance the stride, look into the turn, and graze when left alone */
    const quiet = !this.rider && !moving && !this.game.combat;
    this.graze = lerp(this.graze, quiet && Math.sin(this.t * 0.13 + this.scale * 40) > 0.25 ? 1 : 0, Math.min(1, dt * 0.9));
    const gz = ease(this.graze),
      run = Math.min(1, v / 9),
      nd = (A.beats === 2 ? Math.sin(c * 2 + 1) * 0.035 : Math.sin(c + 2.4) * 0.075) * K,
      idle = Math.sin(this.t * 0.7) * 0.018 * (1 - K);
    this.headYaw = lerp(
      this.headYaw,
      clamp(this.w * 0.28 + (quiet ? Math.sin(this.t * 0.31) * 0.25 * (1 - gz) : 0), -0.4, 0.4),
      Math.min(1, dt * 3),
    );
    const set = (b, x, y, z = 0) => B[b].quaternion.setFromEuler(new THREE.Euler(x, y, z, 'YXZ')),
      n1 = -rk * 0.6 + nd + idle + run * 0.2 + gz * 1.02,
      n2 = nd * 0.7 + run * 0.12 + gz * 0.62,
      hd = -run * 0.3 - nd * 0.8 - rk * 0.3 - gz * 0.72 + Math.sin(this.t * 6) * 0.035 * gz;
    set('neck1', n1, this.headYaw * 0.45);
    const q1 = B.neck1.quaternion,
      d2 = V(...J.neck2)
        .sub(V(...J.neck1))
        .applyQuaternion(q1);
    B.neck2.position.set(...J.neck1).add(d2);
    set('neck2', n1 + n2, this.headYaw * 0.8);
    const d3 = V(...J.head)
      .sub(V(...J.neck2))
      .applyQuaternion(B.neck2.quaternion);
    B.head.position.copy(B.neck2.position).add(d3);
    set('head', n1 + n2 + hd, this.headYaw * 1.05);
    const sw = Math.sin(this.t * 0.9 + 2) > 0.82 && v < 1 ? Math.sin(this.t * 5.5) * 0.55 : Math.sin(this.t * 1.3) * 0.06,
      goal = 0.06 + run * 0.75 + Math.max(0, -this.vy) * 0.04;
    this.tailV += ((goal - this.tailA) * 40 - this.tailV * 7 + Math.cos(c * A.beats) * K * 9) * dt;
    this.tailA += this.tailV * dt;
    this.swayV += ((sw - this.w * 0.25 - this.sway) * 32 - this.swayV * 6) * dt;
    this.sway += this.swayV * dt;
    const tq = (k, l) =>
      new THREE.Quaternion()
        .setFromEuler(new THREE.Euler(clamp(this.tailA, -0.1, 1.3) * k, 0, clamp(this.sway, -0.8, 0.8) * l, 'ZXY'))
        .premultiply(hq);
    let tp = V(...J.tail1)
      .sub(hp)
      .applyQuaternion(hq)
      .add(hp);
    for (const [i, k, l] of [
      [1, 0.55, 0.4],
      [2, 0.85, 0.9],
      [3, 1.0, 1.25],
    ]) {
      const b = B['tail' + i],
        q = tq(k, l);
      b.position.copy(tp);
      b.quaternion.copy(q);
      if (i < 3)
        tp = tp.clone().add(
          V(...J['tail' + (i + 1)])
            .sub(V(...J['tail' + i]))
            .applyQuaternion(q),
        );
    }
    this.breath += dt * (1.6 + run * 6);
    B.body.scale.set(1 + Math.sin(this.breath) * 0.006, 1, 1);
  }
  /** One leg: the hoof is given, so bend shoulder, elbow and knee (or stifle and hock) until they reach it. */
  solve(l, inv, hq, hp) {
    const toe = l.toeW.clone().applyMatrix4(inv),
      hind = l.f === 'h',
      top = l.rest[0].clone();
    if (hind) top.sub(hp).applyQuaternion(hq).add(hp);
    const reach = clamp((toe.z - l.toe.z) * (hind ? 0.1 : 0.26), -0.13, 0.13);
    top.z += reach;
    top.y -= Math.abs(reach) * 0.15;
    const curl = l.curl || 0,
      pq = new THREE.Quaternion().setFromAxisAngle(X, curl),
      fet = l.rest[3].clone().sub(l.toe).applyQuaternion(pq).add(toe);
    /* start from the resting shape turned toward the target, which keeps every joint folding the way it should */
    const r0 = l.rest[3].clone().sub(l.rest[0]),
      t0 = fet.clone().sub(top),
      sc = t0.length() / r0.length(),
      q0 = new THREE.Quaternion().setFromUnitVectors(r0.clone().normalize(), t0.clone().normalize()),
      J = [0, 1, 2, 3].map((k) => l.rest[k].clone().sub(l.rest[0]).multiplyScalar(sc).applyQuaternion(q0).add(top)),
      fold = Math.max(0, 1 - sc);
    if (hind) {
      J[1].z += fold * 0.3;
      J[2].z -= fold * 0.28;
    } else {
      J[1].z -= fold * 0.34;
      J[1].y += fold * 0.1;
      J[2].z += 0.012 + fold * 0.75;
    }
    for (let it = 0; it < 7; it++) {
      J[3].copy(fet);
      for (let k = 2; k >= 1; k--)
        J[k]
          .sub(J[k + 1])
          .setLength(l.len[k])
          .add(J[k + 1]);
      J[0].copy(top);
      for (let k = 1; k <= 3; k++)
        J[k]
          .sub(J[k - 1])
          .setLength(l.len[k - 1])
          .add(J[k - 1]);
    }
    for (let k = 0; k < 3; k++) {
      const a = l.rest[k + 1].clone().sub(l.rest[k]).normalize(),
        b = J[k + 1].clone().sub(J[k]).normalize();
      l.bones[k].position.copy(J[k]);
      l.bones[k].quaternion.setFromUnitVectors(a, b);
    }
    l.bones[3].position.copy(J[3]);
    l.bones[3].quaternion.copy(pq);
  }
  /* ---------------------------------------------------------------- rider */
  get ch() {
    return { height: 1.55 * this.scale };
  } /* lets the objective marker float above the withers */
  get busy() {
    return this.k > 0 && this.k < 1;
  }
  mount(b, quick) {
    if (this.rider) return;
    const p = this.game.player;
    this.rider = b;
    b.riding = this;
    b.vel.set(0, 0, 0);
    b.crouch = false;
    b.free();
    b.ch.release(0.15);
    b.ch.play('idle', 0.2);
    this.collider.off = b === p;
    b.collider && (b.collider.off = true);
    this.k = quick ? 1 : 1e-3;
    this.dir = 1;
    this.start = b.pos.clone();
    this.startYaw = b.yaw;
    if (b.weapon) {
      b.wasOut = b.weapon.visible;
      b.weapon.visible = false;
    }
    this.graze = 0;
    this.called = false;
    const l = V(b.pos.x - this.pos.x, 0, b.pos.z - this.pos.z),
      r = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.near = l.dot(r) >= 0 ? 1 : -1;
    this.game.audio.burst(700, 0.8, 0.09, 0.03, 0.16, 'lowpass');
  }
  dismount(quick) {
    const b = this.rider;
    if (!b || this.busy) return;
    this.v = Math.min(this.v, 1.2);
    if (quick) {
      this.k = 0;
      return this.off();
    }
    if (this.want) return;
    this.want = true;
  }
  spot(s) {
    const q = V(this.pos.x + Math.cos(this.yaw) * 0.92 * s, 0, this.pos.z - Math.sin(this.yaw) * 0.92 * s);
    q.y = this.game.terrain.height(q.x, q.z);
    return q;
  }
  off() {
    const b = this.rider;
    let s = this.near || 1;
    if (this.game.collision.blocked(this.spot(s).x, this.spot(s).z, 0.3, this.pos.y)) s = -s;
    const q = this.spot(s);
    this.rider = null;
    b.riding = null;
    this.k = 0;
    this.want = false;
    this.collider.off = false;
    if (b.collider) b.collider.off = false;
    b.pos.copy(q);
    b.yaw = this.yaw;
    b.vel.set(0, 0, 0);
    b.speed = 0;
    b.ch.root.rotation.set(0, b.yaw, 0);
    b.ch.model.position.set(0, 0, 0);
    b.onGround = true;
    if (b.weapon) b.weapon.visible = b.isNpc ? !!b.wasOut : true;
    b.sync();
    this.game.audio.land(0.5);
  }
  /** Seats the rider: hips on a sprung saddle, legs round the barrel, hands on the reins, body moving with the stride. */
  seat(dt) {
    const b = this.rider,
      ch = b.ch,
      p = this.game.player,
      v = this.v;
    if (this.want && v < 1.3) {
      this.want = false;
      this.dir = -1;
      this.k = 0.999;
      b.ch.root.updateMatrixWorld(true);
    } else if (this.want) this.v = Math.max(0, this.v - dt * 5);
    if (this.k < 1) {
      this.k += (this.dir * dt) / (this.dir > 0 ? 1.05 : 0.8);
      if (this.k >= 1) {
        this.k = 1;
        if (b === p) this.game.unlocked('ride');
      }
      if (this.k <= 0) return this.off();
    }
    const k = clamp(this.k, 0, 1),
      hop = clamp((k - 0.28) / 0.72, 0, 1),
      w = ease(hop),
      run = Math.min(1, v / 9);
    /* the back pushes the rider up; weight brings the rider down again */
    const vy = dt ? (this.y - (this.py ?? this.y)) / dt : 0;
    this.py = this.y;
    const acc = (vy - (this.pvy ?? vy)) / Math.max(dt, 0.004);
    this.pvy = vy;
    this.seatV += (-clamp(acc, -40, 40) * 0.3 - this.seatY * 170 - this.seatV * 15) * dt;
    this.seatY = clamp(this.seatY + this.seatV * dt, -0.02, 0.13);
    const post = this.gait === 1 ? Math.max(0, Math.sin(this.cyc * 12.566)) * 0.028 : 0,
      rise = this.gait === 3 ? 0.045 : 0;
    ch.mixer.update(dt);
    ch.t += dt;
    ch.updateFace(dt);
    if (b === p) {
      p.pos.copy(this.pos);
      p.speed = v;
      p.yaw = this.yaw;
      p.hp = Math.min(p.maxHp, p.hp + dt * 6);
      p.target = null;
    } else {
      b.pos.copy(this.pos);
      b.yaw = this.yaw;
      b.ch.root.visible = !b.hidden;
      b.ch.setDetail(b.pos.distanceTo(this.game.camera.position) < 20);
    }
    const R = this.root,
      seatW = SEAT.clone()
        .add(V(0, (this.seatY + post + rise) / this.scale + 0.055, 0))
        .applyMatrix4(R.matrixWorld),
      side = this.spot(this.near),
      root = ch.root,
      face = this.near > 0 ? -0.9 : 0.9,
      gq = new THREE.Quaternion().setFromAxisAngle(
        Y,
        lerp(this.dir > 0 ? this.startYaw : this.yaw, this.yaw + face * 0.4, ease(Math.min(1, k / 0.28))),
      );
    root.quaternion.copy(gq).slerp(R.quaternion, w);
    root.updateMatrixWorld(true);
    const pel = ch.bones.pelvis.getWorldPosition(V()).sub(root.position),
      gp = (this.dir > 0 ? this.start : side).clone().lerp(side, ease(Math.min(1, k / 0.28))),
      hip = gp.add(pel);
    hip.lerp(seatW, w);
    hip.y += Math.sin(Math.PI * hop) * 0.22;
    root.position.copy(hip).sub(pel);
    root.updateMatrixWorld(true);
    const q = R.quaternion,
      at = (x, y, z) => V(x, y, z).normalize().applyQuaternion(q),
      over = Math.sin(Math.PI * hop),
      aim = (bone, child, d, m) => {
        const B = ch.bones[bone],
          C = ch.bones[child];
        if (!B || !C) return;
        const o = B.getWorldPosition(V()),
          cur = C.getWorldPosition(V()).sub(o).normalize(),
          dq = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur, d), m),
          pw = B.parent.getWorldQuaternion(new THREE.Quaternion()),
          bw = B.getWorldQuaternion(new THREE.Quaternion());
        B.quaternion.copy(pw.invert().multiply(dq).multiply(bw));
        B.updateMatrixWorld(true);
      };
    const lean = 0.06 + run * 0.42 + clamp(this.slope, -0.4, 0.4) * 0.5 - clamp(this.vy * 0.03, -0.2, 0.2) * (this.onGround ? 0 : -1);
    aim('spine_01', 'spine_02', at(0, 1, lean * 0.7), w);
    aim('spine_02', 'spine_03', at(0, 1, lean), w);
    aim('spine_03', 'neck_01', at(0, 1, lean * 0.9), w);
    aim('neck_01', 'Head', at(0, 1, 0.12 + lean * 0.3), w);
    for (const [s, x] of [
      ['l', 1],
      ['r', -1],
    ]) {
      const far = x !== this.near ? over : 0,
        th = at(0.66 * x, -0.5 + far * 0.7 + rise, 0.62 - far * 1.5);
      aim('thigh_' + s, 'calf_' + s, th, w);
      aim('calf_' + s, 'foot_' + s, at(-0.13 * x + far * x * 0.4, -1, -0.3 - run * 0.25), w);
      aim('foot_' + s, 'ball_' + s, at(0.22 * x, -0.12, 1), w);
      const give = Math.sin(this.cyc * 6.2832 * GAITS[this.gait].beats) * 0.06 * this.bobK;
      aim('upperarm_' + s, 'lowerarm_' + s, at(0.2 * x, -1, 0.42 + run * 0.5 + give), w);
      aim('lowerarm_' + s, 'hand_' + s, at(-0.3 * x, 0.02 + run * 0.05, 1), w);
      aim('hand_' + s, 'middle_01_' + s, at(-0.12 * x, -0.1, 1), w);
    }
    if (b === p) {
      p.tail?.update(dt);
      p.trail?.update(dt, p.weapon);
    }
  }
  straps() {
    const inv = this.root.matrixWorld.clone().invert(),
      H = this.b.head,
      on = this.rider && this.k > 0.75,
      g = this.reins.geometry.attributes.position,
      n = this.reins.userData.n,
      tmp = V();
    H.updateMatrixWorld(true);
    for (let s = 0; s < 2; s++) {
      const x = s ? -1 : 1,
        bit = V(x * 0.055, 1.262 - 1.63, 1.165 - 0.87)
          .applyQuaternion(H.quaternion)
          .add(H.position),
        hand = on
          ? this.rider.ch.bones['middle_01_' + (s ? 'r' : 'l')].getWorldPosition(V()).applyMatrix4(inv)
          : V(x * 0.035, 1.475, 0.235),
        sag = on ? 0.05 + 0.03 * Math.sin(this.cyc * 6.28) * this.bobK : 0.1;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          a = 4 * t * (1 - t);
        tmp.lerpVectors(bit, hand, t);
        tmp.y -= a * sag;
        const wide = 0.118 * Math.sin(Math.PI * Math.min(1, t * 1.05));
        tmp.x = x * Math.max(Math.abs(tmp.x), wide * (on ? 0.9 : 1.05));
        const o = (s * n + i) * 2;
        g.setXYZ(o, tmp.x, tmp.y + 0.007, tmp.z);
        g.setXYZ(o + 1, tmp.x, tmp.y - 0.007, tmp.z);
      }
    }
    g.needsUpdate = true;
    for (const I of this.irons) {
      const { a, r, s } = I.userData,
        top = V(0.245 * s, 1.2, 0.035),
        foot = on
          ? this.rider.ch.bones['ball_' + (s > 0 ? 'l' : 'r')]
              .getWorldPosition(V())
              .applyMatrix4(inv)
              .add(V(0, 0.02, -0.01))
          : V(0.305 * s, 0.76, 0.06 - clamp(this.v * 0.012, 0, 0.1) + Math.sin(this.cyc * 6.28) * 0.03 * this.bobK),
        d = foot.clone().sub(top);
      a.position.copy(top).addScaledVector(d, 0.5);
      a.scale.set(1, d.length(), 1);
      a.quaternion.setFromUnitVectors(Y, d.clone().normalize());
      r.position.copy(foot);
      r.rotation.set(0, 0.2 * s, 0);
    }
  }
}
