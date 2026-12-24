// Sculpts the highland horse from anatomy: a smooth blend of muscles and bones is turned into a mesh, thinned, skinned and saved.
// Usage: node tools/build-horse.mjs <output-dir>
// All original work, no source files. Metres; +Z is forward, +X is the horse's left, ground at y = 0.
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';

const OUT = process.argv[2], V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp } = THREE.MathUtils, smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; /* edges may be given in either order */ await MeshoptSimplifier.ready;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/* ---- joints (left side; the right is mirrored) ---- */
export const JOINTS = {
  body: [0, 1.10, .10], hips: [0, 1.15, -.18], neck1: [0, 1.16, .44], neck2: [0, 1.40, .66], head: [0, 1.63, .87], tail1: [0, 1.25, -.68], tail2: [0, 1.00, -.80], tail3: [0, .74, -.82],
  f1: [.140, .98, .45], f2: [.135, .82, .27], f3: [.125, .43, .325], f4: [.120, .155, .318], f5: [.120, .04, .375],
  h1: [.115, 1.10, -.42], h2: [.150, .80, -.35], h3: [.120, .53, -.655], h4: [.120, .165, -.635], h5: [.120, .04, -.575],
};
const BONES = ['body', 'hips', 'neck1', 'neck2', 'head', 'tail1', 'tail2', 'tail3', ...['f', 'h'].flatMap((l) => [1, 2, 3, 4].flatMap((n) => [`${l}${n}_l`, `${l}${n}_r`]))], BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

/* ---- the sculpture: tapered, flattened capsules [a, b, ra, rb, xScale, bone, blend] ---- */
const P = [];
const c = (a, b, ra, rb, sx, bone, k = .05) => { const d = b.map((v, i) => v - a[i]); P.push({ a, d, ra, rb, sx, bone, k, l2: Math.max(1e-9, (d[0] / sx) ** 2 + d[1] ** 2 + d[2] ** 2), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, cz: (a[2] + b[2]) / 2, R: Math.hypot(...d) / 2 + Math.max(ra, rb) * Math.max(1, sx) }); };
// trunk
c([0, 1.055, .28], [0, 1.025, -.10], .282, .285, .78, 'body'); c([0, 1.025, -.10], [0, 1.09, -.40], .283, .255, .84, 'hips', .06); c([0, 1.13, -.42], [0, 1.10, -.56], .240, .185, .93, 'hips', .06);
c([0, 1.285, .34], [0, 1.255, .06], .095, .060, .62, 'body', .07); c([.075, 1.20, -.36], [.070, 1.21, -.56], .135, .105, 1, 'hips', .05); c([.060, 1.02, .46], [.062, .91, .48], .135, .100, .95, 'body', .035); c([0, 1.20, -.62], [0, 1.24, -.72], .060, .032, 1, 'tail1', .04);
// shoulder and foreleg
c([.085, 1.26, .27], [.140, 1.00, .47], .100, .105, .72, 'body', .035); c([.135, 1.10, .27], [.150, .90, .285], .115, .080, .72, 'f1', .030); c([.140, .98, .46], [.138, .83, .29], .088, .078, .85, 'f1', .035);
c([.135, .82, .275], [.126, .45, .325], .076, .040, .86, 'f2', .030); c([.150, .75, .305], [.136, .57, .335], .058, .034, .8, 'f2', .022); c([.125, .765, .225], [.124, .55, .285], .048, .028, .8, 'f2', .022);
c([.125, .465, .328], [.125, .415, .330], .043, .041, .95, 'f3', .014); c([.125, .42, .325], [.120, .165, .320], .029, .025, .92, 'f3', .012); c([.124, .39, .296], [.120, .185, .292], .017, .017, .8, 'f3', .010);
c([.120, .160, .314], [.120, .145, .316], .034, .034, .95, 'f4', .012); c([.120, .150, .320], [.120, .080, .360], .027, .032, 1, 'f4', .012);
// hindquarters and hind leg
c([.105, 1.10, -.42], [.145, .83, -.355], .165, .098, .74, 'h1', .035); c([.085, 1.13, -.57], [.115, .84, -.545], .118, .080, .80, 'h1', .030); c([.150, .86, -.32], [.150, .79, -.335], .072, .062, .75, 'h1', .025);
c([.148, .80, -.38], [.122, .555, -.645], .098, .038, .72, 'h2', .028); c([.128, .82, -.50], [.120, .60, -.672], .058, .018, .7, 'h2', .020);
c([.120, .555, -.650], [.120, .500, -.655], .043, .040, .88, 'h3', .014); c([.120, .590, -.690], [.120, .520, -.688], .019, .021, .8, 'h3', .014); c([.120, .52, -.655], [.120, .175, -.638], .032, .027, .92, 'h3', .012); c([.120, .47, -.690], [.120, .200, -.664], .017, .017, .8, 'h3', .010);
c([.120, .170, -.640], [.120, .155, -.638], .036, .036, .95, 'h4', .012); c([.120, .160, -.634], [.120, .085, -.592], .028, .033, 1, 'h4', .012);
// neck
c([0, 1.13, .44], [0, 1.39, .665], .200, .138, .60, 'neck1', .06); c([0, 1.39, .665], [0, 1.59, .845], .138, .096, .66, 'neck2', .05); c([0, 1.33, .36], [0, 1.52, .605], .080, .062, .55, 'neck1', .05); c([0, 1.52, .605], [0, 1.68, .81], .062, .046, .55, 'neck2', .05); c([.045, 1.12, .50], [.040, 1.44, .78], .070, .042, .9, 'neck1', .035); c([0, 1.00, .54], [0, 1.33, .755], .085, .058, .8, 'neck1', .05);
// head
const H = 'head'; c([0, 1.650, .905], [0, 1.560, 1.000], .080, .080, .84, H, .03); c([.030, 1.520, .925], [.028, 1.460, .995], .082, .058, .50, H, .022); c([0, 1.555, 1.025], [0, 1.315, 1.215], .064, .043, .74, H, .025); c([0, 1.455, 1.015], [0, 1.275, 1.165], .043, .030, .80, H, .022);
c([.020, 1.505, 1.055], [.018, 1.420, 1.115], .040, .022, .8, H, .018); c([0, 1.315, 1.215], [0, 1.270, 1.222], .052, .047, .98, H, .020); c([0, 1.245, 1.190], [0, 1.238, 1.200], .030, .028, 1.15, H, .014); c([.030, 1.300, 1.248], [.030, 1.285, 1.246], .022, .020, .8, H, .012);
c([.056, 1.600, .985], [.060, 1.580, 1.030], .026, .020, .8, H, .015); c([.058, 1.540, 1.000], [.052, 1.515, 1.060], .017, .012, .8, H, .015); c([.042, 1.705, .885], [.056, 1.825, .905], .023, .005, .85, H, .012);
const HOOF = [[[.120, .078, .358], [.120, .012, .383], 'f4'], [[.120, .082, -.594], [.120, .012, -.566], 'h4']].map(([a, b, bone]) => { const n = P.length; c(a, b, .037, .053, .98, bone, .004); return P[n]; }); P.length -= 2;
const CUT = [[[.034, 1.303, 1.274], [.037, 1.283, 1.262], .0115, .010], [[.046, 1.262, 1.150], [.030, 1.250, 1.246], .0035, .004], [[.044, 1.728, .905], [.056, 1.805, .918], .0135, .004], [[.079, 1.560, 1.013], [.079, 1.560, 1.015], .0165, .0165]].map((q) => { const n = P.length; c(q[0], q[1], q[2], q[3], 1, H, .006); return P.splice(n, 1)[0]; });

const cap = (p, x, y, z) => { const ax = (x - p.a[0]) / p.sx, ay = y - p.a[1], az = z - p.a[2], dx = p.d[0] / p.sx, t = clamp((ax * dx + ay * p.d[1] + az * p.d[2]) / p.l2, 0, 1), d = Math.hypot(ax - dx * t, ay - p.d[1] * t, az - p.d[2] * t) - (p.ra + (p.rb - p.ra) * t); return d * (p.sx < 1 ? .5 + .5 * p.sx : 1); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const body = (X, y, z) => { const x = Math.abs(X); let d = 1; for (const p of P) { const q = Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.R; if (q > d + .07 && q > .06) continue; d = smin(d, cap(p, x, y, z), p.k); }
  if (z > .85 && y > 1.2) for (const p of CUT) d = -smin(-d, cap(p, x, y, z), .006); return d; };
const hoof = (X, y, z) => Math.max(Math.min(...HOOF.map((p) => cap(p, Math.abs(X), y, z))), -y);
const horse = (x, y, z) => smin(body(x, y, z), y < .16 ? hoof(x, y, z) : 1, .004);

/* ---- naive surface nets ---- */
function nets(f, lo, hi, s) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / s) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), C = 4; const at = (i, j, k) => i + nx * (j + ny * k);
  F.fill(1); for (let k = 0; k < nz; k += C) for (let j = 0; j < ny; j += C) for (let i = 0; i < nx; i += C) { const d = f(lo[0] + (i + 1.5) * s, lo[1] + (j + 1.5) * s, lo[2] + (k + 1.5) * s), far = Math.abs(d) > s * C * 1.9; for (let c2 = k; c2 < Math.min(nz, k + C); c2++) for (let b = j; b < Math.min(ny, j + C); b++) for (let a = i; a < Math.min(nx, i + C); a++) F[at(a, b, c2)] = far ? d : f(lo[0] + a * s, lo[1] + b * s, lo[2] + c2 * s); }
  const id = new Int32Array(F.length).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0, x = 0, y = 0, z = 0, e = 0; const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (!m || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b) && (v[a] < 0) !== (v[a | b] < 0)) { const t = v[a] / (v[a] - v[a | b]); x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); e++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / e) * s, lo[1] + (j + y / e) * s, lo[2] + (k + z / e) * s); }
  const st = [1, nx, nx * ny]; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = at(i, j, k); for (let a = 0; a < 3; a++) { const s0 = F[o] < 0, s1 = F[o + st[a]] < 0; if (s0 === s1) continue; const u = st[(a + 1) % 3], w = st[(a + 2) % 3], q = [id[o - u - w], id[o - w], id[o], id[o - u]]; if (q.some((r) => r < 0)) continue; idx.push(...(s0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); } }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
function thin(m, tris, err = .01) { const [I] = MeshoptSimplifier.simplify(m.idx, m.pos, 3, Math.min(m.idx.length, tris * 3), err, []), map = new Map(), pos = [], idx = []; for (const i of I) { if (!map.has(i)) { map.set(i, pos.length / 3); pos.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); } idx.push(map.get(i)); } return { pos: new Float32Array(pos), idx: new Uint32Array(idx) }; }
const grad = (f, p, e = .004) => V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();

/* ---- skinning: every point listens to the muscles nearest to it ---- */
const side = (b, x) => (/^[fh]\d/.test(b) ? b + (x >= 0 ? '_l' : '_r') : b);
function weigh(x, y, z) { const near = {}; let m = 9; for (const p of [...P, ...HOOF]) { const d = cap(p, Math.abs(x), y, z); if (d < (near[p.bone] ?? 9)) near[p.bone] = d; m = Math.min(m, d); } const w = {}; let s = 0; for (const b in near) { const leg = /[234]/.test(b[1]) && /^[fh]/.test(b), v = Math.exp(-(near[b] - m) / (leg ? .011 : .030)); if (v > .02) { w[side(b, x)] = v; s += v; } } for (const b in w) w[b] /= s; return w; }

const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('horse'), skin = doc.createSkin('rig'), ibm = [], nodes = {}, root = doc.createNode('rig'); scene.addChild(root);
for (const b of BONES) { const [k, s] = b.split('_'), j = [...JOINTS[k]]; if (s === 'r') j[0] *= -1; nodes[b] = doc.createNode(b).setTranslation(j); root.addChild(nodes[b]); skin.addJoint(nodes[b]); ibm.push(...new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2]).elements); }
const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf); skin.setInverseBindMatrices(A('MAT4', new Float32Array(ibm))).setSkeleton(root);
function emit(name, { pos, idx }, { nor, uv, col, w }) {
  const n = pos.length / 3, N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 4), J = new Uint8Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const p = V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.set(nor(p, i).toArray(), i * 3); U.set(uv ? uv(p, i) : [p.z, p.y], i * 2); C.set([...(col ? col(p, i) : [0, 0, 0]), 1], i * 4); const e = Object.entries(w(p, i)).sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, b) => a + b[1], 0); e.forEach(([b, v], q) => { J[i * 4 + q] = BI[b]; W[i * 4 + q] = v / s; }); }
  const pr = doc.createPrimitive().setMaterial(doc.createMaterial(name)).setIndices(A('SCALAR', n > 65535 ? idx : new Uint16Array(idx))).setAttribute('POSITION', A('VEC3', new Float32Array(pos))).setAttribute('NORMAL', A('VEC3', N)).setAttribute('TEXCOORD_0', A('VEC2', U)).setAttribute('COLOR_0', A('VEC4', C)).setAttribute('JOINTS_0', A('VEC4', J)).setAttribute('WEIGHTS_0', A('VEC4', W));
  root.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(pr)).setSkin(skin)); console.log(name, idx.length / 3, 'triangles');
}

/* body: colour channels are masks — dark points, bare skin, hoof — so one mesh can wear any coat */
const full = nets(horse, [-.30, -.02, -.80], [.30, 1.88, 1.32], .0085);
emit('coat', thin(full, 17000, .004), { nor: (p) => grad(horse, p), w: (p) => weigh(p.x, p.y, p.z), col: (p) => { const leg = p.z > 0 ? smooth(p.y, .62, .40) : smooth(p.y, .70, .46); return [Math.max(leg * (p.y < .75 ? 1 : 0), smooth(p.y, 1.70, 1.80) * .7), p.z > 1.0 ? smooth(p.y - (p.z - 1.2) * .2, 1.345, 1.285) : 0, p.y < .1 && hoof(p.x, p.y, p.z) < .004 ? 1 : 0]; } });
/* eyes */
{ const g = new THREE.SphereGeometry(.0195, 18, 12), pos = [], idx = [], nn = []; for (const s of [1, -1]) { const b = pos.length / 3; for (let i = 0; i < g.attributes.position.count; i++) { const v = V().fromBufferAttribute(g.attributes.position, i); nn.push(v.clone().normalize()); pos.push(s * .0665 + v.x, 1.560 + v.y, 1.013 + v.z); } for (const i of g.index.array) idx.push(i + b); } emit('eyes', { pos, idx: new Uint32Array(idx) }, { nor: (p, i) => nn[i], w: () => ({ head: 1 }) }); }

/* mane, forelock and tail: tapering locks */
{ const pos = [], idx = [], nn = [], ww = [], tone = [];
  const lock = (r, dir, len, wid, bone, droop, segs = 5, out = V()) => { const sd = dir.clone().cross(V(rnd() - .5, rnd() * .3, rnd() - .5)).normalize(), d = dir.clone().normalize(), p = r.clone(), tn = rnd(); let pv = -1; for (let i = 0; i <= segs; i++) { const t = i / segs, wd = wid * (1 - t * t * .9), b = pos.length / 3; for (const s of [-1, 1]) { const q = p.clone().addScaledVector(sd, s * wd); pos.push(q.x, q.y, q.z); nn.push(V(out.x, .35, out.z).add(V(sd.z, 0, -sd.x).multiplyScalar(.3)).normalize()); ww.push(bone(q, t)); tone.push([tn, t, 0]); } if (pv >= 0) idx.push(pv, pv + 1, b + 1, pv, b + 1, b); pv = b; p.addScaledVector(d, len / segs); d.add(V(0, -droop, 0)).normalize(); } };
  const crest = [[1.735, .875], [1.72, .82], [1.655, .74], [1.575, .645], [1.49, .56], [1.43, .47], [1.40, .38]], nb = (p) => { const u = smooth(p.z, .40, .62), v = smooth(p.z, .66, .88); return { neck1: (1 - v) * (1 - u * .8) + .02, neck2: u * (1 - v * .8), head: v * .8 }; };
  for (let i = 0; i < 1900; i++) { const t = rnd() * (crest.length - 1), a = t | 0, f = t - a, y = lerp(crest[a][0], crest[a + 1][0], f) - .012, z = lerp(crest[a][1], crest[a + 1][1], f), r = V((rnd() - .5) * .022, y, z), k = nb(r), rt = rnd() < .10 ? 1 : -1; lock(r, V(rt * (.75 + rnd() * .5), .35 + rnd() * .35, -.12 + rnd() * .3), .22 + rnd() * .16, .0052, () => k, .52, 5, V(rt, 0, 0)); }
  for (let i = 0; i < 190; i++) lock(V((rnd() - .5) * .04, 1.735, .905), V((rnd() - .5) * .7, .25, 1), .18 + rnd() * .10, .0044, () => ({ head: 1 }), .55, 5, V(0, 0, 1));
  const tb = (p) => { const u = smooth(p.y, 1.16, .96), v = smooth(p.y, .90, .68); return { tail1: 1 - u + .001, tail2: u * (1 - v), tail3: v }; };
  for (let i = 0; i < 900; i++) { const u = Math.pow(rnd(), .8), r = V((rnd() - .5) * .05, 1.265 - u * .16, -.70 - u * .055), sx = (rnd() - .5) * .5; lock(r, V(sx, -.35 - u * .8, -.85 + u * .4), .55 + rnd() * .32 - u * .1, .0050, tb, .42, 7, V(sx, 0, -1)); }
  emit('hair', { pos, idx: new Uint32Array(idx) }, { nor: (p, i) => nn[i], w: (p, i) => ww[i], uv: (p, i) => tone[i].slice(0, 2) }); }

/* tack: each piece is the horse's own surface, grown outward and cut to shape, so it always fits */
const trunk = (x, y, z) => body(x, y, z), box = (v, a, b) => Math.max(a - v, v - b), tack = (name, f, lo, hi, s, tris, extra = {}) => emit(name, thin(nets(f, lo, hi, s), tris, .004), { nor: (p) => grad(f, p, .003), w: (p) => weigh(p.x, p.y, p.z), ...extra });
const cloth = (x, y, z) => Math.max(trunk(x, y, z) - .012 - .003 * Math.sin(z * 34 + y * 9), box(z, -.37 - .02 * Math.sin(y * 7), .27), .86 + .025 * Math.sin(z * 16) - y);
tack('blanket', cloth, [-.32, .80, -.44], [.32, 1.45, .34], .009, 3600, { uv: (p) => [p.z, p.y], col: (p) => { const e = Math.min(.27 - p.z, p.z + .37, p.y - .88); return [clamp(e / .10, 0, 1), 0, 0]; } });
const knob = (x, y, z, a, b, ra, rb, sx) => { const n = P.length; c(a, b, ra, rb, sx, 'body'); return cap(P.splice(n, 1)[0], x, y, z); }, PM = [], mk = (...q) => { const n = P.length; c(...q, 'body'); PM.push(P.splice(n, 1)[0]); };
mk([0, 1.39, .185], [0, 1.49, .222], .046, .022, 2.5); mk([-.035, 1.505, .228], [.035, 1.505, .228], .018, .018, 1); mk([0, 1.38, -.235], [0, 1.50, -.285], .052, .030, 2.7); mk([.11, 1.34, .17], [.03, 1.42, .19], .038, .036, 1); mk([.13, 1.33, -.22], [.05, 1.42, -.25], .040, .036, 1);
const saddle = (X, y, z) => { const x = Math.abs(X); let d = Math.max(trunk(X, y, z) - .036, box(z, -.27, .21), 1.215 - y); for (const p of PM) d = smin(d, cap(p, x, y, z), .035); return d; };
tack('saddle', saddle, [-.30, 1.17, -.38], [.30, 1.66, .30], .009, 3400, { w: () => ({ body: 1 }) });
const plane = (n, o, w) => { const l = Math.hypot(...n); return (x, y, z) => Math.abs(((y - o[0]) * n[0] + (z - o[1]) * n[1]) / l) - w; }, strap = (t, ...f) => (x, y, z) => Math.max(body(x, y, z) - t, ...f.map((q) => q(x, y, z)));
const girth = strap(.015, plane([0, 1], [0, .07], .032), (x, y) => y - .9), breast = strap(.016, plane([1, .16], [1.045, .56], .020), (x, y, z) => .16 - z), crup = strap(.012, plane([1, .12], [1.17, -.6], .016), (x, y, z) => z + .33);
const ax = [-.5817, .8134 * .78], hd = (y, z) => ((1.70 - y) * .78 + (z - .90) * .625), headOnly = (x, y, z) => Math.max(.86 - z, 1.24 - y);
const nose = strap(.007, (x, y, z) => Math.abs(hd(y, z) - .335) - .012, headOnly), brow = strap(.007, (x, y, z) => Math.abs(hd(y, z) - .075) - .011, headOnly, (x, y, z) => .93 - z), poll = strap(.007, (x, y, z) => Math.abs(hd(y, z) + .012 - (1.7 - y) * .18) - .012, (x, y, z) => .82 - z, (x, y) => 1.44 - y);
const cheek = strap(.008, (x, y, z) => { const a = clamp((1.60 - y) / .33, 0, 1), zz = lerp(.955, 1.165, a); return Math.abs((z - zz) * .84) - .009; }, (x, y) => box(y, 1.275, 1.62), (x) => .02 - Math.abs(x));
tack('straps', (x, y, z) => Math.min(girth(x, y, z), breast(x, y, z), crup(x, y, z)), [-.33, .66, -.84], [.33, 1.32, .68], .009, 4200); tack('bridle', (x, y, z) => Math.min(nose(x, y, z), brow(x, y, z), poll(x, y, z), cheek(x, y, z)), [-.14, 1.22, .80], [.14, 1.80, 1.32], .0055, 3600, { w: () => ({ head: 1 }) });
/* brass and red wool: rosettes, bit rings, tassels along the breast strap and brow */
{ const pos = [], idx = [], nn = [], ww = [], add = (g, at, bone, rot) => { if (rot) g.applyQuaternion(rot); g.translate(at.x, at.y, at.z); const b = pos.length / 3; for (let i = 0; i < g.attributes.position.count; i++) { pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); nn.push(V().fromBufferAttribute(g.attributes.normal, i)); ww.push(bone); } for (const i of g.index.array) idx.push(i + b); };
  const surf = (x, y, z, dir) => { const p = V(x, y, z); for (let i = 0; i < 60; i++) p.addScaledVector(dir, body(p.x, p.y, p.z) * .8); return p; }; const T = { pos: [], idx: [], nn: [], ww: [] };
  const tassel = (at, w, len, n) => { for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, d = V(Math.cos(a) * .22, -1, Math.sin(a) * .22).addScaledVector(n, .25), s = V(Math.sin(a), 0, -Math.cos(a)), b = T.pos.length / 3; for (let k = 0; k <= 2; k++) for (const q of [-1, 1]) { const p = at.clone().addScaledVector(d, len * k / 2).addScaledVector(s, q * .0035); T.pos.push(p.x, p.y, p.z); T.nn.push(V(Math.cos(a), .2, Math.sin(a)).addScaledVector(n, .8).normalize()); T.ww.push(w); } for (let k = 0; k < 2; k++) T.idx.push(b + k * 2, b + k * 2 + 1, b + k * 2 + 3, b + k * 2, b + k * 2 + 3, b + k * 2 + 2); } };
  for (const s of [-1, 1]) { for (const [y, z] of [[1.615, .945], [1.40, 1.075]]) { const p = surf(s * .16, y, z, V(-s, 0, 0)); p.x += s * .008; const g = new THREE.CylinderGeometry(.015, .017, .007, 14); add(g, p, { head: 1 }, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(s, 0, 0))); } const r = new THREE.TorusGeometry(.023, .0035, 7, 20); add(r, V(s * .053, 1.262, 1.172), { head: 1 }, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2));
    for (let i = 0; i < 6; i++) { const z = .55 - i * .062 - (i === 0 ? .01 : 0), y = 1.045 - (z - .56) * .16, p = surf(s * .5, y, z, V(-s, 0, -.15).normalize()); p.x += s * .014; const w = weigh(p.x, p.y, p.z), n = V(s, 0, .2).normalize(); add(new THREE.SphereGeometry(.010, 8, 6), p, w); tassel(p, w, .085, n); } tassel(surf(s * .1, 1.6, .955, V(-s, 0, 0)).add(V(s * .008, -.005, 0)), { head: 1 }, .07, V(s, 0, 0)); }
  { const p = surf(0, 1.0, .9, V(0, 0, 1).negate()); p.z += .016; const w = weigh(p.x, p.y, p.z); add(new THREE.SphereGeometry(.016, 10, 8), p, w); tassel(p, w, .13, V(0, 0, 1)); }
  emit('brass', { pos, idx: new Uint32Array(idx) }, { nor: (p, i) => nn[i], w: (p, i) => ww[i] }); emit('wool', { pos: T.pos, idx: new Uint32Array(T.idx) }, { nor: (p, i) => T.nn[i], w: (p, i) => T.ww[i] }); }
root.setExtras({ joints: JOINTS }); await new NodeIO().write(path.join(OUT, 'horse.glb'), doc);
