import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Assets } from '../core/Assets.js';
import { rng, noise } from '../core/noise.js';
import { TUKULS, HIDMOS, WALLS, PLACES, WORLD } from './layout.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The direction the mosque's door faces: toward the village. */
export const MOSQUE_DOOR = -1.0;
/** Collects static geometry per material so a whole village costs a handful of draw calls. */
export class Batch {
  constructor() {
    this.m = new Map();
  }
  add(mat, g, x = 0, y = 0, z = 0, a = 0) {
    if (a) g.rotateY(a);
    g.translate(x, y, z);
    g = g.index ? g.toNonIndexed() : g;
    for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    (this.m.get(mat) || this.m.set(mat, []).get(mat)).push(g);
  }
  flush(scene) {
    for (const [mat, l] of this.m) {
      const m = new THREE.Mesh(mergeGeometries(l), mat);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      scene.add(m);
    }
  }
}
function geo(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function box(w, h, d, s = 0.5) {
  const g = new THREE.BoxGeometry(w, h, d),
    u = g.attributes.uv,
    n = g.attributes.normal,
    p = g.attributes.position;
  for (let i = 0; i < u.count; i++) {
    const ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i));
    u.setXY(i, (ax > 0.5 ? p.getZ(i) : p.getX(i)) * s, (ay > 0.5 ? p.getZ(i) : p.getY(i)) * s);
  }
  return g;
}
/** Curved, slightly uneven masonry ring with an optional doorway centred on +z. */
export function ring(R, h, door = 0, thick = 0.38, uvs = 0.42, bulge = 0.05) {
  const pos = [],
    uv = [],
    idx = [],
    A = 72,
    B = 6,
    a0 = door ? Math.asin(door / 2 / R) : 0,
    span = Math.PI * 2 - a0 * 2;
  const sheet = (r, flip) => {
    const b = pos.length / 3;
    for (let j = 0; j <= B; j++)
      for (let i = 0; i <= A; i++) {
        const a = a0 + (i / A) * span,
          y = -0.6 + (j / B) * (h + 0.6),
          rr = r + (flip ? 0 : (noise(a * 9 + R * 7, y * 2.3) - 0.5) * bulge * 2 - y * 0.02);
        pos.push(Math.sin(a) * rr, y, Math.cos(a) * rr);
        uv.push(a * R * uvs, y * uvs);
      }
    for (let j = 0; j < B; j++)
      for (let i = 0; i < A; i++) {
        const k = b + j * (A + 1) + i,
          q = [k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1];
        idx.push(...(flip ? q.reverse() : q));
      }
  };
  sheet(R, false);
  if (door) sheet(R - thick, true);
  return geo(pos, uv, idx);
}
/** Thatch: stacked, sagging courses with a ragged lip on each. */
export function thatch(R, H, courses, seed) {
  const r = rng(seed),
    pos = [],
    uv = [],
    idx = [],
    A = 88;
  const prof = [];
  for (let c = 0; c < courses; c++) {
    const t0 = c / courses,
      t1 = (c + 1) / courses,
      rad = (t) => R * (1 - t) * (1 + 0.1 * Math.sin(t * Math.PI)) + 0.05;
    prof.push(
      [rad(t0), t0 * H - 0.1, 1],
      [rad(t0) + 0.02, t0 * H + 0.02, 0.5],
      [rad((t0 + t1) / 2), ((t0 + t1) / 2) * H, 0],
      [rad(t1) + 0.035, t1 * H - 0.05, 0],
    );
  }
  let L = 0;
  prof.forEach(([rr, y, lip], j) => {
    if (j) L += Math.hypot(rr - prof[j - 1][0], y - prof[j - 1][1]);
    for (let i = 0; i <= A; i++) {
      const a = (i / A) * 6.28318,
        w = i % A,
        n = noise(w * 0.55 + seed, j * 0.9) - 0.5,
        f = ((lip * ((w * 7919 + j * 31) % 17)) / 17) * 0.13;
      const q = rr + n * 0.11;
      pos.push(Math.sin(a) * q, y - f + n * 0.05, Math.cos(a) * q);
      uv.push((i / A) * Math.round(R * 2.2), L * 0.42);
    }
  });
  for (let j = 0; j < prof.length - 1; j++)
    for (let i = 0; i < A; i++) {
      const k = j * (A + 1) + i;
      idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1);
    }
  const main = geo(pos, uv, idx),
    sp = [],
    su = [],
    si = []; // loose straws under the eave
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.283,
      rr = R * (0.985 + r() * 0.03),
      l = 0.12 + r() * 0.22,
      w = 0.01 + r() * 0.014,
      k = sp.length / 3,
      x = Math.sin(a) * rr,
      z = Math.cos(a) * rr,
      tx = Math.cos(a) * w,
      tz = -Math.sin(a) * w,
      y = -0.05 + r() * 0.06;
    sp.push(x - tx, y, z - tz, x + tx, y, z + tz, x + Math.sin(a) * l * 0.35, y - l, z + Math.cos(a) * l * 0.35);
    su.push(i * 0.013, 0, i * 0.013 + 0.02, 0, i * 0.013, 0.2);
    si.push(k, k + 2, k + 1);
  }
  return mergeGeometries([main, geo(sp, su, si)]);
}
function drystone(pts, terrain, h, w, seed) {
  const pos = [],
    uv = [],
    idx = [],
    P = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1],
      [bx, bz] = pts[i],
      n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.45);
    for (let k = i > 1 ? 1 : 0; k <= n; k++) P.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  let L = 0;
  P.forEach(([x, z], i) => {
    const q = P[Math.min(P.length - 1, i + 1)],
      p = P[Math.max(0, i - 1)],
      l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nx = -(q[1] - p[1]) / l,
      nz = (q[0] - p[0]) / l;
    if (i) L += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
    const y = terrain.height(x, z),
      end = Math.min(i, P.length - 1 - i),
      hh = h * (0.82 + noise(i * 0.45 + seed, seed) * 0.42) * Math.min(1, 0.45 + end * 0.2),
      sec = [
        [-1.1, -0.4],
        [-1, hh * 0.45],
        [-0.78, hh * 0.93],
        [0, hh],
        [0.78, hh * 0.93],
        [1, hh * 0.45],
        [1.1, -0.4],
      ];
    sec.forEach(([s, v], j) => {
      const o = (s * w) / 2 + (noise(i * 0.9 + j * 5, seed + j) - 0.5) * 0.13;
      const c = [0, 0.55, 1.0, 1.28, 1.56, 2.0, 2.5][j] * h;
      pos.push(x + nx * o, y + v + (noise(i * 1.3, j + seed) - 0.5) * 0.08, z + nz * o);
      uv.push(L * 0.5, c * 0.5);
    });
  });
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < 6; j++) {
      const k = i * 7 + j;
      idx.push(k, k + 1, k + 7, k + 1, k + 8, k + 7);
    }
  for (const i of [0, (P.length - 1) * 7]) for (let j = 1; j < 6; j++) idx.push(...(i ? [i, i + j, i + j + 1] : [i, i + j + 1, i + j]));
  return geo(pos, uv, idx);
}

export async function buildVillage(scene, terrain, col) {
  const B = new Batch(),
    r = rng(99),
    std = (n, rx, o = {}) => new THREE.MeshStandardMaterial({ ...Assets.pair(n, rx), roughness: 0.95, ...o });
  const M = {
    stone: std('drystone', 0.95, { color: new THREE.Color(1.75, 1.62, 1.45), normalScale: V(1.5, 1.5, 0) }),
    masonry: std('masonry', 0.6, { color: new THREE.Color(1.35, 1.27, 1.15), normalScale: V(1.4, 1.4, 0) }),
    plaster: std('plaster', 1, { color: 0xe6b98a }),
    thatch: std('thatch', 1, { color: 0xffd894, side: THREE.DoubleSide, normalScale: V(1.6, 1.6, 0) }),
    wood: std('planks', 1, { color: 0xc9a27c }),
    bark: std('bark', 1, { color: 0xb08c6c }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0705, roughness: 1 }),
    rock: std('rock', 1, { color: new THREE.Color(1.25, 1.15, 1.0) }),
    straw: std('thatch', 1.4, { color: 0xffe2a0 }),
    leather: std('leather', 1, { color: 0xffffff }),
    white: std('plaster', 0.6, { color: 0xfff4e0 }),
    red: std('plaster', 1, { color: 0xb8432a }),
    green: std('plaster', 1, { color: 0x2f6b46 }),
    blue: std('plaster', 1, { color: 0x4d6f8a }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 0.9, roughness: 0.38 }),
  };
  const pole = (x0, y0, z0, x1, y1, z1, rad, seg = 6) => {
    const a = V(x0, y0, z0),
      d = V(x1, y1, z1).sub(a),
      l = d.length(),
      g = new THREE.CylinderGeometry(rad * 0.85, rad, l, seg);
    g.translate(0, l / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate(a.x, a.y, a.z);
    return g;
  };
  const doorway = (m, x, y, z, a, R, dw, dh) => {
    // plank door ajar in a timber frame, dark interior behind
    const put = (mat, g) => {
      g.translate(0, 0, R);
      B.add(mat, g, x, y, z, a);
    };
    for (const s of [-1, 1]) {
      const g = box(0.16, dh + 0.35, 0.46, 1);
      g.translate(s * (dw / 2 + 0.06), dh / 2 - 0.1, -0.16);
      put(M.wood, g);
    }
    let g = box(dw + 0.62, 0.17, 0.5, 1);
    g.translate(0, dh + 0.06, -0.16);
    put(M.wood, g);
    g = box(dw - 0.02, dh, 0.055, 1.1);
    g.translate(dw / 2 - 0.02, dh / 2, 0);
    g.rotateY(-0.42);
    g.translate(-dw / 2 + 0.03, 0, -0.22);
    put(M.wood, g);
    g = box(dw + 0.2, dh + 0.1, 0.05);
    g.translate(0, dh / 2, -0.55);
    put(M.dark, g);
    g = box(dw + 0.7, 0.16, 0.7, 0.6);
    g.translate(0, 0.02, 0.22);
    put(M.stone, g);
  };
  for (const [i, t] of TUKULS.entries()) {
    const y = terrain.height(t.x, t.z) + 0.05,
      dw = 0.98,
      dh = 1.72,
      mud = i % 3 === 2;
    B.add(mud ? M.plaster : M.stone, ring(t.r, t.h, dw), t.x, y, t.z, t.a);
    if (mud) B.add(M.stone, ring(t.r + 0.07, 0.42, dw + 0.1), t.x, y, t.z, t.a);
    doorway(M, t.x, y, t.z, t.a, t.r, dw, dh);
    const RH = t.r * 1.08;
    B.add(M.thatch, thatch(t.r + 0.78, RH, 5, i * 13 + 5), t.x, y + t.h - 0.08, t.z, r() * 6);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * 6.283;
      B.add(
        M.bark,
        pole(
          Math.sin(a) * (t.r - 0.1),
          t.h + 0.14,
          Math.cos(a) * (t.r - 0.1),
          Math.sin(a) * (t.r + 0.7),
          t.h - 0.2,
          Math.cos(a) * (t.r + 0.7),
          0.035,
          5,
        ),
        t.x,
        y,
        t.z,
      );
    }
    // gulelat: upturned clay pot sealing the roof peak
    const g = new THREE.LatheGeometry(
      [
        [0, 0.5],
        [0.05, 0.42],
        [0.06, 0.34],
        [0.16, 0.27],
        [0.2, 0.16],
        [0.15, 0.04],
        [0.24, -0.08],
      ]
        .map(([a, b]) => new THREE.Vector2(a, b))
        .reverse(),
      14,
    );
    B.add(M.red, g, t.x, y + t.h + RH - 0.02, t.z);
    col.circle(t.x, t.z, t.r + 0.08);
  }
  for (const [i, t] of HIDMOS.entries()) {
    // hidmo: Tigrayan stone house, heavy walls, flat earth roof on projecting beams
    const y = terrain.height(t.x, t.z) + 0.02,
      w = t.w / 2,
      d = t.d / 2,
      put = (m, g) => B.add(m, g, t.x, y, t.z, t.a),
      wall = (ww, x, z, rot, hh = t.h) => {
        const g = box(ww, hh + 0.7, 0.55, 0.42);
        g.rotateY(rot);
        g.translate(x, hh / 2 - 0.35, z);
        put(M.masonry, g);
      };
    wall(t.w, 0, -d, 0);
    wall(t.d, -w, 0, Math.PI / 2);
    wall(t.d, w, 0, Math.PI / 2);
    const dw = 1.1,
      side = (t.w - dw) / 2;
    wall(side, -(dw + side) / 2, d, 0);
    wall(side, (dw + side) / 2, d, 0);
    let g = box(dw, t.h - 2.0, 0.55, 0.42);
    g.translate(0, (t.h + 2.0) / 2, d);
    put(M.masonry, g);
    {
      const q = { x: t.x, z: t.z };
      doorway(M, q.x, y, q.z, t.a, d + 0.24, dw, 1.92);
    }
    for (const s of [-1, 1]) {
      g = box(0.5, 0.55, 0.1);
      g.translate(s * w * 0.55, 1.65, d + 0.24);
      put(M.dark, g);
      for (const e of [-1, 1]) {
        g = box(0.66, 0.09, 0.2, 1);
        g.translate(s * w * 0.55, 1.65 + e * 0.31, d + 0.25);
        put(M.wood, g);
      }
    }
    g = box(t.w + 0.95, 0.15, t.d + 0.95, 0.5);
    g.translate(0, t.h + 0.1, 0);
    put(M.wood, g);
    g = box(t.w + 0.85, 0.3, t.d + 0.85, 0.4);
    {
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + (noise(p.getX(k), p.getZ(k) + i) - 0.5) * 0.12);
    }
    g.translate(0, t.h + 0.3, 0);
    put(M.plaster, g);
    g = drystoneLip(t.w + 0.8, t.d + 0.8, i);
    g.translate(0, t.h + 0.42, 0);
    put(M.stone, g);
    for (let k = 0; k <= 12; k++) {
      const x = -w + (k / 12) * t.w;
      put(M.bark, pole(x, t.h - 0.06, d - 0.2, x, t.h - 0.08, d + 0.62, 0.06));
      put(M.bark, pole(x, t.h - 0.06, -d + 0.2, x, t.h - 0.08, -d - 0.62, 0.06));
    }
    col.box(t.x, t.z, w + 0.28, d + 0.28, t.a);
  }
  function drystoneLip(w, d, s) {
    const p = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
      [-w / 2, -d / 2],
    ];
    return drystone(p, { height: () => 0 }, 0.22, 0.32, s + 40);
  }
  WALLS.forEach((p, i) => {
    B.add(M.stone, drystone(p, terrain, 1.0, 0.62, i * 3 + 1));
    for (let k = 1; k < p.length; k++)
      col.wall(...p[k - 1], ...p[k], 0.34, Math.max(terrain.height(...p[k - 1]), terrain.height(...p[k])) + 0.72);
  });

  /* round highland church: ambulatory of posts, two-tier thatch, processional cross */
  {
    const c = PLACES.church,
      y = terrain.height(c.x, c.z),
      a = 1.05,
      R = 5.2;
    B.add(M.stone, ring(9.4, 0.35, 0, 0.3), c.x, y, c.z);
    let g = new THREE.CircleGeometry(9.35, 48);
    g.rotateX(-Math.PI / 2);
    B.add(M.plaster, g, c.x, y + 0.35, c.z);
    const fy = y + 0.36;
    B.add(M.white, ring(R, 3.5, 1.5), c.x, fy, c.z, a);
    doorway(M, c.x, fy, c.z, a, R, 1.5, 2.4);
    for (const [yy, m] of [
      [0.75, M.red],
      [2.85, M.blue],
      [3.05, M.red],
    ])
      B.add(m, ring(R + 0.012, 0.11 + 0.6, 1.62, 0.3, 1, 0.05), c.x, fy + yy, c.z, a); // painted bands
    for (let i = 0; i < 18; i++) {
      const q = (i / 18) * 6.283 + 0.1;
      B.add(M.wood, pole(Math.sin(q) * 7.9, 0, Math.cos(q) * 7.9, Math.sin(q) * 7.9, 2.55, Math.cos(q) * 7.9, 0.11, 8), c.x, fy, c.z);
      col.circle(c.x + Math.sin(q) * 7.9, c.z + Math.cos(q) * 7.9, 0.14);
    }
    {
      const lower = thatch(9.0, 5.2, 6, 71);
      B.add(M.thatch, lower, c.x, fy + 2.5, c.z);
      B.add(M.white, ring(2.3, 1.2, 0), c.x, fy + 6.1, c.z);
      B.add(M.thatch, thatch(3.1, 2.7, 4, 12), c.x, fy + 7.2, c.z);
    }
    const cr = [],
      cy = fy + 9.9,
      bar = (w, h, x, yy) => {
        const q = box(w, h, 0.05);
        q.translate(x, yy, 0);
        cr.push(q);
      };
    bar(0.07, 1.5, 0, 0.5);
    bar(0.9, 0.07, 0, 0.75);
    for (const [x, yy] of [
      [0, 1.28],
      [-0.45, 0.75],
      [0.45, 0.75],
      [0, 0.75],
    ]) {
      const q = new THREE.TorusGeometry(0.15, 0.028, 6, 16);
      q.translate(x, yy, 0);
      cr.push(q);
    }
    for (const q of cr) B.add(M.metal, q, c.x, cy, c.z, a);
    col.circle(c.x, c.z, R + 0.1);
  }

  if (WORLD === 'home') buildMosque();
  /** A round village mosque: the same walls and thatch as its neighbours, a green door frame, and a crescent on the roof. */
  function buildMosque() {
    const { x, z } = PLACES.mosque;
    const y = terrain.height(x, z);
    const [WALL, YARD, POSTS] = [3.9, 7.2, 16];
    const floor = y + 0.36;
    B.add(M.stone, ring(YARD, 0.35, 0, 0.3), x, y, z);
    B.add(M.stone, new THREE.CylinderGeometry(YARD - 0.05, YARD + 0.5, 2.4, 48), x, y - 1.22, z); // the hillside falls away here
    B.add(M.plaster, new THREE.CircleGeometry(YARD - 0.05, 48).rotateX(-Math.PI / 2), x, y + 0.35, z);
    B.add(M.white, ring(WALL, 3.1, 1.3), x, floor, z, MOSQUE_DOOR);
    doorway(M, x, floor, z, MOSQUE_DOOR, WALL, 1.3, 2.2);
    for (const height of [0.55, 2.5]) B.add(M.green, ring(WALL + 0.012, 0.71, 1.42, 0.3, 1, 0.05), x, floor + height, z, MOSQUE_DOOR);
    for (let i = 0; i < POSTS; i++) {
      const angle = ((i + 0.5) / POSTS) * Math.PI * 2 + MOSQUE_DOOR;
      const [postX, postZ] = [Math.sin(angle) * 5.9, Math.cos(angle) * 5.9];
      B.add(M.wood, pole(postX, 0, postZ, postX, 2.3, postZ, 0.1, 8), x, floor, z);
      col.circle(x + postX, z + postZ, 0.14);
    }
    B.add(M.thatch, thatch(6.9, 5.4, 6, 37), x, floor + 2.2, z);
    const crescent = new THREE.Shape();
    crescent.absarc(0, 0, 0.42, 0.75, Math.PI * 2 - 0.75, false);
    crescent.absarc(0.16, 0, 0.33, Math.PI * 2 - 1.05, 1.05, true);
    const moon = new THREE.ExtrudeGeometry(crescent, { depth: 0.05, bevelEnabled: false }).rotateZ(Math.PI / 2).translate(0, 1.25, -0.025);
    B.add(M.metal, pole(0, -0.2, 0, 0, 0.86, 0, 0.035), x, floor + 7.5, z);
    B.add(M.metal, moon, x, floor + 7.5, z, MOSQUE_DOOR);
    col.circle(x, z, WALL + 0.1);
  }

  /* daily life: granaries, wood stacks, hitching rails, drying frames, plough */
  for (const [x, z] of WORLD === 'home'
    ? [
        [-21.5, 2.8],
        [28, 7.6],
        [-1.5, 31.5],
        [29.5, -26.5],
      ]
    : []) {
    const y = terrain.height(x, z);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + 0.8;
      B.add(M.bark, pole(Math.cos(a) * 0.6, -0.3, Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.55, Math.sin(a) * 0.6, 0.07), x, y, z);
    }
    const g = new THREE.LatheGeometry(
      [
        [0.72, 0.5],
        [0.95, 0.9],
        [1.0, 1.5],
        [0.86, 2.0],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
      24,
    );
    const u = g.attributes.uv;
    for (let k = 0; k < u.count; k++) u.setXY(k, u.getY(k) * 1.5, u.getX(k) * 4);
    B.add(M.straw, g, x, y, z);
    B.add(M.thatch, thatch(1.32, 1.05, 3, x | 0), x, y + 1.95, z);
    col.circle(x, z, 1.02);
  }
  for (const [x, z, a] of WORLD === 'home'
    ? [
        [25.5, 17.4, 0.7],
        [-9.6, 19.6, 2],
        [-13, -6.8, 0.1],
      ]
    : []) {
    const y = terrain.height(x, z);
    for (let k = 0; k < 22; k++) {
      const row = k < 9 ? 0 : k < 16 ? 1 : 2,
        i = k - [0, 9, 16][row];
      B.add(
        M.bark,
        pole(
          -0.75 + r() * 0.1,
          0.08 + row * 0.13,
          (i - 4) * 0.14 + row * 0.07,
          0.75 + r() * 0.14,
          0.08 + row * 0.13 + (r() - 0.5) * 0.05,
          (i - 4) * 0.14 + row * 0.07,
          0.06 + r() * 0.02,
          6,
        ),
        x,
        y,
        z,
        a,
      );
    }
    col.circle(x, z, 0.75, y + 0.5);
  }
  for (const [x, z, a] of WORLD === 'home'
    ? [
        [-24, 27, 0.6],
        [30, 9, 1.9],
      ]
    : []) {
    const y = terrain.height(x, z);
    for (const s of [-1.3, 1.3]) B.add(M.bark, pole(s, -0.3, 0, s, 1.5, 0, 0.055), x, y, z, a);
    B.add(M.bark, pole(-1.6, 1.42, 0, 1.6, 1.46, 0, 0.04), x, y, z, a);
    const g = new THREE.PlaneGeometry(1.5, 1.05, 12, 6),
      p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 9) * 0.035 * (1 - p.getY(k)) + 0.03);
    g.translate(-0.3, 0.93, 0);
    const cloth = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ ...Assets.pair('linen', 3), color: 0xf4ecd9, side: THREE.DoubleSide }),
    );
    cloth.position.set(x, y, z);
    cloth.rotation.y = a;
    cloth.castShadow = cloth.receiveShadow = true;
    scene.add(cloth);
  }
  // training yard: ring of stones, striking posts, weapon rack
  const T = PLACES.training,
    posts = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283;
    if (Math.abs(a - 5.95) < 0.3) continue;
    const s = 0.22 + r() * 0.16,
      g = new THREE.DodecahedronGeometry(s, 1);
    g.scale(1, 0.7, 1.2);
    const x = T.x + Math.cos(a) * 8.6,
      z = T.z + Math.sin(a) * 8.6;
    B.add(M.rock, g, x, terrain.height(x, z) + 0.06, z, r() * 6);
  }
  {
    const x = T.x - 7,
      z = T.z - 2,
      y = terrain.height(x, z);
    for (const s of [-0.9, 0.9]) B.add(M.bark, pole(0, -0.3, s, 0, 1.35, s, 0.06), x, y, z);
    for (const h of [0.5, 1.2]) B.add(M.bark, pole(0, h, -1, 0, h, 1, 0.035), x, y, z);
    for (let i = 0; i < 5; i++) {
      const s = -0.7 + i * 0.35;
      B.add(M.wood, pole(0.35, 0, s, -0.1, 2.0 + r() * 0.3, s + 0.05, 0.018), x, y, z);
      const c = new THREE.ConeGeometry(0.045, 0.28, 5);
      c.translate(-0.13, 2.25, s + 0.05);
      B.add(M.metal, c, x, y, z);
    }
    col.box(x, z, 0.3, 1, 0);
  }
  const post = (x, z) => {
    const y = terrain.height(x, z),
      g = new THREE.Group();
    const add = (geo, m) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    };
    add(pole(0, -0.3, 0, 0, 1.75, 0, 0.085, 9), M.bark);
    add(pole(-0.52, 1.22, 0, 0.52, 1.25, 0, 0.05, 7), M.bark);
    const s = new THREE.CylinderGeometry(0.19, 0.16, 0.62, 14, 3);
    s.translate(0, 1.0, 0);
    add(s, M.straw);
    const h = new THREE.SphereGeometry(0.15, 12, 9);
    h.translate(0, 1.6, 0);
    add(h, M.straw);
    for (const yy of [0.78, 1.0, 1.22]) {
      const b = new THREE.TorusGeometry(0.185, 0.016, 6, 18);
      b.rotateX(Math.PI / 2);
      b.translate(0, yy, 0);
      add(b, M.leather);
    }
    g.position.set(x, y, z);
    scene.add(g);
    posts.push({ group: g, x, z, wob: 0, vel: 0, dir: V(0, 0, 1) });
    col.circle(x, z, 0.22);
  };
  const D = PLACES.meadow;
  post(D.x - 2, D.z - 3);
  post(D.x + 2.2, D.z - 4.2);
  post(D.x + 0.6, D.z - 7.2);
  post(T.x - 4, T.z + 5.5);
  post(T.x - 1.4, T.z + 6.8);
  B.flush(scene);

  /* scanned household objects */
  const names = ['basket', 'pot', 'claypot', 'jug', 'stool', 'vase'],
    models = Object.fromEntries(
      await Promise.all(
        names.map(async (n) => {
          const g = await Assets.model(n),
            b = new THREE.Box3().setFromObject(g.scene),
            s = b.getSize(V(0, 0, 0));
          g.scene.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = o.receiveShadow = true;
              if (n === 'claypot' || n === 'vase' || n === 'jug') {
                o.material = o.material.clone();
                if (n !== 'claypot') o.material.map = null;
                o.material.color.set(n === 'jug' ? 0x3a1f12 : 0x8a4a2a);
                o.material.metalness = 0;
                o.material.metalnessMap = null;
              }
            }
          });
          return [n, { g: g.scene, s: 1 / s.y, off: -b.min.y / s.y }];
        }),
      ),
    );
  const place = (n, x, z, h, a = r() * 6) => {
    const m = models[n],
      o = m.g.clone();
    o.scale.multiplyScalar(m.s * h);
    o.position.set(x, terrain.height(x, z) + m.off * h - 0.01, z);
    o.rotation.y = a;
    scene.add(o);
    return o;
  };
  for (const [t, d] of TUKULS.map((t, i) => [t, i])) {
    const f = (off, dist) => [t.x + Math.sin(t.a + off) * (t.r + dist), t.z + Math.cos(t.a + off) * (t.r + dist)];
    place('claypot', ...f(0.42, 0.45), 0.46);
    if (d % 2) place('vase', ...f(0.58, 0.38), 0.58);
    else place('basket', ...f(-0.44, 0.5), 0.36);
    if (d % 3 === 0) place('jug', ...f(-0.6, 0.4), 0.42);
  }
  if (WORLD === 'home') {
    place('stool', 3.4, 5.0, 0.42);
    place('stool', 1.0, 4.4, 0.38);
    place('basket', 5.0, 6.0, 0.2);
    place('jug', 2.55, 3.1, 0.34);
    place('pot', 1.55, 3.45, 0.2);
    place('stool', PLACES.home.x - 0.6, PLACES.home.z - 4.6, 0.38);
  }
  const F0 = PLACES.fire,
    fire = V(F0.x, terrain.height(F0.x, F0.z), F0.z);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283,
      g = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 1), M.rock);
    g.position.set(fire.x + Math.cos(a) * 0.42, fire.y + 0.05, fire.z + Math.sin(a) * 0.42);
    g.castShadow = g.receiveShadow = true;
    scene.add(g);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05,
      m = new THREE.Mesh(pole(Math.cos(a) * 0.34, 0.03, Math.sin(a) * 0.34, 0, 0.24, 0, 0.032), M.bark);
    m.position.copy(fire);
    scene.add(m);
  }
  col.circle(fire.x, fire.z, 0.48, fire.y + 0.3);
  return { posts, fire, M };
}
