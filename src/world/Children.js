import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { hold, dula } from '../characters/gear.js';
import { Npc } from '../game/Fighter.js';

const TAG = [
    [8.5, 1],
    [6, -5],
    [0, -8.5],
    [-7.5, -6],
    [-10.5, 1],
    [-8.5, 7],
    [-4, 10.8],
    [3, 11.5],
    [8.8, 7.5],
  ],
  HOOP = [
    [9.5, 9.2],
    [15, 15.5],
    [20, 20.5],
    [28, 25.5],
    [34, 30],
  ],
  FIELD = { x: 47.5, z: 66, r: 7 };
const CLOTH = [0xe8dcc2, 0xd9c7a0, 0xf0e8d6, 0xcdb88e, 0xe4d2b0],
  SASH = [0x2f5a3c, 0x7d2f1f, 0xb78a2e, 0x2d4a7a];
/** Village children at play: tag round the square, ganna on the meadow, a hoop on the path, and listeners at grandfather's feet. */
export class Children {
  static async create(game, few) {
    const c = new Children(game);
    await c.fill(few);
    return c;
  }
  constructor(game) {
    this.g = game;
    this.all = [];
    this.tag = [];
    this.ganna = [];
    this.seated = [];
    this.playing = true;
    this.laughT = 2;
  }
  async add(key, kind, name, x, z, o = {}) {
    const i = this.all.length,
      n = await Npc.create(this.g, {
        kind,
        name,
        title: o.title || 'Village child',
        x,
        z,
        yaw: o.yaw || 0,
        idle: o.idle || 'idle',
        scale: o.scale || 0.92 + ((i * 37) % 10) * 0.014,
        mood: { smile: 0.8 },
        sitY: o.sitY,
        tint: { tunic: CLOTH[i % 5], sash: SASH[i % 4], ...(kind === 'girl' ? { turban: [0xb78a2e, 0xe9dcc0, 0x9c2f22][i % 3] } : {}) },
      });
    if (kind === 'kid' && i % 2)
      n.ch.model.traverse((m) => {
        if (m.name === 'netela') m.visible = false;
      });
    n.pace = 3.7 + (i % 3) * 0.25;
    n.collider.r = 0.2;
    n.radius = 0.2;
    this.all.push(n);
    this.g.cast[key] = n;
    this.g.npcColliders.push(n.collider);
    return n;
  }
  async fill(few) {
    const g = this.g,
      h = (x, z) => g.terrain.height(x, z),
      E = g.cast.elder,
      seat = new THREE.MeshStandardMaterial({ ...Assets.pair('bark', 1), color: 0xa98662, roughness: 0.9 });
    for (const [key, kind, name, off] of [
      ['kidA', 'girl', 'Selam', -0.86],
      ['kidB', 'kid', 'Yonas', 0.8],
      ['kidC', 'kid', 'Tadesse', 1.5],
    ]) {
      const a = E.yaw + off,
        x = E.pos.x + Math.sin(a) * 1.55,
        z = E.pos.z + Math.cos(a) * 1.55,
        n = await this.add(key, kind, name, x, z, { idle: 'sit', sitY: -0.01, yaw: a + Math.PI });
      n.listener = true;
      this.seated.push(n);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.27, 12), seat);
      s.position.set(x - Math.sin(n.yaw) * 0.04, h(x, z) + 0.115, z - Math.cos(n.yaw) * 0.04);
      s.castShadow = s.receiveShadow = true;
      g.scene.add(s);
    }
    for (const [i, [key, kind, name]] of [
      ['kidD', 'kid', 'Bekele'],
      ['kidE', 'girl', 'Aster'],
      ...(few ? [] : [['kidF', 'kid', 'Girma']]),
    ].entries()) {
      const n = await this.add(key, kind, name, ...TAG[i * 2]);
      n.way = i * 2 + 1;
      this.tag.push(n);
    }
    this.tag[0].it = true;
    for (const [i, [key, kind, name]] of [
      ['kidG', 'kid', 'Haile'],
      ['kidH', 'kid', 'Mulu'],
      ...(few ? [] : [['kidI', 'girl', 'Tigist']]),
    ].entries()) {
      const n = await this.add(key, kind, name, FIELD.x + Math.sin(i * 2.1) * 3, FIELD.z + Math.cos(i * 2.1) * 3);
      n.weapon = hold(n.ch, dula(0.62));
      n.weapon.userData.staff = null;
      this.ganna.push(n);
    }
    const ball = (this.ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.075, 2),
      new THREE.MeshStandardMaterial({ ...Assets.pair('leather', 1), color: 0xc08a5a, roughness: 0.8 }),
    ));
    ball.castShadow = true;
    ball.position.set(FIELD.x, h(FIELD.x, FIELD.z) + 0.075, FIELD.z);
    ball.userData = { vx: 0, vz: 0, vy: 0 };
    g.scene.add(ball);
    const r = (this.runner = await this.add('kidJ', 'kid', 'Kassa', ...HOOP[0]));
    r.way = 1;
    r.dir = 1;
    r.pace = 3.2;
    const hoop = (this.hoop = new THREE.Group()),
      ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.014, 8, 36), seat);
    ring.castShadow = true;
    hoop.add(ring);
    g.scene.add(hoop);
    r.weapon = hold(r.ch, dula(0.4));
    r.weapon.userData.staff = null;
  }
  /** The children who play tag leave the square while the grown-ups dance there. */
  restTag(isResting) {
    this.tagRests = isResting;
    for (const child of this.tag) {
      child.hidden = isResting;
      child.dest = null;
    }
  }
  update(dt) {
    const g = this.g,
      cam = g.camera.position;
    if (cam.z < -150) {
      for (const n of this.all) n.ch.root.visible = false;
      return;
    }
    if (this.playing) {
      if (!this.tagRests) this.runTag(dt);
      this.runGanna(dt);
      this.runHoop(dt);
      if ((this.laughT -= dt) < 0) {
        this.laughT = 1.6 + Math.random() * 3.5;
        const near = this.all.reduce((m, n) => Math.min(m, n.pos.distanceTo(cam)), 99);
        if (near < 26) g.audio.giggle(1 - near / 26);
      }
    } else this.hoop.visible = false;
    for (const n of this.all) {
      const d = n.pos.distanceTo(cam);
      if (d > 75 && ((g.frame + n.home.x * 7) | 0) % 4) {
        n.ch.root.visible = d < 95 && !n.hidden;
        continue;
      }
      n.update(d > 75 ? dt * 4 : dt);
      if (d > 14) n.ch.setDetail(false);
    }
    this.roll(dt);
  }
  to(n, x, z, run = true) {
    n.dest = { x, z, run, stop: 0.25 };
  }
  near(n, list) {
    let b = null,
      d = 1e9;
    for (const o of list) {
      if (o === n) continue;
      const q = Math.hypot(o.pos.x - n.pos.x, o.pos.z - n.pos.z);
      if (q < d) {
        d = q;
        b = o;
      }
    }
    return [b, d];
  }
  runTag(dt) {
    for (const n of this.tag) {
      if ((n.rest = (n.rest || 0) - dt) > 0) {
        n.dest = null;
        continue;
      }
      const [x, z] = TAG[n.way];
      if (Math.hypot(x - n.pos.x, z - n.pos.z) < 1.5) n.way = (n.way + 1) % TAG.length;
      let tx = TAG[n.way][0],
        tz = TAG[n.way][1];
      if (n.it) {
        const [b, d] = this.near(n, this.tag);
        n.pace = 4.35;
        if (d < 4) {
          tx = b.pos.x;
          tz = b.pos.z;
          n.way = b.way;
        }
        if (d < 0.8) {
          n.it = false;
          b.it = true;
          b.rest = 1.3;
          b.ch.once('jumpStart', { speed: 1.4, fade: 0.1, out: 0.25 });
          n.pace = 3.9;
          this.g.audio.giggle(Math.max(0, 1 - n.pos.distanceTo(this.g.camera.position) / 26));
        }
      } else n.pace = 3.75;
      this.to(n, tx, tz);
    }
  }
  runGanna(dt) {
    const b = this.ball.position,
      u = this.ball.userData,
      [first] = this.near({ pos: b }, this.ganna);
    this.ganna.forEach((n, i) => {
      n.swing = (n.swing || 0) - dt;
      const d = Math.hypot(b.x - n.pos.x, b.z - n.pos.z);
      if (n === first) {
        this.to(n, b.x, b.z);
        if (d < 0.75 && n.swing < 0) {
          n.swing = 1.1;
          n.ch.once('atkA', { speed: 1.7, start: 0.15, fade: 0.07, out: 0.2 });
          this.hit(Math.atan2(FIELD.x - b.x, FIELD.z - b.z) + (Math.random() - 0.5) * 2.2, 5 + Math.random() * 3.5);
        }
      } else {
        const a = i * 2.1 + this.g.time * 0.22,
          x = (FIELD.x + Math.sin(a) * 4.5 + b.x) / 2,
          z = (FIELD.z + Math.cos(a) * 4.5 + b.z) / 2;
        if (Math.hypot(x - n.pos.x, z - n.pos.z) > 1.1) this.to(n, x, z, d > 3);
        else {
          n.dest = null;
          n.face(b, dt * 5);
        }
      }
    });
    const p = this.g.player,
      pd = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
    if (p.state === 'attack' && pd < 1.6 && (this.kick = (this.kick || 0) - dt) < 0) {
      this.kick = 0.6;
      this.hit(p.yaw, 10);
    } else if (pd < 0.4) {
      u.vx = Math.sin(p.yaw) * 3;
      u.vz = Math.cos(p.yaw) * 3;
    }
  }
  hit(a, v) {
    const u = this.ball.userData;
    u.vx = Math.sin(a) * v;
    u.vz = Math.cos(a) * v;
    u.vy = 1.4;
    const d = this.ball.position.distanceTo(this.g.camera.position);
    if (d < 25) this.g.audio.clack(0.5 * (1 - d / 25));
  }
  roll(dt) {
    const o = this.ball,
      b = o.position,
      u = o.userData,
      k = Math.exp(-dt * 0.9);
    u.vx *= k;
    u.vz *= k;
    u.vy -= 14 * dt;
    b.x += u.vx * dt;
    b.z += u.vz * dt;
    b.y += u.vy * dt;
    const f = this.g.terrain.height(b.x, b.z) + 0.075;
    if (b.y < f) {
      b.y = f;
      u.vy = u.vy < -1 ? -u.vy * 0.35 : 0;
    }
    const dx = b.x - FIELD.x,
      dz = b.z - FIELD.z,
      d = Math.hypot(dx, dz);
    if (d > FIELD.r) {
      const s = (u.vx * dx + u.vz * dz) / d;
      if (s > 0) {
        u.vx -= (dx / d) * s * 1.5;
        u.vz -= (dz / d) * s * 1.5;
      }
    }
    o.rotation.x += (u.vz * dt) / 0.075;
    o.rotation.z -= (u.vx * dt) / 0.075;
  }
  runHoop(dt) {
    const n = this.runner,
      [x, z] = HOOP[n.way];
    if (Math.hypot(x - n.pos.x, z - n.pos.z) < 1.1) {
      if (n.way === (n.dir > 0 ? HOOP.length - 1 : 0)) n.dir *= -1;
      n.way += n.dir;
    }
    this.to(n, ...HOOP[n.way]);
    const h = this.hoop,
      s = Math.sin(n.yaw),
      c = Math.cos(n.yaw),
      hx = n.pos.x + s * 0.75 + c * -0.16,
      hz = n.pos.z + c * 0.75 + s * 0.16;
    h.visible = n.pos.distanceTo(this.g.camera.position) < 80;
    h.position.set(hx, this.g.terrain.height(hx, hz) + 0.322, hz);
    h.rotation.set(0, n.yaw + Math.PI / 2, Math.sin(this.g.time * 3) * 0.05);
    h.children[0].rotation.z -= (n.speed * dt) / 0.31;
  }
  /** The news stops every game: the children gather by the houses. */
  hush() {
    this.playing = false;
    const spots = [
      [-8.6, 3.2],
      [-9.4, 4.4],
      [-8.2, 5.4],
      [7.6, 6.4],
      [8.6, 5.4],
      [9.2, 7],
      [10, 8.4],
    ];
    [...this.tag, ...this.ganna, this.runner].forEach((n, i) => {
      const [x, z] = spots[i % 7];
      n.dest = null;
      n.pos.set(x, this.g.terrain.height(x, z), z);
      n.face({ x: 0, z: 0 });
      n.idle = 'idle';
      if (n.weapon) n.weapon.visible = false;
      n.sync();
    });
    for (const n of this.all) n.ch.setMood({ browUp: 0.9, frown: 0.5, wide: 0.3 });
  }
  /** They line the path to cheer Belay on his way. */
  farewell() {
    const line = [
      [-13.5, 8],
      [-10, 6.2],
      [-15.5, 2.6],
      [-7.8, -0.6],
      [-11, 0.8],
      [-3.5, -8.5],
      [-0.2, -9.5],
    ];
    [...this.tag, ...this.ganna, this.runner].forEach((n, i) => {
      const [x, z] = line[i % 7];
      n.dest = null;
      n.pos.set(x, this.g.terrain.height(x, z), z);
      n.face({ x: -30, z: 16 });
      n.idle = i % 3 ? 'cheer' : 'call';
      n.ch.setMood({ smile: 0.9, mouthOpen: 0.3 });
      n.sync();
    });
  }
}
