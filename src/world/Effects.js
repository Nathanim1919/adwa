import { wind, gustAt } from './Wind.js';
import { WORLD } from './layout.js';
import * as THREE from 'three';
import { rng } from '../core/noise.js';

function puff() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.9)');
  r.addColorStop(0.4, 'rgba(255,255,255,.38)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** One pooled point system for smoke, dust, sparks, motes and embers. */
export class Particles {
  constructor(scene, max = 700) {
    this.max = max;
    this.i = 0;
    const g = new THREE.BufferGeometry();
    this.p = new Float32Array(max * 3);
    this.c = new Float32Array(max * 4);
    this.s = new Float32Array(max);
    this.d = Array.from({ length: max }, () => ({ life: 0 }));
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 4));
    g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.g = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: puff() }, k: { value: 600 } },
      vertexShader:
        'attribute float size; attribute vec4 color; varying vec4 vC; uniform float k; void main(){ vC=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=min(size*k/max(-m.z,.1),420.); vC.a*=smoothstep(.3,1.6,-m.z); gl_Position=projectionMatrix*m; }',
      fragmentShader:
        'uniform sampler2D t; varying vec4 vC; void main(){ float a=texture2D(t,gl_PointCoord).a*vC.a; if(a<.004) discard; gl_FragColor=vec4(vC.rgb,a); }',
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  emit(o) {
    const d = this.d[this.i],
      k = this.i;
    this.i = (this.i + 1) % this.max;
    Object.assign(d, { vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 0.1, s1: 0.3, a: 0.5, r: 1, gr: 1, b: 1 }, o);
    d.t = 0;
    this.p.set([o.x, o.y, o.z], k * 3);
    return d;
  }
  dust(x, y, z, n = 8, pow = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        v = (0.4 + Math.random() * 1.2) * pow;
      this.emit({
        x,
        y: y + 0.08,
        z,
        vx: Math.cos(a) * v,
        vy: 0.3 + Math.random() * 0.7 * pow,
        vz: Math.sin(a) * v,
        drag: 2.4,
        life: 0.7 + Math.random() * 0.8,
        s0: 0.16,
        s1: 0.75 * pow,
        a: 0.32,
        r: 0.66,
        gr: 0.48,
        b: 0.31,
      });
    }
  }
  sparks(p, n = 12, gold = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        v = 1.5 + Math.random() * 3.5;
      this.emit({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: Math.cos(a) * v,
        vy: (Math.random() - 0.2) * 3.5,
        vz: Math.sin(a) * v,
        g: -7,
        drag: 1.5,
        life: 0.25 + Math.random() * 0.4,
        s0: gold ? 0.09 : 0.055,
        s1: 0.01,
        a: 1,
        r: 3,
        gr: gold ? 1.9 : 2.3,
        b: gold ? 0.5 : 1.4,
      });
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const d = this.d[i];
      if (!(d.life > 0)) continue;
      d.t += dt;
      const u = d.t / d.life;
      if (u >= 1) {
        d.life = 0;
        this.c[i * 4 + 3] = 0;
        this.s[i] = 0;
        continue;
      }
      const k = Math.exp(-d.drag * dt);
      d.vx *= k;
      d.vz *= k;
      d.vy = d.vy * k + d.g * dt;
      this.p[i * 3] += d.vx * dt;
      this.p[i * 3 + 1] += d.vy * dt;
      this.p[i * 3 + 2] += d.vz * dt;
      this.s[i] = d.s0 + (d.s1 - d.s0) * u;
      this.c.set([d.r, d.gr, d.b, d.a * Math.min(1, u * 8) * (1 - u)], i * 4);
    }
    for (const k of ['position', 'color', 'size']) this.g.attributes[k].needsUpdate = true;
  }
}
/** Cooking fire and thatch smoke, drifting motes, wheeling kites, chickens in the yard. */
export class Ambience {
  constructor(scene, fx, fire, terrain) {
    this.fx = fx;
    this.fire = fire;
    this.t = 0;
    this.acc = 0;
    this.light = new THREE.PointLight(0xff8a3a, 5, 6, 2);
    this.light.position.copy(fire).add(new THREE.Vector3(0, 0.5, 0));
    scene.add(this.light);
    this.terrain = terrain;
    const wing = new THREE.BufferGeometry();
    wing.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0.5, 0, 0, -0.45, 1.3, 0, 0.05, 0, 0, 0.5, -1.3, 0, 0.05, 0, 0, -0.45, 0, 0, -0.3, 0.22, 0, -0.85, -0.22, 0, -0.85],
        3,
      ),
    );
    this.birds = [];
    const bm = new THREE.MeshBasicMaterial({ color: 0x2a1c12, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(wing.clone(), bm);
      b.userData = { r: 28 + i * 9, h: 34 + i * 5, s: 0.1 + i * 0.012, o: i * 1.7 };
      scene.add(b);
      this.birds.push(b);
    }
    this.hens = [];
    if (WORLD !== 'home') return;
    const r = rng(3),
      cols = [0x6b3216, 0xe6dccb, 0x2a1a12, 0x9a5a28];
    for (let i = 0; i < 9; i++) {
      const h = hen(cols[i % 4]);
      const x = -3 + r() * 9 + (i > 5 ? 14 : 0),
        z = 7 + r() * 5;
      h.position.set(x, terrain.height(x, z), z);
      h.userData = { hx: x, hz: z, w: 0, t: r() * 4, a: r() * 6, v: 0 };
      scene.add(h);
      this.hens.push(h);
    }
  }
  update(dt, cam, who) {
    this.t += dt;
    this.acc += dt;
    const f = this.fire;
    this.light.intensity = 4 + Math.sin(this.t * 13) * 0.8 + Math.sin(this.t * 7.7) * 0.8;
    if (this.acc > 0.07) {
      this.acc = 0;
      this.fx.emit({
        x: f.x + (Math.random() - 0.5) * 0.3,
        y: f.y + 0.15,
        z: f.z + (Math.random() - 0.5) * 0.3,
        vy: 0.9 + Math.random() * 0.5,
        life: 0.55,
        s0: 0.26,
        s1: 0.05,
        a: 0.8,
        r: 2.6,
        gr: 1.05,
        b: 0.22,
      });
      if (Math.random() < 0.5)
        this.fx.emit({
          x: f.x,
          y: f.y + 0.7,
          z: f.z,
          vx: wind.uDir.value.x * (0.12 + 0.75 * gustAt(f.x, f.z)),
          vy: 0.75,
          vz: wind.uDir.value.y * (0.12 + 0.75 * gustAt(f.x, f.z)),
          life: 6,
          s0: 0.22,
          s1: 1.9,
          a: 0.15,
          r: 0.62,
          gr: 0.57,
          b: 0.52,
        });
      if (Math.random() < 0.5) {
        const d = 3 + Math.random() * 14,
          a = Math.random() * 6.28;
        this.fx.emit({
          x: cam.x + Math.cos(a) * d,
          y: cam.y - 1 + Math.random() * 3,
          z: cam.z + Math.sin(a) * d,
          vx: 0.3,
          vy: 0.04,
          life: 5,
          s0: 0.022,
          s1: 0.022,
          a: 0.55,
          r: 1.6,
          gr: 1.25,
          b: 0.75,
        });
      }
    }
    for (const b of this.birds) {
      const u = b.userData,
        a = this.t * u.s + u.o;
      b.position.set(Math.cos(a) * u.r + 5, u.h + Math.sin(this.t * 0.3 + u.o) * 3, Math.sin(a) * u.r - 15);
      b.rotation.set(0, -a, 0.28);
      const p = b.geometry.attributes.position,
        fl = Math.sin(this.t * 6 + u.o) * Math.max(0, Math.sin(this.t * 0.4 + u.o)) * 0.5 + 0.12;
      p.setY(2, fl);
      p.setY(4, fl);
      p.needsUpdate = true;
    }
    for (const h of this.hens) {
      const u = h.userData,
        dx = h.position.x - who.x,
        dz = h.position.z - who.z,
        d = Math.hypot(dx, dz);
      u.t -= dt;
      if (d < 1.9) {
        u.a = Math.atan2(dx, dz);
        u.v = 2.6;
        u.t = 0.6;
      } else if (u.t < 0) {
        u.t = 0.8 + Math.random() * 2.5;
        u.v = Math.random() < 0.5 ? 0.5 : 0;
        u.a =
          Math.hypot(h.position.x - u.hx, h.position.z - u.hz) > 4
            ? Math.atan2(u.hx - h.position.x, u.hz - h.position.z)
            : Math.random() * 6.28;
      }
      h.rotation.y += Math.atan2(Math.sin(u.a - h.rotation.y), Math.cos(u.a - h.rotation.y)) * Math.min(1, dt * 8);
      h.position.x += Math.sin(h.rotation.y) * u.v * dt;
      h.position.z += Math.cos(h.rotation.y) * u.v * dt;
      h.position.y = this.terrain.height(h.position.x, h.position.z) + (u.v > 1 ? Math.abs(Math.sin(this.t * 16)) * 0.05 : 0);
      h.children[0].rotation.x = u.v ? 0 : Math.max(0, Math.sin(this.t * 3 + u.hx * 9)) * 0.55;
    }
  }
}
function hen(c) {
  const g = new THREE.Group(),
    inner = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }),
    red = new THREE.MeshStandardMaterial({ color: 0xa81c14 }),
    y = new THREE.MeshStandardMaterial({ color: 0xc08a30 });
  const a = (geo, mat, x, yy, z, rx = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, yy, z);
    o.rotation.x = rx;
    o.castShadow = true;
    inner.add(o);
    return o;
  };
  const b = new THREE.SphereGeometry(0.12, 12, 9);
  b.scale(0.8, 0.85, 1.25);
  a(b, m, 0, 0, 0);
  a(new THREE.ConeGeometry(0.075, 0.2, 8), m, 0, 0.11, 0.12, 0.35);
  a(new THREE.SphereGeometry(0.045, 9, 7), m, 0, 0.21, 0.16);
  a(new THREE.ConeGeometry(0.014, 0.05, 5), y, 0, 0.205, 0.215, Math.PI / 2);
  a(new THREE.BoxGeometry(0.012, 0.05, 0.06), red, 0, 0.26, 0.155);
  const t = new THREE.ConeGeometry(0.09, 0.22, 6);
  t.scale(0.35, 1, 1);
  a(t, m, 0, 0.11, -0.16, -0.9);
  inner.position.y = 0.2;
  g.add(inner);
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.14, 4), y);
    l.position.set(s * 0.04, 0.07, 0);
    g.add(l);
  }
  return g;
}
