// Offline character pipeline.
// Usage: node tools/build-characters.mjs <raw-source-dir> <output-dir>
// Input : MakeHuman base mesh + targets (CC0) and Quaternius Universal Animation Library 1+2 (CC0).
// Output: one rigged, clothed GLB per character and one shared animation GLB.
//
// Trick used for animation: each character's bind orientation is chosen so that its bones'
// WORLD rotations match the source rig exactly. One clip set then fits every body size.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';

const [, , SRC, OUT] = process.argv;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp,
  smooth = THREE.MathUtils.smoothstep,
  lerp = THREE.MathUtils.lerp;
const mh = (f) => path.join(SRC, 'mh', f),
  sys = (f) => path.join(SRC, 'mhsys', f);

/* ------------------------------------------------------------------ parsing */
function parseObj(file) {
  const v = [],
    vt = [],
    groups = {};
  let g = 'default';
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    const p = l.trim().split(/\s+/);
    if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]);
    else if (p[0] === 'vt') vt.push([+p[1], +p[2]]);
    else if (p[0] === 'g') g = p[1];
    else if (p[0] === 'f')
      (groups[g] ||= []).push(
        p.slice(1).map((s) => {
          const q = s.split('/');
          return [q[0] - 1, q[1] ? q[1] - 1 : 0];
        }),
      );
  }
  return { v, vt, groups };
}
const targetCache = {};
function target(name) {
  return (targetCache[name] ||= fs
    .readFileSync(mh(name + '.target'), 'utf8')
    .split('\n')
    .filter((l) => l && l[0] !== '#')
    .map((l) => l.trim().split(/\s+/).map(Number)));
}
const base = parseObj(mh('base.obj'));
const rig = JSON.parse(fs.readFileSync(mh('default.mhskel'), 'utf8'));
const rawW = JSON.parse(fs.readFileSync(mh('default_weights.mhw'), 'utf8')).weights;

/* ----------------------------------------------------------------- skeleton */
const HIER = [
  ['pelvis', null],
  ['spine_01', 'pelvis'],
  ['spine_02', 'spine_01'],
  ['spine_03', 'spine_02'],
  ['neck_01', 'spine_03'],
  ['Head', 'neck_01'],
];
const JOINT = {
  pelvis: 'root____head',
  spine_01: 'spine04____head',
  spine_02: 'spine03____head',
  spine_03: 'spine02____head',
  neck_01: 'neck01____head',
  Head: 'head____head',
};
const CHILD = {},
  UAL1 = {
    pelvis: 'DEF-hips',
    spine_01: 'DEF-spine.001',
    spine_02: 'DEF-spine.002',
    spine_03: 'DEF-spine.003',
    neck_01: 'DEF-neck',
    Head: 'DEF-head',
  };
for (const s of ['l', 'r']) {
  const S = s.toUpperCase();
  const add = (n, p, j, c, d) => {
    HIER.push([`${n}_${s}`, p]);
    JOINT[`${n}_${s}`] = `${j}.${S}____head`;
    if (c) CHILD[`${n}_${s}`] = `${c}_${s}`;
    UAL1[`${n}_${s}`] = `DEF-${d}.${S}`;
  };
  add('clavicle', 'spine_03', 'clavicle', null, 'shoulder');
  add('upperarm', `clavicle_${s}`, 'upperarm01', 'lowerarm', 'upper_arm');
  add('lowerarm', `upperarm_${s}`, 'lowerarm01', 'hand', 'forearm');
  add('hand', `lowerarm_${s}`, 'wrist', null, 'hand');
  ['thumb', 'index', 'middle', 'ring', 'pinky'].forEach((f, i) => {
    for (let k = 1; k <= 3; k++)
      add(
        `${f}_0${k}`,
        k === 1 ? `hand_${s}` : `${f}_0${k - 1}_${s}`,
        `finger${i + 1}-${k}`,
        k < 3 ? `${f}_0${k + 1}` : null,
        `${f === 'thumb' ? f : 'f_' + f}.0${k}`,
      );
  });
  add('thigh', 'pelvis', 'upperleg01', 'calf', 'thigh');
  add('calf', `thigh_${s}`, 'lowerleg01', 'foot', 'shin');
  add('foot', `calf_${s}`, 'foot', null, 'foot');
  add('ball', `foot_${s}`, 'toe2-1', null, 'toe');
}
const BONES = HIER.map((h) => h[0]),
  BI = Object.fromEntries(BONES.map((b, i) => [b, i])),
  PARENT = Object.fromEntries(HIER);

function collapse(b) {
  const m = b.match(/^(.*)\.([LR])$/),
    s = m ? '_' + m[2].toLowerCase() : '',
    n = m ? m[1] : b;
  if (/^(root|pelvis|spine05)/.test(n)) return 'pelvis';
  if (n === 'spine04') return 'spine_01';
  if (n === 'spine03') return 'spine_02';
  if (/^(spine0[12]|breast)/.test(n)) return 'spine_03';
  if (/^neck/.test(n)) return 'neck_01';
  if (/^(clavicle|shoulder)/.test(n)) return 'clavicle' + s;
  if (/^upperarm/.test(n)) return 'upperarm' + s;
  if (/^lowerarm/.test(n)) return 'lowerarm' + s;
  if (/^(wrist|metacarpal)/.test(n)) return 'hand' + s;
  const f = n.match(/^finger(\d)-(\d)/);
  if (f) return ['thumb', 'index', 'middle', 'ring', 'pinky'][f[1] - 1] + '_0' + f[2] + s;
  if (/^upperleg/.test(n)) return 'thigh' + s;
  if (/^lowerleg/.test(n)) return 'calf' + s;
  if (n === 'foot') return 'foot' + s;
  if (/^toe/.test(n)) return 'ball' + s;
  return 'Head';
}
const vWeights = base.v.map(() => ({}));
for (const [b, list] of Object.entries(rawW)) {
  const t = BI[collapse(b)];
  for (const [i, w] of list) vWeights[i][t] = (vWeights[i][t] || 0) + w;
}

/* ---------------------------------------------------------------- animation */
function loadGLB(file) {
  const b = fs.readFileSync(file),
    n = b.readUInt32LE(12),
    g = JSON.parse(b.slice(20, 20 + n)),
    off = 20 + n + 8;
  const acc = (i) => {
    const a = g.accessors[i],
      bv = g.bufferViews[a.bufferView],
      c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const s = off + (bv.byteOffset || 0) + (a.byteOffset || 0);
    return { n: c, a: new Float32Array(b.buffer.slice(b.byteOffset + s, b.byteOffset + s + a.count * c * 4)) };
  };
  const par = {};
  g.nodes.forEach((x, i) =>
    (x.children || []).forEach((c) => {
      par[c] = i;
    }),
  );
  return { g, acc, par, idx: Object.fromEntries(g.nodes.map((x, i) => [x.name, i])) };
}
function sampler(L, anim) {
  const ch = {};
  if (anim)
    for (const c of anim.channels) {
      const s = anim.samplers[c.sampler];
      (ch[c.target.node] ||= {})[c.target.path] = { t: L.acc(s.input).a, v: L.acc(s.output) };
    }
  const at = (tr, t, isQ) => {
    const { t: T, v } = tr;
    let k = 0;
    while (k < T.length - 1 && T[k + 1] < t) k++;
    const k1 = Math.min(k + 1, T.length - 1),
      f = T[k1] > T[k] ? clamp((t - T[k]) / (T[k1] - T[k]), 0, 1) : 0,
      n = v.n;
    if (isQ) return new THREE.Quaternion().fromArray(v.a, k * n).slerp(new THREE.Quaternion().fromArray(v.a, k1 * n), f);
    return V()
      .fromArray(v.a, k * n)
      .lerp(V().fromArray(v.a, k1 * n), f);
  };
  return (t) => {
    const memo = {};
    const W = (i) => {
      if (memo[i]) return memo[i];
      const x = L.g.nodes[i],
        c = ch[i] || {};
      const q = c.rotation ? at(c.rotation, t, true) : new THREE.Quaternion(...(x.rotation || [0, 0, 0, 1]));
      const p = c.translation ? at(c.translation, t) : V(...(x.translation || [0, 0, 0]));
      if (L.par[i] === undefined) return (memo[i] = { q, p });
      const P = W(L.par[i]);
      return (memo[i] = { q: P.q.clone().multiply(q), p: p.applyQuaternion(P.q).add(P.p) });
    };
    return W;
  };
}
const find = (dir, ext) => {
  const r = [];
  (function w(d) {
    for (const f of fs.readdirSync(d, { withFileTypes: true }))
      f.isDirectory() ? w(path.join(d, f.name)) : f.name.endsWith(ext) && r.push(path.join(d, f.name));
  })(dir);
  return r;
};
const A1 = loadGLB(find(path.join(SRC, 'ual1'), '.glb').find((f) => /AnimationLibrary/.test(f)));
const A2 = loadGLB(find(path.join(SRC, 'ual2'), '.glb').find((f) => /UAL2/.test(f)));
const tpose = (L) =>
  sampler(
    L,
    L.g.animations.find((a) => a.name === 'A_TPose'),
  )(0);
const T1 = tpose(A1),
  T2 = tpose(A2);
const REST = Object.fromEntries(BONES.map((b) => [b, T2(A2.idx[b])]));
const SRC_HIP = REST.pelvis.p.y;

/* ---------------------------------------------------------------- mesh utils */
const vadd = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
function mixW(list) {
  const o = {};
  for (const [w, s] of list) for (const k in w) o[k] = (o[k] || 0) + w[k] * s;
  return o;
}
function normalsOf(pos, faces) {
  const n = pos.map(() => [0, 0, 0]);
  for (const f of faces)
    for (let i = 1; i < f.length - 1; i++) {
      const a = pos[f[0]],
        b = pos[f[i]],
        c = pos[f[i + 1]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const k of [f[0], f[i], f[i + 1]]) {
        n[k][0] += x[0];
        n[k][1] += x[1];
        n[k][2] += x[2];
      }
    }
  for (const x of n) {
    const l = Math.hypot(...x) || 1;
    x[0] /= l;
    x[1] /= l;
    x[2] /= l;
  }
  return n;
}
// Mesh = {pos, w, faces}; faces are polygons over pos.
function extract(group, P) {
  const map = new Map(),
    pos = [],
    w = [],
    faces = [];
  for (const f of base.groups[group])
    faces.push(
      f.map(([i]) => {
        if (!map.has(i)) {
          map.set(i, pos.length);
          pos.push([...P[i]]);
          w.push({ ...vWeights[i] });
        }
        return map.get(i);
      }),
    );
  return { pos, w, faces };
}
function subdivide(m) {
  const pos = m.pos.map((p) => [...p]),
    w = [...m.w],
    faces = [],
    E = new Map();
  const mid = (a, b) => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (!E.has(k)) {
      E.set(k, pos.length);
      pos.push(vadd(vadd([0, 0, 0], m.pos[a], 0.5), m.pos[b], 0.5));
      w.push(
        mixW([
          [m.w[a], 0.5],
          [m.w[b], 0.5],
        ]),
      );
    }
    return E.get(k);
  };
  for (const f of m.faces) {
    const c = pos.length,
      n = f.length;
    let q = [0, 0, 0];
    for (const i of f) q = vadd(q, m.pos[i], 1 / n);
    pos.push(q);
    w.push(mixW(f.map((i) => [m.w[i], 1 / n])));
    for (let i = 0; i < n; i++) faces.push([f[i], mid(f[i], f[(i + 1) % n]), c, mid(f[(i + n - 1) % n], f[i])]);
  }
  return { pos, w, faces };
}
function neighbours(m) {
  const N = m.pos.map(() => new Set());
  for (const f of m.faces)
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length];
      N[a].add(b);
      N[b].add(a);
    });
  return N.map((s) => [...s]);
}
function relax(m, it, k = 0.5, lock) {
  const N = neighbours(m);
  for (let t = 0; t < it; t++) {
    const o = m.pos;
    m.pos = o.map((p, i) => {
      if (!N[i].length || (lock && lock(i))) return p;
      let a = [0, 0, 0];
      for (const j of N[i]) a = vadd(a, o[j], 1 / N[i].length);
      return [lerp(p[0], a[0], k), lerp(p[1], a[1], k), lerp(p[2], a[2], k)];
    });
  }
  return m;
}
function relaxW(m, it) {
  const N = neighbours(m);
  for (let t = 0; t < it; t++) {
    const o = m.w;
    m.w = o.map((w, i) => (N[i].length ? mixW([[w, 0.5], ...N[i].map((j) => [o[j], 0.5 / N[i].length])]) : w));
  }
  return m;
}
// Clip away where field < 0, cutting faces along the iso-line. Keeps the field value ("edge") per vertex.
function clip(m, field, edgeOf = field) {
  const pos = [],
    w = [],
    edge = [],
    faces = [],
    map = new Map(),
    cut = new Map(),
    F = m.pos.map(field);
  const old = (i) => {
    if (!map.has(i)) {
      map.set(i, pos.length);
      pos.push(m.pos[i]);
      w.push(m.w[i]);
      edge.push(Math.min(m.edge ? m.edge[i] : 1, edgeOf(m.pos[i], i)));
    }
    return map.get(i);
  };
  const X = (a, b) => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (!cut.has(k)) {
      const t = F[a] / (F[a] - F[b]);
      cut.set(k, pos.length);
      pos.push(m.pos[a].map((c, i) => lerp(c, m.pos[b][i], t)));
      w.push(
        mixW([
          [m.w[a], 1 - t],
          [m.w[b], t],
        ]),
      );
      edge.push(Math.max(0, lerp(edgeOf(m.pos[a], a), edgeOf(m.pos[b], b), t)));
    }
    return cut.get(k);
  };
  for (const f of m.faces) {
    const o = [];
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length];
      if (F[a] >= 0) o.push(old(a));
      if (F[a] >= 0 !== F[b] >= 0) o.push(X(a, b));
    });
    if (o.length > 2) faces.push(o);
  }
  return { pos, w, edge, faces };
}
function merge(...ms) {
  const o = { pos: [], w: [], edge: [], faces: [] };
  for (const m of ms) {
    const b = o.pos.length;
    o.pos.push(...m.pos);
    o.w.push(...m.w);
    o.edge.push(...(m.edge || m.pos.map(() => 1)));
    o.faces.push(...m.faces.map((f) => f.map((i) => i + b)));
  }
  return o;
}
const noise = (x, y, z) =>
  Math.sin(x * 1.7 + 2.3 * Math.sin(y * 1.3 + z)) * 0.5 + Math.sin(y * 2.1 + 1.7 * Math.sin(z * 1.9 + x * 0.7)) * 0.5;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ------------------------------------------------------------ character build */
function build(name, cfg) {
  const P = base.v.map((p) => [...p]);
  const apply = (dst, t, s) => {
    for (const [i, x, y, z] of target(t)) {
      dst[i][0] += x * s;
      dst[i][1] += y * s;
      dst[i][2] += z * s;
    }
  };
  for (const [t, s] of Object.entries(cfg.targets)) apply(P, t, s);
  let minY = 1e9;
  for (let i = 0; i < 13380; i++) minY = Math.min(minY, P[i][1]);
  const S = 0.1 * (cfg.scale || 1);
  for (const p of P) {
    p[1] -= minY;
    p[0] *= S;
    p[1] *= S;
    p[2] *= S;
  }

  /* skeleton */
  const J = {};
  for (const b of BONES) {
    const vs = rig.joints[JOINT[b]];
    J[b] = V();
    for (const i of vs) J[b].add(V(...P[i]).multiplyScalar(1 / vs.length));
  }
  const bindQ = {};
  const frame = (a, b) => {
    const x = a.clone().normalize(),
      z = a.clone().cross(b).normalize(),
      y = z.clone().cross(x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  for (const b of BONES) {
    let al = new THREE.Quaternion();
    const s = b.slice(-2),
      c = CHILD[b];
    if (/^(foot|ball)/.test(b)) {
      const d = J['ball' + s]
          .clone()
          .sub(J['foot' + s])
          .setY(0)
          .normalize(),
        e = REST['ball' + s].p
          .clone()
          .sub(REST['foot' + s].p)
          .setY(0)
          .normalize();
      al.setFromUnitVectors(d, e);
    } else if (/^(hand|thumb|index|middle|ring|pinky)/.test(b)) {
      const f = (j) =>
        frame(
          j('middle_01' + s)
            .clone()
            .sub(j('hand' + s)),
          j('pinky_01' + s)
            .clone()
            .sub(j('index_01' + s)),
        );
      al = f((k) => REST[k].p).multiply(f((k) => J[k]).invert());
      if (c) {
        const d = J[c].clone().sub(J[b]).normalize().applyQuaternion(al),
          e = REST[c].p.clone().sub(REST[b].p).normalize();
        al.premultiply(new THREE.Quaternion().setFromUnitVectors(d, e));
      }
    } else if (c) al.setFromUnitVectors(J[c].clone().sub(J[b]).normalize(), REST[c].p.clone().sub(REST[b].p).normalize());
    bindQ[b] = al.invert().multiply(REST[b].q);
  }

  /* glTF doc */
  const doc = new Document(),
    buf = doc.createBuffer(),
    scene = doc.createScene(name),
    nodes = {};
  const skin = doc.createSkin('rig'),
    ibm = [];
  for (const [b, p] of HIER) {
    const q = p ? bindQ[p].clone().invert().multiply(bindQ[b]) : bindQ[b],
      t = p ? J[b].clone().sub(J[p]).applyQuaternion(bindQ[p].clone().invert()) : J[b];
    nodes[b] = doc.createNode(b).setRotation(q.toArray()).setTranslation(t.toArray());
    if (p) nodes[p].addChild(nodes[b]);
    else scene.addChild(nodes[b]);
    skin.addJoint(nodes[b]);
    ibm.push(...new THREE.Matrix4().compose(J[b], bindQ[b], V(1, 1, 1)).invert().elements);
  }
  skin
    .setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(new Float32Array(ibm)).setBuffer(buf))
    .setSkeleton(nodes.pelvis);
  const stats = [];
  // corners: optional uv per face corner. uvOf: optional uv per vertex. morphs: {name: delta[]}
  function emit(part, m, { uv, uvOf, morphs, normals } = {}) {
    const N = normals || normalsOf(m.pos, m.faces),
      key = new Map(),
      idx = [],
      out = [],
      uvs = [];
    m.faces.forEach((f, fi) => {
      const c = f.map((i, k) => {
        const u = uv ? uv[fi][k] : uvOf ? uvOf(m.pos[i], i) : [0, 0],
          h = uv ? i + ':' + u[0].toFixed(5) + ':' + u[1].toFixed(5) : i;
        if (!key.has(h)) {
          key.set(h, out.length);
          out.push(i);
          uvs.push(u);
        }
        return key.get(h);
      });
      for (let i = 1; i < c.length - 1; i++) idx.push(c[0], c[i], c[i + 1]);
    });
    const n = out.length,
      pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      tex = new Float32Array(n * 2),
      jo = new Uint8Array(n * 4),
      we = new Float32Array(n * 4),
      ed = new Float32Array(n * 2);
    out.forEach((i, k) => {
      pos.set(m.pos[i], k * 3);
      nor.set(N[i], k * 3);
      tex.set([uvs[k][0], 1 - uvs[k][1]], k * 2);
      ed.set([m.edge ? m.edge[i] : 1, 0], k * 2);
      const e = Object.entries(m.w[i])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4),
        s = e.reduce((a, b) => a + b[1], 0) || 1;
      e.forEach(([b, w], q) => {
        jo[k * 4 + q] = +b;
        we[k * 4 + q] = w / s;
      });
    });
    const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const prim = doc
      .createPrimitive()
      .setMaterial(doc.createMaterial(part))
      .setIndices(A('SCALAR', n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)))
      .setAttribute('POSITION', A('VEC3', pos))
      .setAttribute('NORMAL', A('VEC3', nor))
      .setAttribute('TEXCOORD_0', A('VEC2', tex))
      .setAttribute('TEXCOORD_1', A('VEC2', ed))
      .setAttribute('JOINTS_0', A('VEC4', jo))
      .setAttribute('WEIGHTS_0', A('VEC4', we));
    const mesh = doc.createMesh(part).addPrimitive(prim);
    if (morphs) {
      const names = Object.keys(morphs);
      for (const k of names) {
        const d = new Float32Array(n * 3);
        out.forEach((i, q) => d.set(morphs[k][i], q * 3));
        prim.addTarget(doc.createPrimitiveTarget(k).setAttribute('POSITION', A('VEC3', d)));
      }
      mesh.setExtras({ targetNames: names });
      mesh.setWeights(names.map(() => 0));
    }
    scene.addChild(doc.createNode(part).setMesh(mesh).setSkin(skin));
    stats.push(`${part}:${idx.length / 3}`);
  }

  /* expressions as deltas over the full base mesh */
  const EXPR = {
    blink: ['ex_eye-left-closure', 'ex_eye-right-closure'],
    browDown: ['ex_eyebrows-left-down', 'ex_eyebrows-right-down'],
    browUp: ['ex_eyebrows-left-inner-up', 'ex_eyebrows-right-inner-up', 'ex_eyebrows-left-up', 'ex_eyebrows-right-up'],
    smile: ['ex_mouth-corner-puller'],
    mouthOpen: ['ex_mouth-open'],
    frown: ['ex_mouth-depression'],
    wide: ['ex_eye-left-opened-up', 'ex_eye-right-opened-up'],
  };
  const D = {};
  for (const [k, ts] of Object.entries(EXPR)) {
    D[k] = P.map(() => [0, 0, 0]);
    for (const t of ts)
      for (const [i, x, y, z] of target(t)) {
        D[k][i][0] += x * S;
        D[k][i][1] += y * S;
        D[k][i][2] += z * S;
      }
  }

  /* measurements */
  const eye = V();
  for (const s of ['l', 'r']) {
    const vs = [...new Set(base.groups[`helper-${s}-eye`].flat().map((c) => c[0]))];
    for (const i of vs) eye.add(V(...P[i]).multiplyScalar(0.5 / vs.length));
  }
  let top = 0,
    bodyV = 13380;
  for (let i = 0; i < bodyV; i++) top = Math.max(top, P[i][1]);
  const hs = (top - eye.y) / 0.115; // head scale relative to an adult head
  const waist = lerp(J.pelvis.y, J.spine_02.y, 0.45),
    knee = J.calf_l.y,
    hipY = J.thigh_l.y,
    sh = J.upperarm_l,
    k = top / 1.75;
  const armT = (p) => {
    // distance along the arm from the shoulder joint, metres (negative = torso)
    const s = p[0] >= 0 ? 'l' : 'r',
      a = J['upperarm_' + s],
      b = J['lowerarm_' + s],
      c = J['hand_' + s],
      v = V(...p);
    const d1 = b.clone().sub(a),
      l1 = d1.length(),
      t1 = v.clone().sub(a).dot(d1.normalize());
    if (t1 < l1) return t1;
    const d2 = c.clone().sub(b),
      t2 = v.clone().sub(b).dot(d2.normalize());
    return l1 + Math.max(0, t2);
  };
  const isArm = (w) => {
    let a = 0;
    for (const s of ['l', 'r']) for (const b of ['upperarm_', 'lowerarm_', 'hand_']) a += w[BI[b + s]] || 0;
    return a;
  };

  /* ---------- garments ---------- */
  const tights = subdivide(extract('helper-tights', P)),
    tN = normalsOf(tights.pos, tights.faces);
  const inflate = (offFn, it, minOff) => {
    const m = { pos: tights.pos.map((p, i) => vadd(p, tN[i], offFn(p, i))), w: tights.w, faces: tights.faces };
    relax(m, it, 0.55);
    m.pos = m.pos.map((p, i) => {
      const b = tights.pos[i],
        n = tN[i],
        d = (p[0] - b[0]) * n[0] + (p[1] - b[1]) * n[1] + (p[2] - b[2]) * n[2];
      return d < minOff ? vadd(p, n, minOff - d) : p;
    });
    return relax(m, 1, 0.35);
  };
  const sleeve = cfg.sleeve * k;
  const neckF = (p) => {
    const n = J.neck_01,
      d = Math.hypot(p[0] - n.x, (p[2] - n.z) * 0.8, (p[1] - n.y - (p[2] > n.z ? -0.005 : 0.02) * k) * 1.1);
    return d - 0.083 * k * (cfg.neck || 1);
  };
  let top1 = inflate(
    (p, i) => {
      const a = isArm(tights.w[i]);
      const w = Math.abs(p[1] - waist) / (0.2 * k);
      return (a > 0.5 ? 0.022 + 0.02 * smooth(armT(p), 0, sleeve) : lerp(0.012, 0.03, clamp(w, 0, 1))) * k;
    },
    6,
    0.009 * k,
  );
  {
    const n = normalsOf(top1.pos, top1.faces);
    top1.pos = top1.pos.map((p, i) => {
      const a = isArm(tights.w[i]),
        f =
          a > 0.5
            ? Math.sin((armT(p) * 75) / k + 3 * noise(p[0] * 9, p[1] * 9, p[2] * 9)) * 0.003
            : Math.sin((p[0] * 60 + noise(p[0] * 6, p[1] * 7, p[2] * 6) * 5) / k + p[1] * 12) *
              0.0035 *
              clamp(1 - Math.abs(p[1] - waist - 0.08) / 0.3, 0.25, 1);
      return vadd(p, n[i], f * k);
    });
  }
  let tunicTop = clip(
    clip(top1, (p) => (Math.abs(p[0]) > Math.abs(sh.x) * 0.8 && p[1] > hipY ? sleeve - armT(p) : 1)),
    neckF,
    () => 1,
  );
  tunicTop = clip(
    tunicTop,
    (p) => (p[1] > waist - 0.1 * k ? 1 : -1) * Math.max(0.0001, Math.abs(p[1] - (waist - 0.1 * k))),
    () => 1,
  );

  // skirt of the tunic, with folds that deepen toward the hem
  let sk = subdivide(extract('helper-skirt', P));
  const c0 = V(0, 0, (J.thigh_l.z + J.thigh_r.z) / 2);
  const hem = cfg.hem(knee, k);
  let skTop = 0;
  for (const p of sk.pos) skTop = Math.max(skTop, p[1]);
  relax(sk, 2, 0.5);
  relaxW(sk, 4);
  sk.pos = sk.pos.map((p) => {
    const t = smooth(skTop - p[1], 0, skTop - hem),
      a = Math.atan2(p[0], p[2] - c0.z),
      f =
        1.07 +
        cfg.flare * t +
        (Math.sin(a * 13 + 1.6 * Math.sin(a * 3)) * 0.055 + Math.sin(a * 23 + 2 * Math.sin(a * 5 + 1)) * 0.022) * (0.15 + t);
    return [p[0] * f, p[1], c0.z + (p[2] - c0.z) * f];
  });
  sk = clip(sk, (p) => p[1] - hem - 0.012 * k * Math.sin(Math.atan2(p[0], p[2]) * 5));
  sk.edge = sk.edge.map((e, i) => (sk.pos[i][1] > skTop - 0.03 ? 1 : e));
  const clothUV = (p) => [Math.atan2(p[0], p[2]) * 0.16, p[1]];
  const tunic = merge(tunicTop, sk);
  emit('tunic', tunic, { uvOf: clothUV });

  // trousers (suri), loose at the thigh and gathered at the calf
  if (cfg.trousers) {
    const end = cfg.trousers(knee, J.foot_l.y);
    let tr = inflate((p) => 0.016 * k + 0.012 * k * smooth(p[1], knee - 0.12 * k, knee + 0.1 * k), 3, 0.006 * k);
    tr = clip(
      clip(tr, (p) => hem + 0.11 * k - p[1]),
      (p) => (Math.abs(p[0]) > Math.abs(sh.x) * 1.25 && p[1] > hipY - 0.1 * k ? -1 : p[1] - end),
    );
    emit('trousers', tr, { uvOf: clothUV });
  }
  // laced boots with tall leather gaiters: the smoothed leg, so no toes show through
  const bootTop = cfg.boots ? cfg.boots(knee, J.foot_l.y) : -1;
  if (cfg.boots) {
    let b = inflate((p) => (0.012 + 0.01 * (1 - smooth(p[1], 0, 0.1 * k))) * k, 7, 0.009 * k);
    const n = normalsOf(b.pos, b.faces);
    b.pos = b.pos.map((p, i) => vadd(p, n[i], (p[1] > J.foot_l.y + 0.05 * k ? 0.0016 * Math.sin((p[1] * 150) / k) : 0) * k));
    b = clip(
      b,
      (p) => (Math.abs(p[0]) > Math.abs(sh.x) * 1.25 ? -1 : bootTop - p[1]),
      () => 1,
    );
    b.pos = b.pos.map((p) => [p[0], Math.max(p[1], 0.002), p[2]]);
    emit('boots', b, { uvOf: clothUV });
  }
  // a row of brass buttons down the front of a uniform coat
  if (cfg.buttons) {
    const o = { pos: [], w: [], faces: [] },
      ball = new THREE.SphereGeometry(0.0082 * k, 8, 6),
      bp = ball.attributes.position,
      bi = ball.index.array;
    for (let q = 0; q < cfg.buttons; q++) {
      const y = lerp(waist + 0.075 * k, J.neck_01.y - 0.055 * k, q / (cfg.buttons - 1));
      let best = -1,
        bd = 1e9;
      tunicTop.pos.forEach((p, i) => {
        if (p[2] < 0 || Math.abs(p[0]) > 0.03 * k) return;
        const d = Math.abs(p[1] - y) + Math.abs(p[0]) * 0.6 - p[2] * 0.25;
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      const c = tunicTop.pos[best],
        b = o.pos.length;
      for (let i = 0; i < bp.count; i++) {
        o.pos.push([bp.getX(i), y + bp.getY(i), c[2] + 0.003 * k + bp.getZ(i) * 0.6]);
        o.w.push(tunicTop.w[best]);
      }
      for (let i = 0; i < bi.length; i += 3) o.faces.push([b + bi[i], b + bi[i + 1], b + bi[i + 2]]);
    }
    emit('brass', o);
  }
  // waist sash (mequenet)
  {
    const m = inflate((p) => 0.03 * k, 8, 0.024 * k),
      h = 0.042 * k * (cfg.sash || 1);
    const n = normalsOf(m.pos, m.faces);
    m.pos = m.pos.map((p, i) => vadd(p, n[i], (0.005 + 0.0035 * Math.sin(((p[1] - waist) * 260) / k + p[0] * 14)) * k));
    m.faces = m.faces.filter((f) => f.every((i) => isArm(m.w[i]) < 0.3));
    const s = clip(m, (p, i) =>
      Math.abs(p[0]) > Math.abs(sh.x) * 1.5 ? -1 : h - Math.abs(p[1] - waist - 0.01 * Math.sin(Math.atan2(p[0], p[2]) * 2 + 1) * k),
    );
    emit('sash', s, { uvOf: clothUV });
  }
  // netela / shamma drape
  const L = J.upperarm_l,
    R = J.upperarm_r,
    hipR = V(R.x * 0.75, waist + 0.02 * k, 0),
    over = V(L.x * 0.62, L.y + 0.05 * k, 0);
  const axis = over.clone().sub(hipR).normalize(),
    perp = V(-axis.y, axis.x, 0); // perp points up-left across the chest
  if (cfg.drape) {
    const m = inflate(
        (p, i) => ((cfg.drape === 'sash' ? 0.036 : 0.029) + 0.012 * smooth(p[1], waist, L.y)) * k,
        cfg.drape === 'sash' ? 9 : 14,
        0.021 * k,
      ),
      n = normalsOf(m.pos, m.faces);
    const uvw = (p) => (p[0] - hipR.x) * perp.x + (p[1] - hipR.y) * perp.y;
    m.pos = m.pos.map((p, i) => {
      const c = cfg.drape === 'sash' ? uvw(p) : p[1] * 0.8 + p[0] * 0.42 + Math.abs(p[0]) * 0.25,
        q = (c * 72) / k + 2.2 * noise(p[0] * 5, p[1] * 5, p[2] * 5);
      return vadd(
        p,
        n[i],
        (Math.pow(0.5 + 0.5 * Math.sin(q), 1.6) * (cfg.drape === 'sash' ? 0.014 : 0.01) * (1 - 0.6 * smooth(armT(p), -0.08 * k, 0.02 * k)) +
          Math.sin(q * 2.3) * 0.0018) *
          k,
      );
    });
    let d;
    const band = (p) => 0.135 * k + 0.02 * k * Math.sin(p[1] * 9) - Math.abs(uvw(p) - 0.035 * k);
    if (cfg.drape === 'sash')
      d = clip(
        m,
        (p) => {
          return Math.min(band(p), neckF(p) - 0.003, (p[0] > 0 ? 0.1 : -0.035) * k - armT(p), p[1] - hipY);
        },
        band,
      );
    else
      d = clip(
        m,
        (p) => {
          const low =
            L.y -
            (p[2] > 0 ? 0.2 + 0.13 * (p[0] > 0 ? 1 : 0.35) * (1 - Math.min(1, Math.abs(p[0]) / 0.16)) : 0.3) * k -
            0.02 * Math.sin(p[0] * 21);
          const open = p[2] > J.neck_01.z ? Math.hypot(p[0] * 1.35, Math.max(0, L.y + 0.09 * k - p[1]) * 0.62) - 0.062 * k : 1;
          return Math.min(p[1] - low, neckF(p) + 0.012 * k, open, 0.23 * k - armT(p));
        },
        (p) =>
          Math.min(
            p[1] -
              (L.y -
                (p[2] > 0 ? 0.2 + 0.13 * (p[0] > 0 ? 1 : 0.35) * (1 - Math.min(1, Math.abs(p[0]) / 0.16)) : 0.3) * k -
                0.02 * Math.sin(p[0] * 21)),
            0.23 * k - armT(p),
          ),
      );
    emit('netela', d, { uvOf: (p) => (cfg.drape === 'sash' ? [p[0] * axis.x + p[1] * axis.y, uvw(p)] : clothUV(p)) });
  }

  // cartridge belt slung across the chest
  if (cfg.belt) {
    const m = inflate(() => 0.06 * k, 12, 0.054 * k),
      n = normalsOf(m.pos, m.faces),
      hL = V(L.x * 0.75, waist + 0.02 * k, 0),
      oR = V(R.x * 0.62, R.y + 0.05 * k, 0),
      ax = oR.clone().sub(hL).normalize(),
      pp = V(-ax.y, ax.x, 0),
      across = (p) => (p[0] - hL.x) * pp.x + (p[1] - hL.y) * pp.y;
    m.pos = m.pos.map((p, i) => {
      const c = ((p[0] * ax.x + p[1] * ax.y) * 95) / k;
      return vadd(p, n[i], (p[2] > 0 ? 0.01 * smooth(Math.sin(c), -0.2, 0.3) : 0) * k);
    });
    emit(
      'belt',
      clip(m, (p) => Math.min(0.024 * k - Math.abs(across(p) - 0.02 * k), 0.02 * k - armT(p), p[1] - hipY)),
      { uvOf: clothUV },
    );
  }

  /* ---------- fur: lion-mane collar & headdress, built from tapering strands ---------- */
  if (cfg.fur) {
    const pos = [],
      w = [],
      edge = [],
      faces = [],
      nor = [];
    const strand = (root, dir, len, wid, W, tone) => {
      const side = dir
        .clone()
        .cross(V(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5))
        .normalize();
      let p = root.clone(),
        d = dir.clone().normalize(),
        prev = null;
      const SEG = 3;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG,
          ww = wid * (1 - t * t) + 0.0004,
          b = pos.length;
        for (const s of [-1, 1]) {
          pos.push(
            p
              .clone()
              .addScaledVector(side, s * ww)
              .toArray(),
          );
          w.push(W);
          edge.push(tone * 0.5 + t * 0.5);
          nor.push(
            dir
              .clone()
              .multiplyScalar(0.6)
              .add(V(0, 0.5, 0))
              .normalize()
              .toArray(),
          );
        }
        if (prev !== null) faces.push([prev, prev + 1, b + 1, b]);
        prev = b;
        p.addScaledVector(d, len / SEG);
        d.add(V(0, -0.3, 0)).normalize();
      }
    };
    const m = inflate(() => 0.058 * k, 9, 0.048 * k),
      HW = { [BI.Head]: 1 };
    const C = clip(m, (p) => Math.min(p[1] - (L.y - 0.12 * k), neckF(p) - 0.0, 0.1 * k - armT(p))),
      cn = normalsOf(C.pos, C.faces);
    C.faces.forEach((f) => {
      for (let q = 0; q < 3; q++) {
        const a = f[0],
          t = f[1 + ((rnd() * (f.length - 2)) | 0)],
          z = f[f.length - 1],
          u = rnd(),
          v = rnd() * (1 - u);
        const r = V(...C.pos[a])
          .multiplyScalar(1 - u - v)
          .addScaledVector(V(...C.pos[t]), u)
          .addScaledVector(V(...C.pos[z]), v);
        strand(
          r,
          V(...cn[a])
            .multiplyScalar(0.8)
            .add(V((rnd() - 0.5) * 0.7, -0.35, (rnd() - 0.5) * 0.7)),
          (0.08 + 0.07 * rnd()) * k,
          0.003,
          C.w[a],
          rnd(),
        );
      }
    });
    // dark hide underneath so no cloth shows between strands
    {
      const b = pos.length;
      C.pos.forEach((p, i) => {
        pos.push(p);
        w.push(C.w[i]);
        edge.push(0.16);
        nor.push(cn[i]);
      });
      C.faces.forEach((f) => faces.push(f.map((i) => i + b)));
    }
    if (cfg.fur === 'full') {
      // the gofer: a lion-mane band standing up from the brow
      const hc = V(0, eye.y + 0.055 * hs, J.Head.z + 0.028 * hs);
      for (let i = 0; i < 5200; i++) {
        const a = rnd() * Math.PI * 2,
          e = Math.pow(rnd(), 1.5) * 1.35,
          ce = Math.cos(e),
          se = Math.sin(e),
          front = Math.cos(a) > 0 ? 1 : 0;
        const r = V(Math.sin(a) * 0.088 * hs * ce, (se * 0.075 + (front ? 0.006 : -0.05 * rnd())) * hs, Math.cos(a) * 0.11 * hs * ce).add(
          hc,
        );
        const o = V(Math.sin(a) * ce, 0.28 + se * 0.9 + rnd() * 0.5, Math.cos(a) * ce * (front ? 0.75 : 1)).add(
          V((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.7),
        );
        strand(r, o, (0.075 + 0.075 * rnd()) * hs, 0.0019, HW, rnd());
      }
      const b = pos.length,
        U = 24,
        Q = 8;
      for (let j = 0; j <= Q; j++)
        for (let i = 0; i < U; i++) {
          const a = (i / U) * 6.2832,
            e = (j / Q) * 1.57 - 0.12,
            ce = Math.cos(e);
          pos.push([
            Math.sin(a) * 0.09 * hs * ce,
            hc.y + Math.sin(e) * 0.08 * hs - (Math.cos(a) < 0 ? 0.03 * (1 - j / Q) * hs : 0),
            hc.z + Math.cos(a) * 0.112 * hs * ce,
          ]);
          w.push(HW);
          edge.push(0.12);
          nor.push([Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce]);
        }
      for (let j = 0; j < Q; j++)
        for (let i = 0; i < U; i++) {
          const a = b + j * U + i,
            c = b + j * U + ((i + 1) % U);
          faces.push([a, c, c + U, a + U]);
        }
    }
    emit('fur', { pos, w, edge, faces }, { normals: nor, uvOf: (p, i) => [edge[i], 0] });
  }
  /* turban (temtem) */
  if (cfg.turban === 'wrap') {
    // long cotton strips wound round and over the head, each pass crossing the last
    const pos = [],
      w = [],
      faces = [],
      uvs = [],
      hc = V(0, eye.y + 0.052 * hs, J.Head.z + 0.022 * hs),
      HW = { [BI.Head]: 1 },
      A = 72,
      C = 12;
    const passes = [
      [0.02, 0.1, 0.4, 0.024],
      [0.03, -0.16, 0.1, 0.023],
      [0.2, 0.22, -0.3, 0.024],
      [0.24, -0.2, 0.5, 0.023],
      [0.44, 0.26, 0.2, 0.024],
      [0.52, -0.24, -0.4, 0.024],
      [0.76, 0.2, 0.9, 0.025],
      [0.84, -0.22, 0.2, 0.025],
      [1.1, 0.16, 1.6, 0.026],
    ];
    passes.forEach(([el, tilt, ph, hw], q) => {
      const b = pos.length;
      for (let i = 0; i < A; i++) {
        const a = (i / A) * Math.PI * 2,
          e = el + tilt * Math.cos(a - ph) * 0.8 + 0.03 * Math.sin(a * 3 + q * 2),
          ce = Math.cos(e),
          se = Math.sin(e),
          th = (0.0125 + 0.003 * Math.sin(a * 2 + q)) * hs;
        const o = V(
            Math.sin(a) * 0.09 * ce * hs,
            (-0.016 + 0.026 * Math.cos(a) * Math.max(0, 1 - el * 0.7) + se * 0.098) * hs,
            Math.cos(a) * 0.112 * ce * hs,
          ),
          n = V(Math.sin(a) * ce, se * 0.95, Math.cos(a) * ce).normalize(),
          t = V(-Math.sin(a) * se, ce, -Math.cos(a) * se).normalize();
        for (let c = 0; c < C; c++) {
          const g = (c / C) * Math.PI * 2,
            x = Math.cos(g),
            z = Math.sin(g),
            rib = z > 0 ? 1 + 0.2 * Math.sin(x * 8 + a * 2 + q * 1.7 + Math.sin(a * 5 + q)) : 1;
          const p = o
            .clone()
            .addScaledVector(t, x * hw * hs * (1 + 0.12 * Math.sin(a * 4 + q * 3)))
            .addScaledVector(n, z * th * rib + 0.002 * hs);
          pos.push([p.x, hc.y + p.y, hc.z + p.z]);
          w.push(HW);
          uvs.push([a * 0.1, (c / C) * 0.06]);
        }
      }
      for (let i = 0; i < A; i++)
        for (let c = 0; c < C; c++) {
          const i2 = (i + 1) % A,
            c2 = (c + 1) % C;
          faces.push([b + i * C + c, b + i2 * C + c, b + i2 * C + c2, b + i * C + c2]);
        }
    });
    const b = pos.length,
      U = 24,
      R = 6;
    for (let j = 0; j <= R; j++)
      for (let i = 0; i < U; i++) {
        const a = (i / U) * 6.2832,
          e = 0.1 + (j / R) * 1.47,
          ce = Math.cos(e);
        pos.push([Math.sin(a) * 0.089 * ce * hs, hc.y + (-0.012 + Math.sin(e) * 0.101) * hs, hc.z + Math.cos(a) * 0.11 * ce * hs]);
        w.push(HW);
        uvs.push([a * 0.1, e * 0.1]);
      }
    for (let j = 0; j < R; j++)
      for (let i = 0; i < U; i++) {
        const a = b + j * U + i,
          c = b + j * U + ((i + 1) % U);
        faces.push([a, c, c + U, a + U]);
      }
    emit('turban', { pos, w, faces }, { uvOf: (p, i) => uvs[i] });
  } else if (cfg.turban) {
    const pos = [],
      w = [],
      faces = [],
      hc = V(0, eye.y + 0.052 * hs, J.Head.z + 0.022 * hs),
      A = 64,
      B = 20;
    for (let j = 0; j <= B; j++)
      for (let i = 0; i < A; i++) {
        const t = j / B,
          a = (i / A) * Math.PI * 2,
          el = t * Math.PI * 0.5,
          bulge = 1.0 + 0.09 * Math.pow(Math.sin(Math.min(1, t * 1.5 + 0.12) * Math.PI), 0.8),
          wrap = 1 + 0.055 * Math.pow(Math.abs(Math.sin(t * 7.5 + (a < Math.PI ? a : 6.283 - a) * 1.15)), 0.7),
          r = Math.cos(el * 0.985) * bulge * wrap;
        pos.push([
          Math.sin(a) * 0.086 * hs * r,
          hc.y - 0.022 * hs + (-0.012 + 0.028 * Math.cos(a) - 0.012 * Math.cos(a * 2)) * hs * (1 - t) + Math.sin(el) * 0.118 * hs * wrap,
          hc.z + Math.cos(a) * 0.109 * hs * r,
        ]);
        w.push({ [BI.Head]: 1 });
      }
    for (let j = 0; j < B; j++)
      for (let i = 0; i < A; i++) {
        const a = j * A + i,
          b = j * A + ((i + 1) % A);
        faces.push([a, b, b + A, a + A]);
      }
    emit('turban', { pos, w, faces }, { uvOf: (p) => [Math.atan2(p[0], p[2]) * 0.16, p[1] * 1.0] });
  }

  /* ---------- body: drop faces hidden under the cloth ---------- */
  const body = extract('body', P),
    bmap = [];
  {
    const seen = new Map();
    for (const f of base.groups.body)
      for (const [i] of f)
        if (!seen.has(i)) {
          seen.set(i, 1);
          bmap.push(i);
        }
  }
  const hide = body.pos.map((p, i) => {
    const w = body.w[i],
      limb = isArm(w);
    if (cfg.boots && p[1] < bootTop - 0.04 * k) return true;
    if (limb > 0.5) return armT(p) < sleeve - 0.06 * k;
    if ((w[BI.Head] || 0) + (w[BI.neck_01] || 0) > 0.3) return false;
    if (p[1] > waist) return neckF(p) > 0.035 * k;
    const e = cfg.trousers ? cfg.trousers(knee, J.foot_l.y) + 0.05 * k : hem + 0.12 * k;
    return p[1] > e && p[1] < waist + 0.1 && Math.abs(p[0]) < Math.abs(sh.x) * 1.15;
  });
  const keep = [],
    uv = [];
  body.faces.forEach((f, i) => {
    if (!f.every((q) => hide[q])) {
      keep.push(f);
      uv.push(base.groups.body[i].map(([, t]) => base.vt[t]));
    }
  });
  const bn = normalsOf(body.pos, body.faces),
    dm = {};
  for (const e in D) dm[e] = bmap.map((i) => D[e][i]);
  emit('skin', { pos: body.pos, w: body.w, faces: keep }, { uv, morphs: dm, normals: bn });

  /* hair & beard roots: uv = (density, length factor); shells are grown at runtime */
  const hc = V(0, eye.y, J.Head.z);
  const hairF = (p) => {
    const a = Math.abs(Math.atan2(p[0], p[2] - (eye.z - 0.085 * hs))),
      pts = [
        [0, 0.07],
        [0.45, 0.069],
        [0.8, 0.062],
        [1.02, 0.036],
        [1.25, 0.012],
        [1.45, 0.004],
        [1.62, 0.04],
        [1.95, 0.03],
        [2.2, -0.025],
        [2.6, -0.062],
        [3.15, -0.07],
      ];
    let y = pts[0][1];
    for (let i = 1; i < pts.length; i++)
      if (a >= pts[i - 1][0]) y = lerp(pts[i - 1][1], pts[i][1], clamp((a - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), 0, 1));
    return (p[1] - eye.y) / hs - y + 0.0035 * Math.sin(p[0] * 310) * Math.sin(p[0] * 131 + 1);
  };
  const headW = body.w.map((w) => (w[BI.Head] || 0) > 0.45);
  const head = { pos: body.pos, w: body.w, faces: body.faces.filter((f) => f.every((i) => headW[i])) };
  if (cfg.hair) {
    const h = clip(head, (p) => hairF(p) + 0.004);
    emit('hair', h, { uvOf: (p) => [smooth(hairF(p), -0.004, 0.024), lerp(cfg.hair[1], cfg.hair[0], smooth(hairF(p), 0.0, 0.055))] });
  }
  if (cfg.beard) {
    let mouthY = 0,
      n = 0,
      mz = 0;
    for (const f of base.groups['helper-upper-teeth'])
      for (const [i] of f) {
        mouthY += P[i][1];
        mz = Math.max(mz, P[i][2]);
        n++;
      }
    mouthY = mouthY / n - 0.004;
    const F = (p) => {
      const x = Math.abs(p[0]) / hs,
        y = (p[1] - mouthY) / hs,
        z = (p[2] - eye.z) / hs;
      if (z < -0.095) return -0.01;
      const lip = Math.hypot(x / 0.029, (y + 0.001) / 0.0135) - 1;
      const line = 0.004 + smooth(x, 0.024, 0.066) * (cfg.stubble ? 0.006 : 0.024);
      const jaw = Math.min(line - y, y + 0.078, lip * 0.013, z + 0.095);
      const mous = Math.min(0.0185 - y, y + 0.004, 0.034 - x, lip * 0.013 + 0.001);
      if (cfg.moustache)
        return Math.min(
          0.02 - y - 0.1 * Math.max(0, x - 0.018),
          y + 0.003 - 0.25 * Math.max(0, x - 0.024),
          0.044 - x,
          lip * 0.013 + 0.0015,
        );
      return Math.max(jaw, mous);
    };
    const b = clip(head, F);
    emit('beard', b, {
      uvOf: (p) => [smooth(F(p), -0.002, cfg.moustache ? 0.0045 : 0.02), cfg.beard * (0.5 + 0.5 * smooth(mouthY - p[1], -0.02, 0.03))],
    });
  }

  /* eyes, teeth, brows, lashes */
  {
    const m = { pos: [], w: [], faces: [] },
      uvs = [];
    for (const s of ['l', 'r']) {
      const vs = [...new Set(base.groups[`helper-${s}-eye`].flat().map((c) => c[0]))],
        c = V();
      for (const i of vs) c.add(V(...P[i]).multiplyScalar(1 / vs.length));
      let r = 0;
      for (const i of vs) r = Math.max(r, Math.abs(P[i][1] - c.y));
      r *= 0.99;
      const b = m.pos.length,
        U = 20,
        H = 14;
      for (let j = 0; j <= H; j++)
        for (let i = 0; i <= U; i++) {
          const th = (j / H) * Math.PI,
            ph = (i / U) * Math.PI * 2,
            x = Math.sin(th) * Math.cos(ph),
            y = Math.sin(th) * Math.sin(ph),
            z = Math.cos(th);
          m.pos.push([c.x + x * r, c.y + y * r, c.z + z * r * (th < 0.5 ? 1 + 0.05 * (1 - th / 0.5) : 1)]);
          m.w.push({ [BI.Head]: 1 });
          const q = z > 0 ? (th / Math.PI) * 0.999 : 0.499;
          uvs.push([0.5 + Math.cos(ph) * q, 0.5 + Math.sin(ph) * q]);
        }
      for (let j = 0; j < H; j++)
        for (let i = 0; i < U; i++) {
          const a = b + j * (U + 1) + i;
          m.faces.push([a, a + U + 1, a + U + 2, a + 1]);
        }
    }
    emit('eyes', m, { uvOf: (p, i) => uvs[i] });
  }
  {
    const t = merge(extract('helper-upper-teeth', P), extract('helper-lower-teeth', P));
    const ids = [];
    for (const g of ['helper-upper-teeth', 'helper-lower-teeth']) {
      const s = new Set();
      for (const f of base.groups[g])
        for (const [i] of f)
          if (!s.has(i)) {
            s.add(i);
            ids.push(i);
          }
    }
    t.edge = undefined;
    emit('teeth', t, { morphs: { mouthOpen: ids.map((i) => D.mouthOpen[i]) } });
  }
  const fit = (n, part, push) => {
    const o = parseObj(sys(n + '.obj')),
      sc = {},
      rows = [];
    let on = false;
    for (const l of fs.readFileSync(sys(n + '.mhclo'), 'utf8').split('\n')) {
      const p = l.trim().split(/\s+/);
      if (/^[xyz]_scale$/.test(p[0])) sc[p[0][0]] = [+p[1], +p[2], +p[3]];
      else if (p[0] === 'verts') on = true;
      else if (on && p.length >= 9 && !isNaN(p[0])) rows.push(p.map(Number));
      else if (on && p.length === 1 && p[0] !== '' && !isNaN(p[0])) rows.push([+p[0], +p[0], +p[0], 1, 0, 0, 0, 0, 0]);
      else if (on && rows.length) break;
    }
    const ax = { x: 0, y: 1, z: 2 },
      s = {};
    for (const a in ax) s[a] = Math.abs(P[sc[a][0]][ax[a]] - P[sc[a][1]][ax[a]]) / sc[a][2];
    const m = {
        pos: rows.map((r) =>
          [0, 1, 2].map((c) => P[r[0]][c] * r[3] + P[r[1]][c] * r[4] + P[r[2]][c] * r[5] + r[6 + c] * s['xyz'[c]] + (c === 2 ? push : 0)),
        ),
        w: rows.map(() => ({ [BI.Head]: 1 })),
        faces: [],
      },
      uv = [];
    for (const f of Object.values(o.groups).flat()) {
      m.faces.push(f.map((c) => c[0]));
      uv.push(f.map((c) => o.vt[c[1]]));
    }
    const mo = {};
    for (const e in D) mo[e] = rows.map((r) => [0, 1, 2].map((c) => D[e][r[0]][c] * r[3] + D[e][r[1]][c] * r[4] + D[e][r[2]][c] * r[5]));
    emit(part, m, { uv, morphs: mo });
  };
  fit('eyebrow010', 'brows', 0.0006);
  fit('eyelashes01', 'lashes', 0);

  /* anchor points for runtime props */
  const local = (b, p) => p.clone().sub(J[b]).applyQuaternion(bindQ[b].clone().invert()).toArray();
  scene.setExtras({
    height: top,
    hip: J.pelvis.y,
    headScale: hs,
    k,
    eye: local('Head', eye),
    backL: local('spine_03', V(L.x * 0.72, L.y + 0.035 * k, L.z - 0.085 * k)),
    backR: local('spine_03', V(L.x * -0.05, L.y - 0.0 * k, L.z - 0.125 * k)),
    chest: local('spine_03', V(0, L.y - 0.1 * k, L.z + 0.125 * k)),
    hipL: local('pelvis', V(0.17 * k, waist, 0)),
    bind: Object.fromEntries(['hand_l', 'hand_r', 'Head', 'spine_03', 'pelvis', 'lowerarm_l'].map((b) => [b, bindQ[b].toArray()])),
  });
  console.log(name, 'height', top.toFixed(2), stats.join(' '));
  return doc;
}

/* -------------------------------------------------------------------- casting */
const race = (age, a = 0.55) => ({ [`african-${age}`]: a, [`caucasian-${age}`]: 1 - a });
const scale = (o, s) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * s]));
// Highland Ethiopian features: narrow, straight nose; large eyes; defined cheekbones; oval face.
const face = (s = 1) =>
  scale(
    {
      'nose-width1-decr': 0.35,
      'nose-width2-decr': 0.45,
      'nose-width3-decr': 0.55,
      'nose-flaring-decr': 0.35,
      'l-cheek-bones-incr': 0.5,
      'r-cheek-bones-incr': 0.5,
      'head-oval': 0.35,
      'l-eye-scale-incr': 0.28,
      'r-eye-scale-incr': 0.28,
      'mouth-upperlip-volume-incr': 0.3,
    },
    s,
  );
const CAST = {
  boy: {
    targets: {
      ...scale(race('male-child', 0.5), 0.88),
      ...scale(race('male-young', 0.5), 0.12),
      'universal-male-child-maxmuscle-averageweight': 0.3,
      'universal-male-child-averagemuscle-minweight': 0.4,
      ...face(0.9),
      'l-eye-scale-incr': 0.5,
      'r-eye-scale-incr': 0.5,
    },
    sleeve: 0.2,
    hem: (kn, k) => kn + 0.045 * k,
    flare: 0.1,
    trousers: (kn, an) => lerp(kn, an, 0.22),
    drape: 'sash',
    hair: [0.052, 0.012],
  },
  warrior: {
    targets: { ...race('male-young', 0.55), 'universal-male-young-maxmuscle-averageweight': 0.75, ...face(1), 'chin-triangle': 0.2 },
    scale: 1.03,
    sleeve: 0.52,
    hem: (kn, k) => kn - 0.02 * k,
    flare: 0.12,
    trousers: (kn, an) => lerp(kn, an, 0.8),
    drape: 'wrap',
    fur: 'full',
    beard: 0.02,
    sash: 1.5,
  },
  youth: {
    targets: {
      ...race('male-young', 0.6),
      'universal-male-young-averagemuscle-minweight': 0.45,
      'universal-male-young-maxmuscle-averageweight': 0.2,
      ...face(0.8),
      'nose-hump-incr': 0.3,
    },
    scale: 0.98,
    sleeve: 0.3,
    hem: (kn, k) => kn + 0.02 * k,
    flare: 0.1,
    trousers: (kn, an) => lerp(kn, an, 0.55),
    drape: 'sash',
    hair: [0.04, 0.01],
    beard: 0.005,
  },
  elder: {
    targets: { ...race('male-old', 0.55), 'universal-male-old-averagemuscle-minweight': 0.5, ...face(0.9), 'nose-hump-incr': 0.5 },
    scale: 0.97,
    sleeve: 0.5,
    hem: (kn, k) => kn - 0.18 * k,
    flare: 0.14,
    trousers: (kn, an) => lerp(kn, an, 0.85),
    drape: 'wrap',
    turban: 'wrap',
    beard: 0.03,
  },
  woman: {
    targets: { ...race('female-young', 0.55), ...face(0.8) },
    scale: 0.98,
    sleeve: 0.46,
    neck: 0.9,
    hem: (kn, k) => 0.07 * k,
    flare: 0.22,
    drape: 'wrap',
    turban: true,
    hair: [0.012, 0.006],
  },
  // the soldiers: farmers and herders who answered the drum, each with a face of his own
  fighter: {
    targets: {
      ...race('male-young', 0.42),
      ...scale(race('male-old', 0.5), 0.22),
      'universal-male-young-averagemuscle-minweight': 0.35,
      'universal-male-young-maxmuscle-averageweight': 0.35,
      ...face(1.15),
      'nose-hump-incr': 0.6,
      'chin-triangle': 0.45,
    },
    scale: 1.0,
    sleeve: 0.5,
    hem: (kn, k) => kn - 0.01 * k,
    flare: 0.12,
    trousers: (kn, an) => lerp(kn, an, 0.6),
    drape: 'wrap',
    turban: 'wrap',
    beard: 0.022,
    belt: true,
  },
  guard: {
    targets: {
      ...race('male-young', 0.72),
      ...scale(race('male-old', 0.7), 0.12),
      'universal-male-young-maxmuscle-averageweight': 0.5,
      ...face(0.6),
      'head-fat-decr': 0.5,
      'nose-hump-incr': 0.15,
    },
    scale: 1.01,
    sleeve: 0.34,
    hem: (kn, k) => kn + 0.01 * k,
    flare: 0.11,
    trousers: (kn, an) => lerp(kn, an, 0.45),
    drape: 'sash',
    hair: [0.05, 0.014],
    beard: 0.01,
    stubble: true,
    belt: true,
  },
  // the Italians: Mediterranean faces, closed collars, laced boots
  soldato: {
    targets: {
      ...race('male-young', 0.04),
      'universal-male-young-averagemuscle-averageweight': 0.3,
      'universal-male-young-maxmuscle-averageweight': 0.3,
      'nose-hump-incr': 0.45,
      'nose-width1-decr': 0.3,
      'chin-triangle': 0.15,
      'l-cheek-bones-incr': 0.2,
      'r-cheek-bones-incr': 0.2,
    },
    scale: 0.985,
    sleeve: 0.535,
    neck: 0.8,
    hem: (kn, k) => kn + 0.17 * k,
    flare: 0.05,
    trousers: (kn, an) => lerp(kn, an, 0.5),
    boots: (kn, an) => lerp(kn, an, 0.22),
    buttons: 6,
    hair: [0.01, 0.005],
    beard: 0.01,
    moustache: true,
    belt: true,
    sash: 0.62,
  },
  capitano: {
    targets: {
      ...race('male-young', 0.02),
      ...scale(race('male-old', 0.02), 0.34),
      'universal-male-young-maxmuscle-averageweight': 0.3,
      'nose-hump-incr': 0.85,
      'nose-width1-decr': 0.4,
      'nose-width2-decr': 0.2,
      'chin-triangle': 0.35,
      'l-cheek-bones-incr': 0.5,
      'r-cheek-bones-incr': 0.5,
    },
    scale: 1.02,
    sleeve: 0.54,
    neck: 0.8,
    hem: (kn, k) => kn + 0.15 * k,
    flare: 0.05,
    trousers: (kn, an) => lerp(kn, an, 0.4),
    boots: (kn, an) => lerp(kn, an, 0.06),
    buttons: 7,
    hair: [0.01, 0.005],
    beard: 0.014,
    moustache: true,
    sash: 1.15,
  },
  // younger children: before puberty one body serves both, so dress and headscarf tell them apart
  kid: {
    targets: {
      ...race('male-child', 0.52),
      'universal-male-child-averagemuscle-minweight': 0.35,
      ...face(0.6),
      'l-eye-scale-incr': 0.6,
      'r-eye-scale-incr': 0.6,
    },
    scale: 0.86,
    sleeve: 0.22,
    hem: (kn, k) => kn - 0.02 * k,
    flare: 0.11,
    trousers: (kn, an) => lerp(kn, an, 0.1),
    drape: 'sash',
    hair: [0.032, 0.009],
  },
  girl: {
    targets: {
      ...race('male-child', 0.5),
      'universal-male-child-averagemuscle-minweight': 0.35,
      ...face(0.8),
      'l-eye-scale-incr': 0.75,
      'r-eye-scale-incr': 0.75,
    },
    scale: 0.84,
    sleeve: 0.34,
    hem: (kn, k) => kn - 0.26 * k,
    flare: 0.17,
    drape: 'sash',
    turban: true,
    hair: [0.012, 0.006],
  },
};

const io = new NodeIO();
fs.mkdirSync(OUT, { recursive: true });
for (const [n, c] of Object.entries(CAST)) await io.write(path.join(OUT, n + '.glb'), build(n, c));

/* -------------------------------------------------------------- shared clips */
const CLIPS = {
  idle: [1, 'Idle_Loop'],
  talk: [1, 'Idle_Talking_Loop'],
  walk: [1, 'Walk_Loop'],
  jog: [1, 'Jog_Fwd_Loop'],
  sprint: [1, 'Sprint_Loop'],
  crouchIdle: [1, 'Crouch_Idle_Loop'],
  crouchWalk: [1, 'Crouch_Fwd_Loop'],
  jumpStart: [1, 'Jump_Start'],
  jumpLoop: [1, 'Jump_Loop'],
  jumpLand: [1, 'Jump_Land'],
  roll: [1, 'Roll'],
  hitChest: [1, 'Hit_Chest'],
  hitHead: [1, 'Hit_Head'],
  fall: [1, 'Death01'],
  interact: [1, 'Interact'],
  swordIdle: [1, 'Sword_Idle'],
  sit: [1, 'Sitting_Idle_Loop'],
  sitTalk: [1, 'Sitting_Talking_Loop'],
  kneel: [1, 'Fixing_Kneeling'],
  cheer: [1, 'Dance_Loop'],
  kick: [2, 'Melee_Hook'],
  atkA: [2, 'Sword_Regular_A'],
  atkARec: [2, 'Sword_Regular_A_Rec'],
  atkB: [2, 'Sword_Regular_B'],
  atkBRec: [2, 'Sword_Regular_B_Rec'],
  atkC: [2, 'Sword_Regular_C'],
  heavy: [1, 'Sword_Attack'],
  dash: [2, 'Sword_Dash_RM'],
  block: [2, 'Sword_Block'],
  shieldIdle: [2, 'Idle_Shield_Loop'],
  shieldHit: [2, 'Idle_Shield_Break'],
  shieldBash: [2, 'Shield_OneShot'],
  knockback: [2, 'Hit_Knockback'],
  getUp: [2, 'LayToIdle'],
  armsFolded: [2, 'Idle_FoldArms_Loop'],
  call: [2, 'Idle_Rail_Call'],
  yes: [2, 'Yes'],
  carryWalk: [2, 'Walk_Carry_Loop'],
  chop: [2, 'TreeChopping_Loop'],
  harvest: [2, 'Farm_Harvest'],
  throw: [2, 'OverhandThrow'],
  jab: [1, 'Punch_Jab'],
  cross: [1, 'Punch_Cross'],
  slideIn: [2, 'Slide_Start'],
  slide: [2, 'Slide_Loop'],
  slideOut: [2, 'Slide_Exit'],
  shieldRush: [2, 'Shield_Dash_RM'],
  push: [1, 'Push_Loop'],
  torch: [1, 'Idle_Torch_Loop'],
};
{
  const doc = new Document(),
    buf = doc.createBuffer(),
    scene = doc.createScene('anims'),
    nodes = {};
  for (const [b, p] of HIER) {
    nodes[b] = doc.createNode(b);
    p ? nodes[p].addChild(nodes[b]) : scene.addChild(nodes[b]);
  }
  const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
  for (const [n, [lib, src]] of Object.entries(CLIPS)) {
    const L = lib === 1 ? A1 : A2,
      an = L.g.animations.find((a) => a.name === src),
      T = lib === 1 ? T1 : T2;
    if (!an) throw new Error('missing clip ' + src);
    let dur = 0;
    for (const s of an.samplers) dur = Math.max(dur, L.g.accessors[s.input].max[0]);
    const fps = 30,
      N = Math.max(2, Math.round(dur * fps) + 1),
      S = sampler(L, an),
      times = Float32Array.from({ length: N }, (_, i) => (i / (N - 1)) * dur);
    const id = (b) => L.idx[lib === 1 ? UAL1[b] : b],
      fix = {};
    for (const b of BONES) fix[b] = T(id(b)).q.clone().invert().multiply(REST[b].q);
    const rot = Object.fromEntries(BONES.map((b) => [b, new Float32Array(N * 4)])),
      pel = new Float32Array(N * 3),
      hip = T(id('pelvis')).p.y,
      last = {};
    for (let i = 0; i < N; i++) {
      const W = S(times[i]),
        w = {};
      for (const [b, p] of HIER) {
        w[b] = W(id(b)).q.clone().multiply(fix[b]);
        const q = p ? w[p].clone().invert().multiply(w[b]) : w[b].clone();
        q.normalize();
        if (last[b] && last[b].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        last[b] = q;
        rot[b].set(q.toArray(), i * 4);
      }
      pel.set(
        W(id('pelvis'))
          .p.multiplyScalar(1 / hip)
          .toArray(),
        i * 3,
      );
    }
    // remove travel so gameplay code owns horizontal motion; loops and in-place clips are unaffected
    if (/_RM$/.test(src)) {
      const e = (N - 1) * 3;
      const dx = pel[e] - pel[0],
        dz = pel[e + 2] - pel[2];
      let track = 0;
      for (let i = 0; i < N; i++) {
        track = i / (N - 1);
        pel[i * 3] -= dx * track;
        pel[i * 3 + 2] = pel[2] + (pel[i * 3 + 2] - pel[2]) * 0.0;
      }
    }
    const a = doc.createAnimation(n),
      tA = A('SCALAR', times);
    const add = (b, pth, arr, t) => {
      const s = doc.createAnimationSampler().setInput(tA).setOutput(A(t, arr));
      a.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes[b]).setTargetPath(pth).setSampler(s));
    };
    for (const b of BONES) add(b, 'rotation', rot[b], 'VEC4');
    add('pelvis', 'translation', pel, 'VEC3'); // hip-height units
  }
  /* a front kick made from the guard stance: chamber the knee, drive the heel, draw back */
  {
    const N = 22,
      dur = 0.72,
      times = Float32Array.from({ length: N }, (_, i) => (i / (N - 1)) * dur),
      an = A1.g.animations.find((a) => a.name === 'Sword_Idle'),
      W = sampler(A1, an)(0),
      id = (b) => A1.idx[UAL1[b]],
      hip = T1(id('pelvis')).p.y;
    const K = [
        [0, 0, 0, 0],
        [0.24, -98, 106, 8],
        [0.4, -96, 6, 20],
        [0.5, -92, 10, 19],
        [0.68, -70, 96, 8],
        [1, 0, 0, 0],
      ],
      at = (t, c) => {
        let i = 1;
        while (i < K.length - 1 && K[i][0] < t) i++;
        const a = K[i - 1],
          b = K[i],
          u = smooth(t, a[0], b[0]);
        return (lerp(a[c], b[c], u) * Math.PI) / 180;
      };
    const rot = Object.fromEntries(BONES.map((b) => [b, new Float32Array(N * 4)])),
      pel = new Float32Array(N * 3),
      X = V(1, 0, 0),
      base0 = {};
    for (const b of BONES)
      base0[b] = W(id(b))
        .q.clone()
        .multiply(T1(id(b)).q.clone().invert().multiply(REST[b].q));
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1),
        th = at(t, 1),
        kn = at(t, 2),
        ln = at(t, 3),
        w = {};
      const amt = Math.min(1, Math.abs(th) / 1.2);
      for (const [b, p] of HIER) {
        let q = base0[b].clone();
        const up = /^(spine|neck|Head|clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/.test(b);
        if (up) q.premultiply(new THREE.Quaternion().setFromAxisAngle(X, -ln * (/^spine_01/.test(b) ? 0.6 : 1)));
        if (b === 'thigh_r')
          q = REST[b].q
            .clone()
            .slerp(q, 1 - amt)
            .premultiply(new THREE.Quaternion().setFromAxisAngle(X, th));
        if (/^(calf|foot|ball)_r/.test(b))
          q = REST[b].q
            .clone()
            .slerp(q, 1 - amt)
            .premultiply(new THREE.Quaternion().setFromAxisAngle(X, th + kn + (b === 'calf_r' ? 0 : -0.25 * amt)));
        w[b] = q;
        const l = p ? w[p].clone().invert().multiply(q) : q.clone();
        l.normalize();
        rot[b].set(l.toArray(), i * 4);
      }
      const P = W(id('pelvis'))
        .p.clone()
        .multiplyScalar(1 / hip);
      P.z += 0.05 * amt;
      pel.set(P.toArray(), i * 3);
    }
    const a = doc.createAnimation('frontKick'),
      tA = A('SCALAR', times),
      add = (b, pth, arr, t) => {
        const s = doc.createAnimationSampler().setInput(tA).setOutput(A(t, arr));
        a.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes[b]).setTargetPath(pth).setSampler(s));
      };
    for (const b of BONES) add(b, 'rotation', rot[b], 'VEC4');
    add('pelvis', 'translation', pel, 'VEC3');
  }
  await io.write(path.join(OUT, 'anims.glb'), doc);
}
