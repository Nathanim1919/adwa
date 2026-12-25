import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { PLACES, WORLD } from './layout.js';
import { Flag } from './Flag.js';
import { Character, LOOKS } from '../characters/Character.js';

const FRAMES = 16,
  CLOTH = new Set(['tunic', 'netela', 'trousers', 'sash', 'turban']);
const TONES = [0xffffff, 0xf2e2c2, 0xe0c9a0, 0xcbb188, 0xb79a74, 0xd8d2c4, 0xa98d6c]; // undyed, earth-stained and smoke-stained cotton

/** Turns a dressed character into one small mesh: nearby vertices of the same part collapse together, keeping bones and colour. */
function distill(ch, coarse) {
  const pos = [],
    nor = [],
    col = [],
    cl = [],
    bi = [],
    bw = [],
    idx = [],
    v = new THREE.Vector3(),
    c = new THREE.Color(),
    head = ch.skel.bones.indexOf(ch.bones.Head),
    spine = ch.skel.bones.indexOf(ch.bones.spine_03),
    look = LOOKS[ch.kind];
  const push = (p, n, k, cloth, b, w) => {
    pos.push(...p);
    nor.push(...n);
    col.push(k.r, k.g, k.b);
    cl.push(cloth ? 1 : 0);
    bi.push(...b);
    bw.push(...w);
    return cl.length - 1;
  };
  ch.model.traverse((o) => {
    if (!o.isSkinnedMesh || ['teeth', 'lashes', 'brows'].includes(o.name) || (coarse && o.name === 'eyes')) return;
    const g = o.geometry,
      P = g.attributes.position,
      N = g.attributes.normal,
      U = g.attributes.uv,
      SI = g.attributes.skinIndex,
      SW = g.attributes.skinWeight,
      sh = g.attributes.aShell,
      map = new Map(),
      at = new Int32Array(P.count).fill(-1),
      cloth = CLOTH.has(o.name);
    let px = null;
    if (o.name === 'skin') {
      const k = document.createElement('canvas');
      k.width = k.height = 512;
      const x = k.getContext('2d', { willReadFrequently: true });
      x.drawImage(o.material.map.image, 0, 0, 512, 512);
      px = x.getImageData(0, 0, 512, 512).data;
    }
    const cell = (h) =>
      (coarse ? 2.1 : 1) *
      (o.name === 'skin'
        ? h
          ? 0.017
          : 0.038
        : o.name === 'eyes'
          ? 0.012
          : o.name === 'turban'
            ? 0.024
            : o.name === 'fur'
              ? 0.05
              : o.name === 'hair' || o.name === 'beard'
                ? 0.024
                : 0.046);
    for (let i = 0; i < P.count; i++) {
      if (sh && sh.getX(i) > 0) continue;
      v.fromBufferAttribute(P, i);
      const n = [N.getX(i), N.getY(i), N.getZ(i)],
        isHead = SI.getX(i) === head && SW.getX(i) > 0.5,
        s = cell(isHead);
      if (sh) v.addScaledVector(new THREE.Vector3(...n), (1 - U.getY(i)) * 0.8);
      const key = Math.round(v.x / s) + ',' + Math.round(v.y / s) + ',' + Math.round(v.z / s);
      let k = map.get(key);
      if (k === undefined) {
        if (px) {
          const q = (Math.min(511, (U.getY(i) * 512) | 0) * 512 + Math.min(511, (U.getX(i) * 512) | 0)) * 4;
          c.setRGB(px[q] / 255, px[q + 1] / 255, px[q + 2] / 255, THREE.SRGBColorSpace)
            .multiply(o.material.color)
            .multiplyScalar(1.35);
        } else if (o.name === 'eyes') c.set(0x1b100a);
        else if (o.name === 'fur') c.set(i % 5 < 2 ? 0x3a2110 : 0x8d6030);
        else if (o.name === 'belt') c.set(0x4a2c1a);
        else {
          c.set(sh ? look[o.name][0] : look[o.name].color);
          if (cloth) c.multiplyScalar(0.95);
        }
        k = push(
          [v.x, v.y, v.z],
          n,
          c,
          cloth,
          [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)],
          [SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)],
        );
        map.set(key, k);
      }
      at[i] = k;
    }
    const I = g.index;
    for (let i = 0; i < I.count; i += 3) {
      const a = at[I.getX(i)],
        b = at[I.getX(i + 1)],
        d = at[I.getX(i + 2)];
      if (a >= 0 && b >= 0 && d >= 0 && a !== b && b !== d && a !== d) idx.push(a, b, d);
    }
  });
  /* what each one carries rides on the back or shoulder */
  const carry = (g, color, x, y, z, rx = 0, rz = 0) => {
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const b = cl.length;
    c.set(color);
    for (let i = 0; i < g.attributes.position.count; i++)
      push(
        [g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)],
        [g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)],
        c,
        false,
        [spine, 0, 0, 0],
        [1, 0, 0, 0],
      );
    for (const i of g.index.array) idx.push(i + b);
  };
  const h = ch.height;
  if (ch.kind === 'fighter' || ch.kind === 'youth') {
    carry(new THREE.CylinderGeometry(0.014, 0.02, 1.15, 5), 0x3b2415, 0.02, h * 0.72, -0.19, 0, 0.62);
    carry(new THREE.BoxGeometry(0.035, 0.3, 0.06), 0x4a2d19, 0.31, h * 0.72 - 0.4, -0.19, 0, 0.62);
  } else {
    carry(new THREE.CylinderGeometry(0.012, 0.013, 2.3, 5), 0x3a2414, -0.23, h * 0.75, 0.1, 0.1);
    carry(new THREE.ConeGeometry(0.036, 0.3, 4), 0xb4b8bc, -0.23, h * 0.75 + 1.29, 0.23, 0.1);
  }
  if (ch.kind === 'warrior') carry(new THREE.CylinderGeometry(0.27, 0.29, 0.05, 14), 0x3f2417, 0.03, h * 0.7, -0.24, Math.PI / 2);
  return { pos, nor, col, cl, bi, bw, idx, n: cl.length };
}

/** Bakes the walk into two small textures so the graphics card can animate hundreds of people by itself. */
function bake(ch, d) {
  const w = d.n,
    tp = new Float32Array(w * FRAMES * 4),
    tn = new Float32Array(w * FRAMES * 4),
    m = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    a = new THREE.Vector3(),
    n = new THREE.Vector3(),
    clip = ch.current.getClip();
  for (let f = 0; f < FRAMES; f++) {
    ch.mixer.setTime((clip.duration * f) / FRAMES);
    ch.root.updateMatrixWorld(true);
    ch.skel.update();
    const B = ch.skel.boneMatrices;
    for (let i = 0; i < w; i++) {
      a.set(0, 0, 0);
      n.set(0, 0, 0);
      let s = 0;
      for (let k = 0; k < 4; k++) {
        const q = d.bw[i * 4 + k];
        if (!q) continue;
        m.fromArray(B, d.bi[i * 4 + k] * 16);
        a.addScaledVector(v.fromArray(d.pos, i * 3).applyMatrix4(m), q);
        n.addScaledVector(v.fromArray(d.nor, i * 3).transformDirection(m), q);
        s += q;
      }
      a.divideScalar(s || 1);
      n.normalize();
      const o = (f * w + i) * 4;
      tp.set([a.x, a.y, a.z, 1], o);
      tn.set([n.x, n.y, n.z, 0], o);
    }
  }
  const tex = (arr) => {
    const h = new Uint16Array(arr.length);
    for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(arr[i]);
    const t = new THREE.DataTexture(h, w, FRAMES, THREE.RGBAFormat, THREE.HalfFloatType);
    t.needsUpdate = true;
    return t;
  };
  return [tex(tp), tex(tn), clip.duration];
}

/** The marching army: hundreds of dressed, armed, walking people distilled from the full characters, with dust and pennants. */
export class Host {
  constructor(scene, terrain, fx, n) {
    Object.assign(this, { scene, terrain, fx, n, on: false, t: 0, groups: [] });
    /* the crowned Lion of Judah over every regiment: one simulated cloth, many bearers */
    this.banner = new Flag(scene, terrain, PLACES.ridge.x, PLACES.ridge.z - 60, { carried: true, length: 2.1, drop: 1.4, W: 18, H: 12 });
    this.flags = Array.from({ length: 9 }, (_, i) => {
      const g = this.banner.copy(scene, 4.1);
      g.visible = false;
      g.userData = { x: 8 + i * 21.3, l: ((i % 3) - 1) * 0.7, col: i % 4, v: 1.2 };
      return g;
    });
  }
  async load() {
    const r = rng(8);
    for (const [kind, share] of [
      ['fighter', 0.4],
      ['guard', 0.25],
      ['youth', 0.2],
      ['warrior', 0.15],
    ]) {
      const ch = await Character.create(kind);
      ch.play('walk', 0);
      const people = Array.from({ length: Math.round(this.n * share) }, () => {
        const c = new THREE.Color(TONES[(r() * TONES.length) | 0]).multiplyScalar(0.82 + r() * 0.3);
        return {
          x: r() * 190,
          l: (r() + r() + r() - 1.5) * 1.1,
          col: (r() * 4) | 0,
          ph: r(),
          s: 0.94 + r() * 0.11,
          v: 1.14 + r() * 0.12,
          tone: [c.r, c.g, c.b],
          skin: 0.78 + r() * 0.5,
        };
      });
      const lods = [false, true].map((coarse) => {
        const d = distill(ch, coarse),
          [tp, tn, dur] = bake(ch, d);
        this.dur = dur;
        return this.mesh(d, tp, tn, coarse ? people.length : Math.min(people.length, 60));
      });
      if (kind === 'fighter')
        people.slice(0, this.flags.length).forEach((o, i) => {
          const f = this.flags[i].userData;
          Object.assign(o, { x: f.x - 0.28, l: f.l, col: f.col, v: f.v });
        });
      /* these men carry the flags */ this.groups.push({ people, lods });
      await new Promise((z) => setTimeout(z));
    }
  }
  mesh(d, tp, tn, count) {
    const g = new THREE.BufferGeometry(),
      A = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    A('position', d.pos, 3);
    A('normal', d.nor, 3);
    A('color', d.col, 3);
    A(
      'aV',
      Float32Array.from({ length: d.n }, (_, i) => i),
      1,
    );
    A('aCl', d.cl, 1);
    g.setIndex(d.idx);
    const ph = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2),
      tone = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    ph.setUsage(THREE.DynamicDrawUsage);
    tone.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPh', ph);
    g.setAttribute('aTone', tone);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
      );
      s.uniforms.tP = { value: tp };
      s.uniforms.tN = { value: tn };
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
        uniform highp sampler2D tP, tN; attribute float aV, aCl; attribute vec2 aPh; attribute vec3 aTone;
        vec3 baked(sampler2D t) { float f = fract(aPh.x) * ${FRAMES}.; int a = int(f), b = (a + 1) % ${FRAMES}; return mix(texelFetch(t, ivec2(int(aV), a), 0).xyz, texelFetch(t, ivec2(int(aV), b), 0).xyz, fract(f)); }`,
        )
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(vec3(aPh.y), aTone, aCl);')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = baked(tN);')
        .replace('#include <begin_vertex>', 'vec3 transformed = baked(tP);');
    };
    const m = new THREE.InstancedMesh(g, mat, count);
    m.count = 0;
    m.visible = false;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(m);
    return { m, ph, tone, count, tris: d.idx.length / 3 };
  }
  start() {
    this.on = true;
    this.onStart?.();
    this.groups.forEach((g) =>
      g.lods.forEach((l) => {
        l.m.visible = true;
      }),
    );
    this.flags.forEach((f) => {
      f.visible = true;
    });
  }
  spot(o, x) {
    const R = PLACES.ridge,
      X = R.x + 95 - x,
      bend = Math.sin(x * 0.025 + o.col) * 7;
    return [X, R.z - 42 - o.col * 10 + o.l * 2.6 + bend];
  }
  /** At Amba Alagi the regiments climb both flanks toward `front`, then hold the ground they have won. */
  slot(o) {
    if (o.slot) return o.slot;
    const s = o.col % 2 ? 1 : -1,
      lane = 24 + (o.col > 1 ? 15 : 0) + Math.abs(o.l) * 7;
    return (o.slot = { x: s * lane + (o.ph ?? 0.5) * 5, back: (1 - o.x / 190) * 78, z: 176 - (o.x / 190) * 50, step: 0 });
  }
  charge(dt, cam, camera) {
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      U = new THREE.Vector3(0, 1, 0),
      S = new THREE.Vector3(),
      P = new THREE.Vector3(),
      F = new THREE.Frustum(),
      B = new THREE.Sphere(new THREE.Vector3(), 1.6),
      front = this.front ?? 120;
    camera.updateMatrixWorld();
    F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const go = (o, k) => {
      const s = this.slot(o),
        goal = Math.max(front, front + s.back - 8),
        d = s.z - goal;
      if (d > 0.3) {
        const v = Math.min(3.1 * (o.s || 1), 0.6 + d) * dt;
        s.z -= v;
        s.step += v;
      }
      s.X = s.x + Math.sin(s.z * 0.05 + k) * 2.4;
      return s;
    };
    for (const g of this.groups) {
      const k = [0, 0];
      for (const o of g.people) {
        const s = go(o, o.ph * 6);
        P.set(s.X, this.terrain.height(s.X, s.z), s.z);
        B.center.copy(P);
        B.center.y += 1;
        if (!F.intersectsSphere(B)) continue;
        const q = P.distanceTo(cam) < 34 && k[0] < g.lods[0].count ? 0 : 1,
          L = g.lods[q],
          i = k[q]++;
        Q.setFromAxisAngle(U, Math.PI + Math.sin(o.ph * 40) * 0.25);
        L.m.setMatrixAt(i, M.compose(P, Q, S.setScalar(o.s)));
        L.ph.setXY(i, o.ph + (s.step * 0.7) / this.dur, o.skin);
        L.tone.setXYZ(i, ...o.tone);
      }
      g.lods.forEach((L, i) => {
        L.m.count = k[i];
        L.m.instanceMatrix.needsUpdate = L.ph.needsUpdate = L.tone.needsUpdate = true;
      });
    }
    this.banner.tick(dt);
    this.flags.forEach((f, i) => {
      const o = f.userData;
      o.ph ??= i / 9;
      const s = go(o, i);
      f.position.set(s.X, this.terrain.height(s.X, s.z), s.z);
      f.rotation.set(-0.1, 0, Math.sin(this.t * 1.3 + i) * 0.04);
    });
  }
  update(dt, cam, camera) {
    if (!this.on) return;
    this.t += dt;
    if (WORLD === 'home' ? cam.z > -40 : false) return;
    if (WORLD === 'alagi') return this.charge(dt, cam, camera);
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      U = new THREE.Vector3(0, 1, 0),
      S = new THREE.Vector3(),
      P = new THREE.Vector3(),
      F = new THREE.Frustum(),
      B = new THREE.Sphere(new THREE.Vector3(), 1.6);
    camera.updateMatrixWorld();
    F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const g of this.groups) {
      const k = [0, 0];
      for (const o of g.people) {
        const x = (o.x + this.t * o.v) % 190,
          [X, Z] = this.spot(o, x);
        P.set(X, this.terrain.height(X, Z), Z);
        B.center.copy(P);
        B.center.y += 1;
        if (!F.intersectsSphere(B)) continue;
        const q = P.distanceTo(cam) < 34 && k[0] < g.lods[0].count ? 0 : 1,
          L = g.lods[q],
          i = k[q]++,
          [X2, Z2] = this.spot(o, x + 0.5);
        Q.setFromAxisAngle(U, Math.atan2(X2 - X, Z2 - Z));
        L.m.setMatrixAt(i, M.compose(P, Q, S.setScalar(o.s)));
        L.ph.setXY(i, o.ph + (this.t * o.v * 0.86) / this.dur, o.skin);
        L.tone.setXYZ(i, ...o.tone);
      }
      g.lods.forEach((L, i) => {
        L.m.count = k[i];
        L.m.instanceMatrix.needsUpdate = L.ph.needsUpdate = L.tone.needsUpdate = true;
      });
    }
    this.banner.tick(dt);
    for (const f of this.flags) {
      const o = f.userData,
        x = (o.x + this.t * o.v) % 190,
        [X, Z] = this.spot(o, x);
      f.position.set(X, this.terrain.height(X, Z) + Math.abs(Math.sin(this.t * 3.6 + o.x)) * 0.04, Z);
      f.rotation.set(Math.sin(this.t * 1.8 + o.x) * 0.03, 0, Math.sin(this.t * 1.3 + o.x) * 0.03);
    }
    if (Math.random() < dt * 9) {
      const [X, Z] = this.spot({ l: 0, col: (Math.random() * 4) | 0 }, Math.random() * 190);
      this.fx.emit({
        x: X,
        y: this.terrain.height(X, Z) + 0.4,
        z: Z,
        vx: 0.5,
        vy: 0.35,
        life: 5,
        s0: 1,
        s1: 5,
        a: 0.13,
        r: 0.8,
        gr: 0.62,
        b: 0.42,
      });
    }
  }
}
