// Reports when each strike peaks and how fast each gait naturally travels, for tuning gameplay to the clips.
import fs from 'node:fs'; import * as THREE from 'three';
const rd = (f) => { const b = fs.readFileSync(f), n = b.readUInt32LE(12), g = JSON.parse(b.slice(20, 20 + n)), o = 28 + n; return { g, acc: (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], s = b.byteOffset + o + (v.byteOffset || 0) + (a.byteOffset || 0); return new Float32Array(b.buffer.slice(s, s + a.count * c * 4)); } }; };
const M = rd('public/assets/models/boy.glb'), A = rd('public/assets/models/anims.glb'), hip = M.g.scenes[0].extras.hip;
const bones = {}, build = (i, p) => { const n = M.g.nodes[i]; if (n.mesh !== undefined) return; const o = new THREE.Object3D(); o.name = n.name; o.position.fromArray(n.translation || [0, 0, 0]); o.quaternion.fromArray(n.rotation || [0, 0, 0, 1]); bones[n.name] = o; p?.add(o); (n.children || []).forEach((c) => build(c, o)); return o; };
const root = M.g.scenes[0].nodes.map((i) => build(i)).find((o) => o?.name === 'pelvis');
const grip = bones.index_01_r.position.clone().sub(bones.pinky_01_r.position).normalize(), tip = new THREE.Object3D(); tip.position.copy(bones.middle_01_r.position).addScaledVector(grip, 1); bones.hand_r.add(tip);
const V = () => new THREE.Vector3();
for (const an of A.g.animations) {
  const tr = an.channels.map((c) => { const s = an.samplers[c.sampler]; return [A.g.nodes[c.target.node].name, c.target.path, A.acc(s.output)]; }), T = A.acc(an.samplers[0].input), N = T.length, P = [], F = [], H = [];
  for (let i = 0; i < N; i++) { for (const [b, p, v] of tr) p === 'rotation' ? bones[b].quaternion.fromArray(v, i * 4) : bones[b].position.fromArray(v, i * 3).multiplyScalar(hip); root.updateMatrixWorld(true); P.push(tip.getWorldPosition(V())); F.push([bones.ball_l.getWorldPosition(V()), bones.ball_r.getWorldPosition(V())]); H.push(root.position.y); }
  const dt = T[1] - T[0];
  if (/atk|heavy|dash|chop|block|Bash|kick/.test(an.name)) { const sp = P.map((p, i) => (i ? p.distanceTo(P[i - 1]) / dt : 0)), mx = Math.max(...sp); const w = []; sp.forEach((s, i) => { if (s > mx * .55) w.push(i); }); console.log(an.name.padEnd(9), T[N - 1].toFixed(2) + 's peak', mx.toFixed(1), 'at', (sp.indexOf(mx) / (N - 1)).toFixed(2), 'fast frames', w.map((i) => (i / (N - 1)).toFixed(2)).join(' ')); }
  if (/walk|jog|sprint/i.test(an.name)) { const v = []; for (let i = 1; i < N; i++) for (const k of [0, 1]) if (F[i][k].y < .035 + Math.min(...F.map((f) => f[k].y))) v.push(-(F[i][k].z - F[i - 1][k].z) / dt); v.sort((a, b) => a - b); console.log(an.name, 'stance speed', v[v.length >> 1]?.toFixed(2), 'dur', T[N - 1].toFixed(2)); }
  if (/block|crouchIdle|kneel|sit|fall|getUp|knock/.test(an.name)) console.log(an.name, T[N - 1].toFixed(2), 'hipY', [0, .25, .5, .75, 1].map((k) => H[Math.round(k * (N - 1))].toFixed(2)).join(' '), 'tip', [0, .25, .5, .75, 1].map((k) => P[Math.round(k * (N - 1))].toArray().map((x) => x.toFixed(1)).join('/')).join('  '));
}
