import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Assets } from '../core/Assets.js';
import { rng, fbm, smooth, noise } from '../core/noise.js';
import { pathMask, HALF } from './Terrain.js';
import { PLACES, TUKULS, HIDMOS, WORLD } from './layout.js';

import { wind, WIND_GLSL } from './Wind.js';
export { wind };
const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0);

/** Instances split into map cells so whole groves can be frustum-culled. */
export function scatterMesh(scene, geo, mat, list, { shadow = true, depth = null, cell = 85 } = {}) {
  const cells = new Map();
  for (const m of list) {
    const k = Math.floor(m.elements[12] / cell) + ',' + Math.floor(m.elements[14] / cell);
    (cells.get(k) || cells.set(k, []).get(k)).push(m);
  }
  for (const l of cells.values()) {
    const I = new THREE.InstancedMesh(geo, mat, l.length);
    l.forEach((t, i) => I.setMatrixAt(i, t));
    I.castShadow = shadow;
    I.receiveShadow = true;
    if (depth) I.customDepthMaterial = depth;
    I.computeBoundingSphere();
    scene.add(I);
  }
}

/* ----------------------------------------------------------------- grass */
function tuft(blades, seed) {
  const r = rng(seed),
    pos = [],
    uv = [],
    idx = [],
    nor = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28,
      d = Math.sqrt(r()) * 0.3,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      h = 0.26 + r() * 0.44,
      w = 0.01 + r() * 0.01,
      f = r() * 6.28,
      lean = 0.1 + r() * 0.24,
      dx = Math.cos(f),
      dz = Math.sin(f),
      k = pos.length / 3,
      tone = r();
    for (const [t, ww] of [
      [0, 1],
      [0.5, 0.8],
    ])
      for (const s of [-1, 1]) {
        pos.push(x + dz * w * s * ww + dx * lean * t * t * h, h * t, z - dx * w * s * ww + dz * lean * t * t * h);
        uv.push(tone, t);
        nor.push(dx * 0.3, 1, dz * 0.3);
      }
    pos.push(x + dx * lean * h, h * (1 - lean * 0.4), z + dz * lean * h);
    uv.push(tone, 1);
    nor.push(dx * 0.3, 1, dz * 0.3);
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function flower(seed) {
  // adey abeba (Bidens macroptera), the golden daisy of the Ethiopian new year
  const r = rng(seed),
    pos = [],
    col = [],
    idx = [],
    nor = [],
    Y = [0.95, 0.62, 0.03];
  for (let f = 0; f < 5; f++) {
    const x = (r() - 0.5) * 0.5,
      z = (r() - 0.5) * 0.5,
      h = 0.3 + r() * 0.3,
      k = pos.length / 3;
    pos.push(x - 0.004, 0, z, x + 0.004, 0, z, x, h, z);
    for (let i = 0; i < 3; i++) {
      col.push(0.12, 0.2, 0.04);
      nor.push(0, 1, 0);
    }
    idx.push(k, k + 1, k + 2);
    const tx = (r() - 0.5) * 0.5,
      tz = (r() - 0.5) * 0.5;
    for (let p = 0; p < 7; p++) {
      const a = (p / 7) * 6.283,
        b = a + 0.33,
        c = a - 0.33,
        R = 0.032,
        m = pos.length / 3;
      const pt = (aa, rr) => [x + Math.cos(aa) * rr, h + Math.cos(aa) * rr * tx + Math.sin(aa) * rr * tz, z + Math.sin(aa) * rr];
      pos.push(x, h, z, ...pt(c, R * 0.7), ...pt(a, R), ...pt(b, R * 0.7));
      col.push(0.45, 0.18, 0.01, ...Y, ...Y, ...Y);
      for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
      idx.push(m, m + 1, m + 2, m, m + 2, m + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function swayMaterial(isGrass) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: !isGrass });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uT, uFar, uFlow; uniform vec2 uDir; uniform vec3 uWho; varying vec2 vG; varying float vMix;' +
          WIND_GLSL,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp = modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.); float hgt = max(position.y, 0.);
        float gust = gustAt(wp.xz, uDir, uFlow), own = fract(sin(dot(floor(wp.xz*3.), vec2(12.99,78.23)))*43758.5); vec2 sway = (uDir*(.05 + .40*gust + .07*(.3+gust)*sin(uT*(4.5+own*3.) + own*6.28)) + vec2(-uDir.y,uDir.x)*.06*(.3+gust)*sin(uT*(3.7+own*2.) + own*9.)) * hgt*hgt*1.7;
        vec2 away = wp.xz - uWho.xz; float dd = length(away); sway += away/max(dd,.05) * smoothstep(.75,.15,dd) * hgt * .9;
        float camD = distance(wp.xyz, cameraPosition); float fade = 1. - smoothstep(uFar*.68, uFar, camD); transformed.y *= fade; transformed.xz *= mix(.2,1.,fade);
        mat3 gim = mat3(instanceMatrix); transformed += (transpose(gim) * vec3(sway.x, -length(sway)*.35, sway.y)) / dot(gim[0],gim[0]);
        vG = ${isGrass ? 'uv' : 'vec2(.5, hgt)'}; vMix = fract(sin(dot(wp.xz, vec2(12.9,78.2)))*437.5)*.35 + .65*(sin(wp.x*.13)*sin(wp.z*.11+1.)*.5+.5);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vG; varying float vMix;')
      .replace(
        '#include <color_fragment>',
        isGrass
          ? `vec3 dry = mix(vec3(.24,.155,.055), vec3(.72,.53,.24), vG.y), grn = mix(vec3(.10,.115,.03), vec3(.42,.44,.13), vG.y);
        diffuseColor.rgb = mix(dry, grn, smoothstep(.30,.80, vMix*.8 + vG.x*.35)) * (.72 + .5*vG.x);`
          : '#include <color_fragment>',
      )
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;',
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight += diffuseColor.rgb * directionalLights[0].color * .05 * vG.y;\n#include <opaque_fragment>',
      );
  };
  return m;
}
/** Grass is built in tiles on demand around the player and kept in a small cache. */
export class Grass {
  constructor(terrain, collision, q) {
    this.t = terrain;
    this.c = collision;
    this.q = q;
    this.tiles = new Map();
    this.group = new THREE.Group();
    this.size = 14;
    this.range = wind.uFar.value = q.grassRange;
    this.geo = [tuft(q.blades, 3), tuft(q.blades, 9)];
    this.mat = swayMaterial(true);
    this.fg = flower(4);
    this.fm = swayMaterial(false);
  }
  tile(i, j) {
    const r = rng(i * 7349 + j * 9151 + 77),
      s = this.size,
      g = new THREE.Group(),
      A = [[], []],
      F = [];
    for (let n = 0; n < this.q.grass; n++) {
      const x = (i + r()) * s,
        z = (j + r()) * s;
      if (Math.abs(x) > HALF - 4 || Math.abs(z) > HALF - 4) continue;
      const pm = pathMask(x, z),
        dens = smooth(0.3, 0.58, fbm(x * 0.06, z * 0.06, 3));
      if (r() < pm * 1.5 || r() > 0.42 + dens * 0.9) continue;
      const ny = this.t.normal(x, z, P).y;
      if (ny < 0.8) continue;
      if (this.c.blocked(x, z, 0.15)) continue;
      const y = this.t.height(x, z),
        k = (0.55 + r() * 0.65) * (0.55 + dens * 0.65) * (1 - pm * 0.6);
      Q.setFromAxisAngle(UP, r() * 6.28);
      M4.compose(P.set(x, y - 0.02, z), Q, S.set(k * 1.25, k, k * 1.25));
      (noise(x * 0.09 + 60, z * 0.09) > 0.6 && r() < 0.2 ? F : A[r() < 0.5 ? 0 : 1]).push(...M4.elements);
    }
    const mk = (geo, mat, a) => {
      if (!a.length) return;
      const m = new THREE.InstancedMesh(geo, mat, a.length / 16);
      m.instanceMatrix.array.set(a);
      m.computeBoundingSphere();
      m.receiveShadow = true;
      g.add(m);
    };
    mk(this.geo[0], this.mat, A[0]);
    mk(this.geo[1], this.mat, A[1]);
    mk(this.fg, this.fm, F);
    this.group.add(g);
    return g;
  }
  update(p, budget = 2) {
    const s = this.size,
      ci = Math.floor(p.x / s),
      cj = Math.floor(p.z / s),
      R = Math.ceil(this.range / s),
      want = [];
    for (let j = -R; j <= R; j++)
      for (let i = -R; i <= R; i++) {
        const d = Math.hypot((ci + i + 0.5) * s - p.x, (cj + j + 0.5) * s - p.z);
        if (d < this.range + s * 0.7) want.push([d, ci + i, cj + j]);
      }
    want.sort((a, b) => a[0] - b[0]);
    const seen = new Set();
    for (const [, i, j] of want) {
      const k = i + ',' + j;
      seen.add(k);
      let g = this.tiles.get(k);
      if (!g) {
        if (budget-- <= 0) continue;
        g = this.tile(i, j);
        this.tiles.set(k, g);
      }
      g.visible = true;
    }
    for (const [k, g] of this.tiles)
      if (!seen.has(k)) {
        g.visible = false;
        if (this.tiles.size > 130) {
          g.children.forEach((m) => m.dispose());
          this.group.remove(g);
          this.tiles.delete(k);
        }
      }
  }
}

/* ----------------------------------------------------------------- trees */
function leafTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    r = rng(kind === 'acacia' ? 5 : 11);
  for (let n = 0; n < (kind === 'acacia' ? 46 : 60); n++) {
    const a = r() * 6.28,
      d = Math.sqrt(r()) * 96,
      x = 128 + Math.cos(a) * d,
      y = 128 + Math.sin(a) * d,
      dir = r() * 6.28;
    g.save();
    g.translate(x, y);
    g.rotate(dir);
    const l = 60 + r() * 60,
      v = 40 + r() * 34,
      col = (k) =>
        kind === 'acacia'
          ? `rgb(${(v * 1.55 * k) | 0},${(v * 1.75 * k) | 0},${(v * 0.55 * k) | 0})`
          : `rgb(${(v * 1.0 * k) | 0},${(v * 1.45 * k) | 0},${(v * 0.5 * k) | 0})`;
    if (kind === 'acacia') {
      g.strokeStyle = col(0.7);
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(14, 0);
      g.stroke();
      for (let i = 0; i < 9; i++)
        for (const s of [-1, 1]) {
          g.fillStyle = col(0.75 + r() * 0.7);
          g.save();
          g.translate(i * 3.4 - 10, 0);
          g.rotate(s * (1.0 + r() * 0.3));
          g.beginPath();
          g.ellipse(7, 0, 7.5, 2.0, 0, 0, 7);
          g.fill();
          g.restore();
        }
    } else {
      g.fillStyle = col(0.7 + r() * 0.8);
      g.beginPath();
      g.ellipse(0, 0, l * 0.15, l * 0.075, 0, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(190,200,110,.35)';
      g.beginPath();
      g.moveTo(-l * 0.13, 0);
      g.lineTo(l * 0.13, 0);
      g.stroke();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function branch(a, b, r0, r1, seg = 6) {
  {
    const q = b
      .clone()
      .sub(a)
      .normalize()
      .multiplyScalar(r0 * 0.55);
    a = a.clone().sub(q);
    b = b.clone().add(q);
  }
  const d = b.clone().sub(a),
    l = d.length(),
    g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, true);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(r0 * 5)), uv.getY(i) * l * 0.5);
  g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}
/** kind: 'acacia' umbrella thorn, 'warka' broad sycamore fig, 'olive' small rounded highland tree. */
function makeTree(kind, seed, detail) {
  const r = rng(seed),
    wood = [],
    tips = [],
    T = {
      acacia: { h: 5.4, n: 3, rad: 0.2, spread: 1.0, up: 0.52, len: 2.0, dec: 0.8, top: 0.32, card: 1.35 },
      warka: { h: 9.5, n: 4, rad: 0.62, spread: 0.85, up: 0.75, len: 3.1, dec: 0.8, top: 0.62, card: 2.3 },
      olive: { h: 4.2, n: 3, rad: 0.17, spread: 0.75, up: 0.8, len: 1.3, dec: 0.76, top: 0.85, card: 1.2 },
    }[kind];
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  (function grow(p, d, len, rad, lvl) {
    const mid = p
        .clone()
        .addScaledVector(d, len * 0.5)
        .add(v((r() - 0.5) * len * 0.16, (r() - 0.5) * len * 0.08, (r() - 0.5) * len * 0.16)),
      e = p.clone().addScaledVector(d, len);
    wood.push(branch(p, mid, rad, rad * 0.86, lvl > 2 ? 4 : 7), branch(mid, e, rad * 0.86, rad * 0.7, lvl > 2 ? 4 : 7));
    if (lvl >= T.n) {
      tips.push(e);
      return;
    }
    if (lvl === T.n - 1) tips.push(mid.clone());
    const k = lvl === 0 ? 4 : 3,
      off = r() * 6.28;
    for (let i = 0; i < k; i++) {
      const a = off + (i / k) * 6.28 + (r() - 0.5) * 0.7,
        s = T.spread * (0.65 + r() * 0.6),
        nd = v(d.x * 0.6 + Math.cos(a) * s, d.y * 0.35 + T.up * (0.5 + r() * 0.6), d.z * 0.6 + Math.sin(a) * s).normalize();
      grow(e, nd, len * T.dec * (0.75 + r() * 0.45), rad * 0.62, lvl + 1);
    }
  })(v(0, -0.3, 0), v((r() - 0.5) * 0.22, 1, (r() - 0.5) * 0.22).normalize(), T.h * (kind === 'warka' ? 0.26 : 0.38), T.rad, 0);
  let top = 0,
    cx = 0,
    cz = 0;
  for (const t of tips) {
    top = Math.max(top, t.y);
    cx += t.x / tips.length;
    cz += t.z / tips.length;
  }
  const pos = [],
    nor = [],
    uv = [],
    idx = [],
    per = Math.round((kind === 'warka' ? 7 : 5) * detail),
    n = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (const t of tips)
    for (let i = 0; i < per; i++) {
      const c = v(t.x + (r() - 0.5) * T.card * 1.2, t.y + (r() - 0.3) * T.card * T.top * 0.9, t.z + (r() - 0.5) * T.card * 1.2),
        s = (T.card * (0.65 + r() * 0.6) * 0.5) / Math.sqrt(detail);
      n.set((r() - 0.5) * 1.5, kind === 'acacia' ? 1.1 : 0.7, (r() - 0.5) * 1.5).normalize();
      a.set(r() - 0.5, r() - 0.5, r() - 0.5)
        .cross(n)
        .normalize();
      b.crossVectors(n, a);
      const k = pos.length / 3,
        out = v(c.x - cx, (c.y - top + T.h * 0.32) * 1.5, c.z - cz).normalize();
      out.y = Math.abs(out.y) * 0.5 + out.y * 0.5 + 0.25;
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        pos.push(c.x + (a.x * x + b.x * y) * s, c.y + (a.y * x + b.y * y) * s, c.z + (a.z * x + b.z * y) * s);
        nor.push(out.x, out.y, out.z);
        uv.push(x * 0.5 + 0.5, y * 0.5 + 0.5);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  const L = new THREE.BufferGeometry();
  L.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  L.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  L.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  L.setIndex(idx);
  return { wood: mergeGeometries(wood), leaf: L };
}
/** Kolkual: Euphorbia candelabrum, the giant succulent of the northern highlands. */
function euphorbia(seed) {
  const r = rng(seed),
    g = [],
    rib = (a, b, rad) => {
      const c = branch(a, b, rad, rad * 0.92, 10),
        p = c.attributes.position,
        ax = b.clone().sub(a).normalize(),
        v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).sub(a);
        const al = ax.clone().multiplyScalar(v.dot(ax));
        v.sub(al)
          .multiplyScalar(i % 2 ? 1.22 : 0.72)
          .add(al)
          .add(a);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      return c;
    };
  const V = (x, y, z) => new THREE.Vector3(x, y, z),
    trunk = branch(V(0, -0.2, 0), V(0, 1.7, 0), 0.22, 0.17, 9),
    top = 4.6 + r();
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      y = 1.35 + (i / 17) * 1.3,
      out = 1.6 - (i / 17) * 1.25 + r() * 0.2,
      e = V(Math.cos(a) * out, y + 0.5 + out * 0.12, Math.sin(a) * out);
    g.push(rib(V(Math.cos(a) * 0.1, y, Math.sin(a) * 0.1), e, 0.085));
    const h = top - out * 0.75 - r() * 0.5;
    g.push(
      rib(e, V(e.x * 1.08, y + (h - y) * 0.55, e.z * 1.08), 0.1),
      rib(V(e.x * 1.08, y + (h - y) * 0.55, e.z * 1.08), V(e.x * 1.12, h, e.z * 1.12), 0.095),
    );
  }
  const m = mergeGeometries(g);
  m.computeVertexNormals();
  return { wood: trunk, leaf: m };
}
/** Tid: the East African juniper that shades highland churchyards. */
function juniper(seed) {
  const r = rng(seed),
    pos = [],
    nor = [],
    uv = [],
    idx = [];
  const n = new THREE.Vector3();
  for (let i = 0; i < 230; i++) {
    const t = Math.pow(r(), 0.85),
      y = 1.1 + t * 7.4,
      R = (1 - t) * 1.75 + 0.12,
      a = r() * 6.28,
      d = R * (0.45 + 0.6 * r()),
      s = 0.55 * (1.15 - t * 0.6),
      k = pos.length / 3,
      tx = -Math.sin(a),
      tz = Math.cos(a);
    n.set(Math.cos(a), 0.45, Math.sin(a)).normalize();
    const c = [Math.cos(a) * d, y, Math.sin(a) * d],
      tw = (r() - 0.5) * 1.2;
    for (const [x, q] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(c[0] + (tx * x + Math.cos(a) * q * tw * 0.5) * s, c[1] + q * s * 1.15, c[2] + (tz * x + Math.sin(a) * q * tw * 0.5) * s);
      nor.push(n.x, n.y, n.z);
      uv.push(x * 0.5 + 0.5, q * 0.5 + 0.5);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const L = new THREE.BufferGeometry();
  L.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  L.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  L.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  L.setIndex(idx);
  return { wood: branch(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, 7.6, 0), 0.2, 0.04, 7), leaf: L };
}

function leafMaterial(tex, color, amp) {
  const m = new THREE.MeshStandardMaterial({ map: tex, color, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = wind.uT;
    s.uniforms.uDir = wind.uDir;
    s.uniforms.uFlow = wind.uFlow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT, uFlow; uniform vec2 uDir;' + WIND_GLSL)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      { float ph = dot(instanceMatrix[3].xz, vec2(.3,.2)), gu = gustAt(instanceMatrix[3].xz, uDir, uFlow); vec3 lean = vec3(uDir.x, 0., uDir.y) * mat3(instanceMatrix); lean /= max(length(lean), .001); // wind direction in the tree's own space
        transformed += lean * ${amp.toFixed(3)}*position.y*(.05 + .20*gu + .05*(.4+gu)*sin(uT*1.7+ph)) + (.008 + .026*gu)*sin(uT*(5.+ph*.1)+position.yzx*5.+ph); }`,
      );
    // card normals describe the whole crown, so ignore which side of a card faces us; add light glowing through leaves
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;',
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight += diffuseColor.rgb * vec3(1.,.95,.45) * directionalLights[0].color * .055 * (1. - saturate(dot(normal, directionalLights[0].direction)));\n#include <opaque_fragment>',
      );
  };
  return m;
}
const depth = (tex) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.42 });

/** Plants highland trees outside the map. Each place is { kind: 'olive' | 'juniper', x, y, z, size }. */
export function plantGrove(parent, places, detail = 0.6) {
  const bark = new THREE.MeshStandardMaterial({ ...Assets.pair('bark'), color: 0xc9a98a, roughness: 0.95 });
  const leaves = leafTexture('broad');
  const kinds = {
    olive: { tree: makeTree('olive', 13, detail), leaf: leafMaterial(leaves, 0xb9c28e, 0.4) },
    juniper: { tree: juniper(8), leaf: leafMaterial(leaves, 0x7f9560, 0.3) },
  };
  for (const [name, { tree, leaf }] of Object.entries(kinds)) {
    const list = places
      .filter(({ kind }) => kind === name)
      .map(({ x, y, z, size }) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromAxisAngle(UP, x * 7 + z),
          new THREE.Vector3(size, size * (0.9 + ((x * x) % 0.25)), size),
        ),
      );
    if (!list.length) continue;
    scatterMesh(parent, tree.wood, bark, list, { cell: 40 });
    scatterMesh(parent, tree.leaf, leaf, list, { cell: 40, depth: depth(leaves) });
  }
}

export async function plantWorld(scene, terrain, col, q) {
  const bark = new THREE.MeshStandardMaterial({ ...Assets.pair('bark'), color: 0xc9a98a, roughness: 0.95 }),
    aT = leafTexture('acacia'),
    oT = leafTexture('broad');
  const succ = new THREE.MeshStandardMaterial({ color: 0x5f7338, roughness: 0.6 });
  const add = (parts, mats, list, tex, shadow = true) => {
    if (!list.length) return;
    const mk = (g, m, d) => scatterMesh(scene, g, m, list, { shadow, depth: d });
    mk(parts.wood, mats[0]);
    mk(parts.leaf, mats[1], tex && depth(tex));
  };
  const at = (x, z, s, a, sy = s) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, terrain.height(x, z) - 0.05, z),
      new THREE.Quaternion().setFromAxisAngle(UP, a),
      new THREE.Vector3(s, sy, s),
    );
  const r = rng(2024),
    D = q.leaf,
    clear = (x, z, m) => {
      if (pathMask(x, z) > 0.05 || (WORLD === 'home' && Math.hypot(x, z) < 13 + m)) return false;
      for (const t of TUKULS) if (Math.hypot(x - t.x, z - t.z) < t.r + 2.2 + m) return false;
      for (const t of HIDMOS) if (Math.hypot(x - t.x, z - t.z) < t.w * 0.6 + 2 + m) return false;
      return (
        !col.blocked(x, z, 0.5 + m) &&
        Math.hypot(x - PLACES.meadow.x, z - PLACES.meadow.z) > 13 &&
        Math.hypot(x - PLACES.ridge.x, z - PLACES.ridge.z) > 18 &&
        Math.hypot(x - PLACES.church.x, z - PLACES.church.z) > 13
      );
    };
  const scatter = (n, R0, R1, m, rad, fn) => {
    const o = [];
    for (let k = 0; k < n * 12 && o.length < n; k++) {
      const a = r() * 6.28,
        d = R0 + Math.pow(r(), 0.75) * (R1 - R0),
        x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (
        Math.abs(x) > HALF - 8 ||
        Math.abs(z) > HALF - 8 ||
        terrain.normal(x, z).y < 0.82 ||
        !clear(x, z, m) ||
        (WORLD === 'home' ? z < -115 && Math.abs(x - 24) < 70 : rad && z < 100 && Math.abs(x) < 40)
      )
        continue;
      const s = fn();
      o.push(at(x, z, s, r() * 6.28, s * (0.9 + r() * 0.2)));
      if (rad) col.circle(x, z, rad * s);
    }
    return o;
  };
  const aM = leafMaterial(aT, 0xe8dc9c, 0.5),
    wM = leafMaterial(oT, 0xc6d08a, 0.35),
    oM = leafMaterial(oT, 0xb9c28e, 0.4),
    jM = leafMaterial(oT, 0x7f9560, 0.3);
  for (const s of [1, 2, 3])
    add(
      makeTree('acacia', s * 31, D),
      [bark, aM],
      scatter(26, 24, 255, 0, 0.32, () => 0.8 + r() * 0.65),
      aT,
    );
  const big =
    WORLD === 'home'
      ? [
          [PLACES.meadow.x - 9, PLACES.meadow.z + 6, 1.15],
          [-9.5, -9.5, 0.95],
          [48, -8, 1],
        ]
      : [
          [PLACES.meadow.x - 13, PLACES.meadow.z + 8, 1.15],
          [34, 160, 1],
        ];
  for (const [x, z, s] of big) col.circle(x, z, 0.8 * s);
  add(
    makeTree('warka', 77, D),
    [bark, wM],
    big.map(([x, z, s], i) => at(x, z, s, i * 2)),
    oT,
  );
  add(
    makeTree('olive', 13, D),
    [bark, oM],
    scatter(95, 18, 262, 0, 0.3, () => 0.75 + r() * 0.7),
    oT,
  );
  add(
    euphorbia(5),
    [bark, succ],
    scatter(34, 22, 230, 0, 0.35, () => 0.7 + r() * 0.6),
  );
  const jun = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.28 + r() * 0.15,
      d = 14.5 + r() * 9,
      x = PLACES.church.x + Math.cos(a) * d,
      z = PLACES.church.z + Math.sin(a) * d;
    if (pathMask(x, z) > 0.1 || col.blocked(x, z, 0.6)) continue;
    const s = 0.85 + r() * 0.6;
    jun.push(at(x, z, s, r() * 6));
    col.circle(x, z, 0.35 * s);
  }
  add(juniper(8), [bark, jM], jun, oT);

  /* scanned rocks and shrubs */
  const [bA, bB, sA, sB] = await Promise.all(['boulderA', 'boulderB', 'shrubA', 'shrubB'].map((n) => Assets.model(n)));
  const inst = (gltf, list, shadow, tint) =>
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.updateWorldMatrix(true, false);
      const m = o.material.clone();
      if (tint) m.color.set(tint);
      if (m.alphaTest || m.transparent) {
        m.alphaTest = 0.4;
        m.transparent = false;
      }
      scatterMesh(
        scene,
        o.geometry,
        m,
        list.map((t) => t.clone().multiply(o.matrixWorld)),
        { shadow },
      );
    });
  const norm = (g) => {
    const b = new THREE.Box3().setFromObject(g.scene),
      s = b.getSize(new THREE.Vector3());
    return 1 / Math.max(s.x, s.z);
  };
  const nA = norm(bA),
    nB = norm(bB),
    rocks = (n, k, lo, hi) => {
      const o = [];
      for (let i = 0; i < n * 10 && o.length < n; i++) {
        const a = r() * 6.28,
          d = 20 + Math.pow(r(), 0.7) * 230,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d;
        if (Math.abs(x) > HALF - 6 || Math.abs(z) > HALF - 6 || !clear(x, z, 0.3)) continue;
        const s = lo + Math.pow(r(), 3) * (hi - lo),
          M = new THREE.Matrix4().compose(
            new THREE.Vector3(x, terrain.height(x, z) - s * 0.12, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4)),
            new THREE.Vector3(s * k, s * k * (0.8 + r() * 0.5), s * k),
          );
        o.push(M);
        if (s > 0.6) col.circle(x, z, s * 0.4, terrain.height(x, z) + s * 0.45);
      }
      return o;
    };
  inst(bA, rocks(q.rocks, nA, 0.35, 4.2), true, 0xf0d2b0);
  inst(bB, rocks(q.rocks, nB, 0.3, 3.4), true, 0xf0d2b0);
  const nS = norm(sA),
    nT = norm(sB);
  inst(
    sA,
    scatter(q.shrubs, 16, 190, -0.5, 0, () => (0.7 + r() * 0.9) * nS),
    false,
    0xe6dba8,
  );
  inst(
    sB,
    scatter(q.shrubs, 16, 190, -0.5, 0, () => (0.6 + r() * 0.8) * nT),
    false,
    0xe6dba8,
  );
}
