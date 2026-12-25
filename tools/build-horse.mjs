// Sculpts the highland horse from anatomy: a smooth blend of muscles and bones is turned into a mesh, thinned, skinned and saved.
// Usage: node tools/build-horse.mjs <output-dir>
// All original work, no source files. Metres; +Z is forward, +X is the horse's left, ground at y = 0.
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const OUT = process.argv[2],
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  { clamp, lerp } = THREE.MathUtils,
  smooth = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
/* edges may be given in either order */ await MeshoptSimplifier.ready;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---- joints (left side; the right is mirrored) ---- */
export const JOINTS = {
  body: [0, 1.1, 0.1],
  hips: [0, 1.15, -0.18],
  neck1: [0, 1.16, 0.44],
  neck2: [0, 1.4, 0.66],
  head: [0, 1.63, 0.87],
  tail1: [0, 1.25, -0.68],
  tail2: [0, 1.0, -0.8],
  tail3: [0, 0.74, -0.82],
  f1: [0.14, 0.98, 0.45],
  f2: [0.135, 0.82, 0.27],
  f3: [0.125, 0.43, 0.325],
  f4: [0.12, 0.155, 0.318],
  f5: [0.12, 0.04, 0.375],
  h1: [0.115, 1.1, -0.42],
  h2: [0.15, 0.8, -0.35],
  h3: [0.12, 0.53, -0.655],
  h4: [0.12, 0.165, -0.635],
  h5: [0.12, 0.04, -0.575],
};
const BONES = [
    'body',
    'hips',
    'neck1',
    'neck2',
    'head',
    'tail1',
    'tail2',
    'tail3',
    ...['f', 'h'].flatMap((l) => [1, 2, 3, 4].flatMap((n) => [`${l}${n}_l`, `${l}${n}_r`])),
  ],
  BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

/* ---- the sculpture: tapered, flattened capsules [a, b, ra, rb, xScale, bone, blend] ---- */
const P = [];
const c = (a, b, ra, rb, sx, bone, k = 0.05) => {
  const d = b.map((v, i) => v - a[i]);
  P.push({
    a,
    d,
    ra,
    rb,
    sx,
    bone,
    k,
    l2: Math.max(1e-9, (d[0] / sx) ** 2 + d[1] ** 2 + d[2] ** 2),
    cx: (a[0] + b[0]) / 2,
    cy: (a[1] + b[1]) / 2,
    cz: (a[2] + b[2]) / 2,
    R: Math.hypot(...d) / 2 + Math.max(ra, rb) * Math.max(1, sx),
  });
};
// trunk
c([0, 1.055, 0.28], [0, 1.025, -0.1], 0.282, 0.285, 0.78, 'body');
c([0, 1.025, -0.1], [0, 1.09, -0.4], 0.283, 0.255, 0.84, 'hips', 0.06);
c([0, 1.13, -0.42], [0, 1.1, -0.56], 0.24, 0.185, 0.93, 'hips', 0.06);
c([0, 1.285, 0.34], [0, 1.255, 0.06], 0.095, 0.06, 0.62, 'body', 0.07);
c([0.075, 1.2, -0.36], [0.07, 1.21, -0.56], 0.135, 0.105, 1, 'hips', 0.05);
c([0.06, 1.02, 0.46], [0.062, 0.91, 0.48], 0.135, 0.1, 0.95, 'body', 0.035);
c([0, 1.2, -0.62], [0, 1.24, -0.72], 0.06, 0.032, 1, 'tail1', 0.04);
// shoulder and foreleg
c([0.085, 1.26, 0.27], [0.14, 1.0, 0.47], 0.1, 0.105, 0.72, 'body', 0.035);
c([0.135, 1.1, 0.27], [0.15, 0.9, 0.285], 0.115, 0.08, 0.72, 'f1', 0.03);
c([0.14, 0.98, 0.46], [0.138, 0.83, 0.29], 0.088, 0.078, 0.85, 'f1', 0.035);
c([0.135, 0.82, 0.275], [0.126, 0.45, 0.325], 0.076, 0.04, 0.86, 'f2', 0.03);
c([0.15, 0.75, 0.305], [0.136, 0.57, 0.335], 0.058, 0.034, 0.8, 'f2', 0.022);
c([0.125, 0.765, 0.225], [0.124, 0.55, 0.285], 0.048, 0.028, 0.8, 'f2', 0.022);
c([0.125, 0.465, 0.328], [0.125, 0.415, 0.33], 0.043, 0.041, 0.95, 'f3', 0.014);
c([0.125, 0.42, 0.325], [0.12, 0.165, 0.32], 0.029, 0.025, 0.92, 'f3', 0.012);
c([0.124, 0.39, 0.296], [0.12, 0.185, 0.292], 0.017, 0.017, 0.8, 'f3', 0.01);
c([0.12, 0.16, 0.314], [0.12, 0.145, 0.316], 0.034, 0.034, 0.95, 'f4', 0.012);
c([0.12, 0.15, 0.32], [0.12, 0.08, 0.36], 0.027, 0.032, 1, 'f4', 0.012);
// hindquarters and hind leg
c([0.105, 1.1, -0.42], [0.145, 0.83, -0.355], 0.165, 0.098, 0.74, 'h1', 0.035);
c([0.085, 1.13, -0.57], [0.115, 0.84, -0.545], 0.118, 0.08, 0.8, 'h1', 0.03);
c([0.15, 0.86, -0.32], [0.15, 0.79, -0.335], 0.072, 0.062, 0.75, 'h1', 0.025);
c([0.148, 0.8, -0.38], [0.122, 0.555, -0.645], 0.098, 0.038, 0.72, 'h2', 0.028);
c([0.128, 0.82, -0.5], [0.12, 0.6, -0.672], 0.058, 0.018, 0.7, 'h2', 0.02);
c([0.12, 0.555, -0.65], [0.12, 0.5, -0.655], 0.043, 0.04, 0.88, 'h3', 0.014);
c([0.12, 0.59, -0.69], [0.12, 0.52, -0.688], 0.019, 0.021, 0.8, 'h3', 0.014);
c([0.12, 0.52, -0.655], [0.12, 0.175, -0.638], 0.032, 0.027, 0.92, 'h3', 0.012);
c([0.12, 0.47, -0.69], [0.12, 0.2, -0.664], 0.017, 0.017, 0.8, 'h3', 0.01);
c([0.12, 0.17, -0.64], [0.12, 0.155, -0.638], 0.036, 0.036, 0.95, 'h4', 0.012);
c([0.12, 0.16, -0.634], [0.12, 0.085, -0.592], 0.028, 0.033, 1, 'h4', 0.012);
// neck
c([0, 1.13, 0.44], [0, 1.39, 0.665], 0.2, 0.138, 0.6, 'neck1', 0.06);
c([0, 1.39, 0.665], [0, 1.59, 0.845], 0.138, 0.096, 0.66, 'neck2', 0.05);
c([0, 1.33, 0.36], [0, 1.52, 0.605], 0.08, 0.062, 0.55, 'neck1', 0.05);
c([0, 1.52, 0.605], [0, 1.68, 0.81], 0.062, 0.046, 0.55, 'neck2', 0.05);
c([0.045, 1.12, 0.5], [0.04, 1.44, 0.78], 0.07, 0.042, 0.9, 'neck1', 0.035);
c([0, 1.0, 0.54], [0, 1.33, 0.755], 0.085, 0.058, 0.8, 'neck1', 0.05);
// head
const H = 'head';
c([0, 1.65, 0.905], [0, 1.56, 1.0], 0.08, 0.08, 0.84, H, 0.03);
c([0.03, 1.52, 0.925], [0.028, 1.46, 0.995], 0.082, 0.058, 0.5, H, 0.022);
c([0, 1.555, 1.025], [0, 1.315, 1.215], 0.064, 0.043, 0.74, H, 0.025);
c([0, 1.455, 1.015], [0, 1.275, 1.165], 0.043, 0.03, 0.8, H, 0.022);
c([0.02, 1.505, 1.055], [0.018, 1.42, 1.115], 0.04, 0.022, 0.8, H, 0.018);
c([0, 1.315, 1.215], [0, 1.27, 1.222], 0.052, 0.047, 0.98, H, 0.02);
c([0, 1.245, 1.19], [0, 1.238, 1.2], 0.03, 0.028, 1.15, H, 0.014);
c([0.03, 1.3, 1.248], [0.03, 1.285, 1.246], 0.022, 0.02, 0.8, H, 0.012);
c([0.056, 1.6, 0.985], [0.06, 1.58, 1.03], 0.026, 0.02, 0.8, H, 0.015);
c([0.058, 1.54, 1.0], [0.052, 1.515, 1.06], 0.017, 0.012, 0.8, H, 0.015);
c([0.042, 1.705, 0.885], [0.056, 1.825, 0.905], 0.023, 0.005, 0.85, H, 0.012);
const HOOF = [
  [[0.12, 0.078, 0.358], [0.12, 0.012, 0.383], 'f4'],
  [[0.12, 0.082, -0.594], [0.12, 0.012, -0.566], 'h4'],
].map(([a, b, bone]) => {
  const n = P.length;
  c(a, b, 0.037, 0.053, 0.98, bone, 0.004);
  return P[n];
});
P.length -= 2;
const CUT = [
  [[0.034, 1.303, 1.274], [0.037, 1.283, 1.262], 0.0115, 0.01],
  [[0.046, 1.262, 1.15], [0.03, 1.25, 1.246], 0.0035, 0.004],
  [[0.044, 1.728, 0.905], [0.056, 1.805, 0.918], 0.0135, 0.004],
  [[0.079, 1.56, 1.013], [0.079, 1.56, 1.015], 0.0165, 0.0165],
].map((q) => {
  const n = P.length;
  c(q[0], q[1], q[2], q[3], 1, H, 0.006);
  return P.splice(n, 1)[0];
});

const cap = (p, x, y, z) => {
  const ax = (x - p.a[0]) / p.sx,
    ay = y - p.a[1],
    az = z - p.a[2],
    dx = p.d[0] / p.sx,
    t = clamp((ax * dx + ay * p.d[1] + az * p.d[2]) / p.l2, 0, 1),
    d = Math.hypot(ax - dx * t, ay - p.d[1] * t, az - p.d[2] * t) - (p.ra + (p.rb - p.ra) * t);
  return d * (p.sx < 1 ? 0.5 + 0.5 * p.sx : 1);
};
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const body = (X, y, z) => {
  const x = Math.abs(X);
  let d = 1;
  for (const p of P) {
    const q = Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.R;
    if (q > d + 0.07 && q > 0.06) continue;
    d = smin(d, cap(p, x, y, z), p.k);
  }
  if (z > 0.85 && y > 1.2) for (const p of CUT) d = -smin(-d, cap(p, x, y, z), 0.006);
  return d;
};
const hoof = (X, y, z) => Math.max(Math.min(...HOOF.map((p) => cap(p, Math.abs(X), y, z))), -y);
const horse = (x, y, z) => smin(body(x, y, z), y < 0.16 ? hoof(x, y, z) : 1, 0.004);

/* ---- naive surface nets ---- */
function nets(f, lo, hi, s) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1),
    [nx, ny, nz] = n,
    F = new Float32Array(nx * ny * nz),
    C = 4;
  const at = (i, j, k) => i + nx * (j + ny * k);
  F.fill(1);
  for (let k = 0; k < nz; k += C)
    for (let j = 0; j < ny; j += C)
      for (let i = 0; i < nx; i += C) {
        const d = f(lo[0] + (i + 1.5) * s, lo[1] + (j + 1.5) * s, lo[2] + (k + 1.5) * s),
          far = Math.abs(d) > s * C * 1.9;
        for (let c2 = k; c2 < Math.min(nz, k + C); c2++)
          for (let b = j; b < Math.min(ny, j + C); b++)
            for (let a = i; a < Math.min(nx, i + C); a++) F[at(a, b, c2)] = far ? d : f(lo[0] + a * s, lo[1] + b * s, lo[2] + c2 * s);
      }
  const id = new Int32Array(F.length).fill(-1),
    pos = [],
    idx = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let m = 0,
          x = 0,
          y = 0,
          z = 0,
          e = 0;
        const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
        for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q;
        if (!m || m === 255) continue;
        for (let a = 0; a < 8; a++)
          for (const b of [1, 2, 4])
            if (!(a & b) && v[a] < 0 !== v[a | b] < 0) {
              const t = v[a] / (v[a] - v[a | b]);
              x += (a & 1) + (b === 1 ? t : 0);
              y += ((a >> 1) & 1) + (b === 2 ? t : 0);
              z += (a >> 2) + (b === 4 ? t : 0);
              e++;
            }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + x / e) * s, lo[1] + (j + y / e) * s, lo[2] + (k + z / e) * s);
      }
  const st = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k);
        for (let a = 0; a < 3; a++) {
          const s0 = F[o] < 0,
            s1 = F[o + st[a]] < 0;
          if (s0 === s1) continue;
          const u = st[(a + 1) % 3],
            w = st[(a + 2) % 3],
            q = [id[o - u - w], id[o - w], id[o], id[o - u]];
          if (q.some((r) => r < 0)) continue;
          idx.push(...(s0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
        }
      }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
function thin(m, tris, err = 0.01) {
  const [I] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, Math.min(m.idx.length, tris * 3), err, []),
    map = new Map(),
    pos = [],
    idx = [];
  for (const i of I) {
    if (!map.has(i)) {
      map.set(i, pos.length / 3);
      pos.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]);
    }
    idx.push(map.get(i));
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
const grad = (f, p, e = 0.004) =>
  V(
    f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z),
    f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z),
    f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e),
  ).normalize();

/* ---- skinning: every point listens to the muscles nearest to it ---- */
const side = (b, x) => (/^[fh]\d/.test(b) ? b + (x >= 0 ? '_l' : '_r') : b);
function weigh(x, y, z) {
  const near = {};
  let m = 9;
  for (const p of [...P, ...HOOF]) {
    const d = cap(p, Math.abs(x), y, z);
    if (d < (near[p.bone] ?? 9)) near[p.bone] = d;
    m = Math.min(m, d);
  }
  const w = {};
  let s = 0;
  for (const b in near) {
    const leg = /[234]/.test(b[1]) && /^[fh]/.test(b),
      v = Math.exp(-(near[b] - m) / (leg ? 0.011 : 0.03));
    if (v > 0.02) {
      w[side(b, x)] = v;
      s += v;
    }
  }
  for (const b in w) w[b] /= s;
  return w;
}

const doc = new Document(),
  buf = doc.createBuffer(),
  scene = doc.createScene('horse'),
  skin = doc.createSkin('rig'),
  ibm = [],
  nodes = {},
  root = doc.createNode('rig');
scene.addChild(root);
for (const b of BONES) {
  const [k, s] = b.split('_'),
    j = [...JOINTS[k]];
  if (s === 'r') j[0] *= -1;
  nodes[b] = doc.createNode(b).setTranslation(j);
  root.addChild(nodes[b]);
  skin.addJoint(nodes[b]);
  ibm.push(...new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]).elements);
}
const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
skin.setInverseBindMatrices(A('MAT4', new Float32Array(ibm))).setSkeleton(root);
function emit(name, { pos, idx }, { nor, uv, col, w }) {
  const n = pos.length / 3,
    N = new Float32Array(n * 3),
    U = new Float32Array(n * 2),
    C = new Float32Array(n * 4),
    J = new Uint8Array(n * 4),
    W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    N.set(nor(p, i).toArray(), i * 3);
    U.set(uv ? uv(p, i) : [p.z, p.y], i * 2);
    C.set([...(col ? col(p, i) : [0, 0, 0]), 1], i * 4);
    const e = Object.entries(w(p, i))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
      s = e.reduce((a, b) => a + b[1], 0);
    e.forEach(([b, v], q) => {
      J[i * 4 + q] = BI[b];
      W[i * 4 + q] = v / s;
    });
  }
  const pr = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial(name))
    .setIndices(A('SCALAR', n > 65535 ? idx : new Uint16Array(idx)))
    .setAttribute('POSITION', A('VEC3', new Float32Array(pos)))
    .setAttribute('NORMAL', A('VEC3', N))
    .setAttribute('TEXCOORD_0', A('VEC2', U))
    .setAttribute('COLOR_0', A('VEC4', C))
    .setAttribute('JOINTS_0', A('VEC4', J))
    .setAttribute('WEIGHTS_0', A('VEC4', W));
  root.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr)).setSkin(skin));
  console.log(name, idx.length / 3, 'triangles');
}

/* body: colour channels are masks — dark points, bare skin, hoof — so one mesh can wear any coat */
const full = nets(horse, [-0.3, -0.02, -0.8], [0.3, 1.88, 1.32], 0.0085);
emit('coat', thin(full, 17000, 0.004), {
  nor: (p) => grad(horse, p),
  w: (p) => weigh(p.x, p.y, p.z),
  col: (p) => {
    const leg = p.z > 0 ? smooth(p.y, 0.62, 0.4) : smooth(p.y, 0.7, 0.46);
    return [
      Math.max(leg * (p.y < 0.75 ? 1 : 0), smooth(p.y, 1.7, 1.8) * 0.7),
      p.z > 1.0 ? smooth(p.y - (p.z - 1.2) * 0.2, 1.345, 1.285) : 0,
      p.y < 0.1 && hoof(p.x, p.y, p.z) < 0.004 ? 1 : 0,
    ];
  },
});
/* eyes */
{
  const g = new THREE.SphereGeometry(0.0195, 18, 12),
    pos = [],
    idx = [],
    nn = [];
  for (const s of [1, -1]) {
    const b = pos.length / 3;
    for (let i = 0; i < g.attributes.position.count; i++) {
      const v = V().fromBufferAttribute(g.attributes.position, i);
      nn.push(v.clone().normalize());
      pos.push(s * 0.0665 + v.x, 1.56 + v.y, 1.013 + v.z);
    }
    for (const i of g.index.array) idx.push(i + b);
  }
  emit('eyes', { pos, idx: new Uint32Array(idx) }, { nor: (p, i) => nn[i], w: () => ({ head: 1 }) });
}

/* mane, forelock and tail: tapering locks */
{
  const pos = [],
    idx = [],
    nn = [],
    ww = [],
    tone = [];
  const lock = (r, dir, len, wid, bone, droop, segs = 5, out = V()) => {
    const sd = dir
        .clone()
        .cross(V(rnd() - 0.5, rnd() * 0.3, rnd() - 0.5))
        .normalize(),
      d = dir.clone().normalize(),
      p = r.clone(),
      tn = rnd();
    let pv = -1;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs,
        wd = wid * (1 - t * t * 0.9),
        b = pos.length / 3;
      for (const s of [-1, 1]) {
        const q = p.clone().addScaledVector(sd, s * wd);
        pos.push(q.x, q.y, q.z);
        nn.push(
          V(out.x, 0.35, out.z)
            .add(V(sd.z, 0, -sd.x).multiplyScalar(0.3))
            .normalize(),
        );
        ww.push(bone(q, t));
        tone.push([tn, t, 0]);
      }
      if (pv >= 0) idx.push(pv, pv + 1, b + 1, pv, b + 1, b);
      pv = b;
      p.addScaledVector(d, len / segs);
      d.add(V(0, -droop, 0)).normalize();
    }
  };
  const crest = [
      [1.735, 0.875],
      [1.72, 0.82],
      [1.655, 0.74],
      [1.575, 0.645],
      [1.49, 0.56],
      [1.43, 0.47],
      [1.4, 0.38],
    ],
    nb = (p) => {
      const u = smooth(p.z, 0.4, 0.62),
        v = smooth(p.z, 0.66, 0.88);
      return { neck1: (1 - v) * (1 - u * 0.8) + 0.02, neck2: u * (1 - v * 0.8), head: v * 0.8 };
    };
  for (let i = 0; i < 1900; i++) {
    const t = rnd() * (crest.length - 1),
      a = t | 0,
      f = t - a,
      y = lerp(crest[a][0], crest[a + 1][0], f) - 0.012,
      z = lerp(crest[a][1], crest[a + 1][1], f),
      r = V((rnd() - 0.5) * 0.022, y, z),
      k = nb(r),
      rt = rnd() < 0.1 ? 1 : -1;
    lock(
      r,
      V(rt * (0.75 + rnd() * 0.5), 0.35 + rnd() * 0.35, -0.12 + rnd() * 0.3),
      0.22 + rnd() * 0.16,
      0.0052,
      () => k,
      0.52,
      5,
      V(rt, 0, 0),
    );
  }
  for (let i = 0; i < 190; i++)
    lock(
      V((rnd() - 0.5) * 0.04, 1.735, 0.905),
      V((rnd() - 0.5) * 0.7, 0.25, 1),
      0.18 + rnd() * 0.1,
      0.0044,
      () => ({ head: 1 }),
      0.55,
      5,
      V(0, 0, 1),
    );
  const tb = (p) => {
    const u = smooth(p.y, 1.16, 0.96),
      v = smooth(p.y, 0.9, 0.68);
    return { tail1: 1 - u + 0.001, tail2: u * (1 - v), tail3: v };
  };
  for (let i = 0; i < 900; i++) {
    const u = Math.pow(rnd(), 0.8),
      r = V((rnd() - 0.5) * 0.05, 1.265 - u * 0.16, -0.7 - u * 0.055),
      sx = (rnd() - 0.5) * 0.5;
    lock(r, V(sx, -0.35 - u * 0.8, -0.85 + u * 0.4), 0.55 + rnd() * 0.32 - u * 0.1, 0.005, tb, 0.42, 7, V(sx, 0, -1));
  }
  emit('hair', { pos, idx: new Uint32Array(idx) }, { nor: (p, i) => nn[i], w: (p, i) => ww[i], uv: (p, i) => tone[i].slice(0, 2) });
}

/* tack: each piece is the horse's own surface, grown outward and cut to shape, so it always fits */
const trunk = (x, y, z) => body(x, y, z),
  box = (v, a, b) => Math.max(a - v, v - b),
  tack = (name, f, lo, hi, s, tris, extra = {}) =>
    emit(name, thin(nets(f, lo, hi, s), tris, 0.004), { nor: (p) => grad(f, p, 0.003), w: (p) => weigh(p.x, p.y, p.z), ...extra });
const cloth = (x, y, z) =>
  Math.max(
    trunk(x, y, z) - 0.012 - 0.003 * Math.sin(z * 34 + y * 9),
    box(z, -0.37 - 0.02 * Math.sin(y * 7), 0.27),
    0.86 + 0.025 * Math.sin(z * 16) - y,
  );
tack('blanket', cloth, [-0.32, 0.8, -0.44], [0.32, 1.45, 0.34], 0.009, 3600, {
  uv: (p) => [p.z, p.y],
  col: (p) => {
    const e = Math.min(0.27 - p.z, p.z + 0.37, p.y - 0.88);
    return [clamp(e / 0.1, 0, 1), 0, 0];
  },
});
const knob = (x, y, z, a, b, ra, rb, sx) => {
    const n = P.length;
    c(a, b, ra, rb, sx, 'body');
    return cap(P.splice(n, 1)[0], x, y, z);
  },
  PM = [],
  mk = (...q) => {
    const n = P.length;
    c(...q, 'body');
    PM.push(P.splice(n, 1)[0]);
  };
mk([0, 1.39, 0.185], [0, 1.49, 0.222], 0.046, 0.022, 2.5);
mk([-0.035, 1.505, 0.228], [0.035, 1.505, 0.228], 0.018, 0.018, 1);
mk([0, 1.38, -0.235], [0, 1.5, -0.285], 0.052, 0.03, 2.7);
mk([0.11, 1.34, 0.17], [0.03, 1.42, 0.19], 0.038, 0.036, 1);
mk([0.13, 1.33, -0.22], [0.05, 1.42, -0.25], 0.04, 0.036, 1);
const saddle = (X, y, z) => {
  const x = Math.abs(X);
  let d = Math.max(trunk(X, y, z) - 0.036, box(z, -0.27, 0.21), 1.215 - y);
  for (const p of PM) d = smin(d, cap(p, x, y, z), 0.035);
  return d;
};
tack('saddle', saddle, [-0.3, 1.17, -0.38], [0.3, 1.66, 0.3], 0.009, 3400, { w: () => ({ body: 1 }) });
const plane = (n, o, w) => {
    const l = Math.hypot(...n);
    return (x, y, z) => Math.abs(((y - o[0]) * n[0] + (z - o[1]) * n[1]) / l) - w;
  },
  strap =
    (t, ...f) =>
    (x, y, z) =>
      Math.max(body(x, y, z) - t, ...f.map((q) => q(x, y, z)));
const girth = strap(0.015, plane([0, 1], [0, 0.07], 0.032), (x, y) => y - 0.9),
  breast = strap(0.016, plane([1, 0.16], [1.045, 0.56], 0.02), (x, y, z) => 0.16 - z),
  crup = strap(0.012, plane([1, 0.12], [1.17, -0.6], 0.016), (x, y, z) => z + 0.33);
const ax = [-0.5817, 0.8134 * 0.78],
  hd = (y, z) => (1.7 - y) * 0.78 + (z - 0.9) * 0.625,
  headOnly = (x, y, z) => Math.max(0.86 - z, 1.24 - y);
const nose = strap(0.007, (x, y, z) => Math.abs(hd(y, z) - 0.335) - 0.012, headOnly),
  brow = strap(
    0.007,
    (x, y, z) => Math.abs(hd(y, z) - 0.075) - 0.011,
    headOnly,
    (x, y, z) => 0.93 - z,
  ),
  poll = strap(
    0.007,
    (x, y, z) => Math.abs(hd(y, z) + 0.012 - (1.7 - y) * 0.18) - 0.012,
    (x, y, z) => 0.82 - z,
    (x, y) => 1.44 - y,
  );
const cheek = strap(
  0.008,
  (x, y, z) => {
    const a = clamp((1.6 - y) / 0.33, 0, 1),
      zz = lerp(0.955, 1.165, a);
    return Math.abs((z - zz) * 0.84) - 0.009;
  },
  (x, y) => box(y, 1.275, 1.62),
  (x) => 0.02 - Math.abs(x),
);
tack(
  'straps',
  (x, y, z) => Math.min(girth(x, y, z), breast(x, y, z), crup(x, y, z)),
  [-0.33, 0.66, -0.84],
  [0.33, 1.32, 0.68],
  0.009,
  4200,
);
tack(
  'bridle',
  (x, y, z) => Math.min(nose(x, y, z), brow(x, y, z), poll(x, y, z), cheek(x, y, z)),
  [-0.14, 1.22, 0.8],
  [0.14, 1.8, 1.32],
  0.0055,
  3600,
  { w: () => ({ head: 1 }) },
);
/* brass and red wool: rosettes, bit rings, tassels along the breast strap and brow */
{
  const pos = [],
    idx = [],
    nn = [],
    ww = [],
    add = (g, at, bone, rot) => {
      if (rot) g.applyQuaternion(rot);
      g.translate(at.x, at.y, at.z);
      const b = pos.length / 3;
      for (let i = 0; i < g.attributes.position.count; i++) {
        pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i));
        nn.push(V().fromBufferAttribute(g.attributes.normal, i));
        ww.push(bone);
      }
      for (const i of g.index.array) idx.push(i + b);
    };
  const surf = (x, y, z, dir) => {
    const p = V(x, y, z);
    for (let i = 0; i < 60; i++) p.addScaledVector(dir, body(p.x, p.y, p.z) * 0.8);
    return p;
  };
  const T = { pos: [], idx: [], nn: [], ww: [] };
  const tassel = (at, w, len, n) => {
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28,
        d = V(Math.cos(a) * 0.22, -1, Math.sin(a) * 0.22).addScaledVector(n, 0.25),
        s = V(Math.sin(a), 0, -Math.cos(a)),
        b = T.pos.length / 3;
      for (let k = 0; k <= 2; k++)
        for (const q of [-1, 1]) {
          const p = at
            .clone()
            .addScaledVector(d, (len * k) / 2)
            .addScaledVector(s, q * 0.0035);
          T.pos.push(p.x, p.y, p.z);
          T.nn.push(V(Math.cos(a), 0.2, Math.sin(a)).addScaledVector(n, 0.8).normalize());
          T.ww.push(w);
        }
      for (let k = 0; k < 2; k++) T.idx.push(b + k * 2, b + k * 2 + 1, b + k * 2 + 3, b + k * 2, b + k * 2 + 3, b + k * 2 + 2);
    }
  };
  for (const s of [-1, 1]) {
    for (const [y, z] of [
      [1.615, 0.945],
      [1.4, 1.075],
    ]) {
      const p = surf(s * 0.16, y, z, V(-s, 0, 0));
      p.x += s * 0.008;
      const g = new THREE.CylinderGeometry(0.015, 0.017, 0.007, 14);
      add(g, p, { head: 1 }, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(s, 0, 0)));
    }
    const r = new THREE.TorusGeometry(0.023, 0.0035, 7, 20);
    add(r, V(s * 0.053, 1.262, 1.172), { head: 1 }, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2));
    for (let i = 0; i < 6; i++) {
      const z = 0.55 - i * 0.062 - (i === 0 ? 0.01 : 0),
        y = 1.045 - (z - 0.56) * 0.16,
        p = surf(s * 0.5, y, z, V(-s, 0, -0.15).normalize());
      p.x += s * 0.014;
      const w = weigh(p.x, p.y, p.z),
        n = V(s, 0, 0.2).normalize();
      add(new THREE.SphereGeometry(0.01, 8, 6), p, w);
      tassel(p, w, 0.085, n);
    }
    tassel(surf(s * 0.1, 1.6, 0.955, V(-s, 0, 0)).add(V(s * 0.008, -0.005, 0)), { head: 1 }, 0.07, V(s, 0, 0));
  }
  {
    const p = surf(0, 1.0, 0.9, V(0, 0, 1).negate());
    p.z += 0.016;
    const w = weigh(p.x, p.y, p.z);
    add(new THREE.SphereGeometry(0.016, 10, 8), p, w);
    tassel(p, w, 0.13, V(0, 0, 1));
  }
  emit('brass', { pos, idx: new Uint32Array(idx) }, { nor: (p, i) => nn[i], w: (p, i) => ww[i] });
  emit('wool', { pos: T.pos, idx: new Uint32Array(T.idx) }, { nor: (p, i) => T.nn[i], w: (p, i) => T.ww[i] });
}
root.setExtras({ joints: JOINTS });
await new NodeIO().write(path.join(OUT, 'horse.glb'), doc);
