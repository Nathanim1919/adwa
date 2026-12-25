import * as THREE from 'three';
import { Assets } from '../core/Assets.js';

const wood = () => new THREE.MeshStandardMaterial({ ...Assets.pair('planks', 1, 2), color: 0xb98a5c, roughness: 0.7 }),
  iron = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: 0.95, roughness: 0.3 }),
  brass = new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.95, roughness: 0.32 });
const gunmetal = new THREE.MeshStandardMaterial({ color: 0x34363a, metalness: 0.85, roughness: 0.5 });
const hide = () => new THREE.MeshStandardMaterial({ ...Assets.pair('leather', 2), color: 0x8a6a58, roughness: 0.75 });
const mesh = (g, m) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
};
/** Everything is modelled along +Y with the grip at the origin. `tip`/`base` bound the striking part. */
export function dula(len = 1.25) {
  // herder's staff
  const g = new THREE.Group(),
    c = new THREE.CatmullRomCurve3(
      [
        [0, -0.38, 0],
        [0.006, 0, 0.004],
        [-0.008, len * 0.45, 0],
        [0.004, len, 0.006],
      ].map((p) => new THREE.Vector3(...p)),
    );
  g.add(mesh(new THREE.TubeGeometry(c, 14, 0.0145, 8), wood()));
  const k = mesh(new THREE.SphereGeometry(0.026, 10, 8), wood());
  k.position.y = len;
  g.add(k);
  const w = mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.15, 10), hide());
  g.add(w);
  g.userData = { base: len * 0.35, tip: len };
  return g;
}
export function shotel() {
  // curved Ethiopian sword
  const g = new THREE.Group(),
    s = new THREE.Shape();
  s.moveTo(-0.016, 0);
  s.bezierCurveTo(-0.03, 0.34, 0.13, 0.56, 0.33, 0.7);
  s.bezierCurveTo(0.16, 0.5, 0.03, 0.32, 0.02, 0);
  const b = new THREE.ExtrudeGeometry(s, {
    depth: 0.004,
    bevelEnabled: true,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 1,
    curveSegments: 16,
  });
  b.translate(0, 0.08, -0.002);
  g.add(mesh(b, iron));
  g.add(mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.15, 10), hide()));
  const p = mesh(new THREE.CylinderGeometry(0.027, 0.022, 0.014, 12), brass);
  p.position.y = 0.08;
  const q = p.clone();
  q.position.y = -0.08;
  g.add(p, q);
  g.userData = { base: 0.3, tip: 0.78 };
  return g;
}
export function spear() {
  const g = new THREE.Group(),
    s = mesh(new THREE.CylinderGeometry(0.012, 0.014, 2.1, 8), wood());
  s.position.y = 0.25;
  const h = new THREE.ConeGeometry(0.036, 0.34, 4);
  h.scale(1, 1, 0.28);
  const t = mesh(h, iron);
  t.position.y = 1.47;
  const c = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 8), brass);
  c.position.y = 1.27;
  g.add(s, t, c);
  g.userData = { base: 0.7, tip: 1.6 };
  return g;
}
export function gasha(r = 0.31) {
  // round hide shield with brass fittings
  const g = new THREE.Group(),
    pr = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pr.push(
      new THREE.Vector2(t * r, 0.13 * (1 - Math.pow(t, 1.7)) + (t > 0.9 ? (t - 0.9) * 0.28 : 0) + (t < 0.2 ? (1 - t / 0.2) * 0.045 : 0)),
    );
  }
  const m = hide();
  m.side = THREE.DoubleSide;
  m.color.set(0x4a2f24);
  const b = new THREE.LatheGeometry(pr, 40);
  g.add(mesh(b, m));
  const dome = new THREE.SphereGeometry(0.06, 16, 8, 0, 7, 0, 1.3),
    d = mesh(dome, brass);
  d.position.y = 0.135;
  g.add(d);
  for (const [n, q] of [
    [8, 0.55],
    [16, 0.8],
  ])
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283,
        s = mesh(new THREE.SphereGeometry(0.013, 8, 6), brass);
      s.position.set(Math.cos(a) * r * q, 0.13 * (1 - Math.pow(q, 1.7)) + 0.004, Math.sin(a) * r * q);
      g.add(s);
    }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4,
      s = mesh(new THREE.BoxGeometry(r * 0.5, 0.006, 0.03), brass);
    s.position.set(Math.cos(a) * r * 0.52, 0.098, Math.sin(a) * r * 0.52);
    s.rotation.set(0, -a, -0.3);
    g.add(s);
  }
  g.rotation.x = Math.PI / 2;
  const o = new THREE.Group();
  o.add(g);
  return o;
}
/** A dried gourd for water, carried by a loop at its neck. */
export function waterGourd() {
  const outline = [
    [0, -0.27],
    [0.07, -0.25],
    [0.105, -0.18],
    [0.09, -0.1],
    [0.04, -0.045],
    [0.032, -0.01],
    [0.045, 0.02],
    [0.026, 0.055],
    [0.02, 0.075],
  ].map(([radius, y]) => new THREE.Vector2(radius, y));
  const gourd = new THREE.Group();
  gourd.add(mesh(new THREE.LatheGeometry(outline, 24), new THREE.MeshStandardMaterial({ color: 0x9a6a34, roughness: 0.55 })));
  return gourd;
}
export function sabre() {
  // colonial sword-bayonet
  const g = new THREE.Group(),
    s = new THREE.Shape();
  s.moveTo(-0.014, 0);
  s.lineTo(-0.012, 0.52);
  s.lineTo(0.004, 0.62);
  s.lineTo(0.014, 0.5);
  s.lineTo(0.014, 0);
  const b = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1 });
  b.translate(0, 0.08, -0.002);
  g.add(mesh(b, iron));
  g.add(mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.14, 10), hide()));
  const q = mesh(new THREE.BoxGeometry(0.1, 0.012, 0.02), brass);
  q.position.y = 0.078;
  g.add(q);
  g.userData = { base: 0.2, tip: 0.7 };
  return g;
}
export function rifle() {
  // slung across the back, never fired
  const g = new THREE.Group(),
    r = new THREE.Group(),
    st = mesh(new THREE.BoxGeometry(0.035, 0.42, 0.07), wood()),
    fo = mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.62, 8), wood()),
    ba = mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.86, 8), gunmetal);
  st.position.y = -0.42;
  fo.position.y = 0.06;
  ba.position.set(0, 0.22, 0.014);
  r.add(st, fo, ba);
  r.position.set(0, 0.02, -0.25);
  r.rotation.z = 0.55;
  g.add(r);
  return g;
}
/** Red felt tarbush with a dark tassel, as worn by the askari battalions. */
export function headwear(ch) {
  const g = new THREE.Group(),
    felt = new THREE.MeshStandardMaterial({ color: 0x9e1f1a, roughness: 0.95 }),
    h = ch.height,
    c = mesh(new THREE.CylinderGeometry(0.056 * h, 0.062 * h, 0.062 * h, 24), felt);
  c.position.set(0, 0.098 * h, 0.008 * h);
  c.rotation.x = -0.12;
  const t = mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.13, 6), new THREE.MeshStandardMaterial({ color: 0x1c2748, roughness: 1 }));
  t.position.set(0.05 * h, 0.11 * h, -0.045 * h);
  g.add(c, t);
  return ch.attach('Head', g);
}
/** Puts a weapon in the fist: +Y runs out of the thumb side, the way the sword clips expect. */
export function hold(ch, obj, side = 'r') {
  const b = ch.bones,
    i = b['index_01_' + side].position,
    p = b['pinky_01_' + side].position,
    m = b['middle_01_' + side].position,
    up = i.clone().sub(p).normalize(),
    fwd = m.clone().normalize(),
    out = up
      .clone()
      .cross(fwd)
      .multiplyScalar(side === 'r' ? 1 : -1)
      .normalize(); // out of the palm
  up.addScaledVector(fwd, 0.22).normalize();
  const f = fwd.clone().addScaledVector(up, -fwd.dot(up)).normalize(),
    x = up.clone().cross(f),
    g = new THREE.Group();
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, f));
  g.position
    .copy(m)
    .multiplyScalar(0.98)
    .addScaledVector(out, 0.028 * (ch.meta.k || 1));
  g.add(obj);
  b['hand_' + side].add(g);
  g.userData = obj.userData;
  return g;
}
/** Mateb: the neck cord worn by Ethiopian Orthodox Christians, here with a small wooden cross. */
export function mateb(ch) {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.9 });
  const a = mesh(new THREE.BoxGeometry(0.011, 0.044, 0.006), brass),
    b = mesh(new THREE.BoxGeometry(0.032, 0.011, 0.006), brass);
  b.position.y = 0.006;
  g.add(a, b);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(s * 0.035, 0.075, -0.012),
      new THREE.Vector3(s * 0.062, 0.135, -0.05),
    ]);
    g.add(mesh(new THREE.TubeGeometry(c, 8, 0.0022, 5), m));
  }
  const w = ch.attach('spine_03', g);
  w.position.fromArray(ch.meta.chest);
  return w;
}

/** The free end of the netela: a small Verlet cloth that streams behind the shoulder. */
export class ClothTail {
  constructor(scene, ch, material, { w = 6, h = 11, len = 0.62 } = {}) {
    Object.assign(this, { ch, w, h });
    this.k = ch.meta.k * (ch.model.scale.x || 1);
    this.seg = (len * this.k) / (h - 1);
    const n = w * h;
    this.p = Array.from({ length: n }, () => new THREE.Vector3());
    this.o = this.p.map((v) => v.clone());
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = [],
      e = [],
      idx = [];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        uv.push((i / (w - 1)) * 0.24, (j / (h - 1)) * len);
        e.push(Math.min((h - 1 - j) * this.seg, j === 0 ? 1 : 1), 0);
      }
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const k = j * w + i;
        idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
      }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('uv1', new THREE.Float32BufferAttribute(e, 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.cold = true;
    this.t = 0;
    this.acc = 0;
  }
  update(dt) {
    const b = this.ch.bones.spine_03;
    b.updateWorldMatrix(true, false);
    const A = new THREE.Vector3().fromArray(this.ch.meta.backL).applyMatrix4(b.matrixWorld),
      B = new THREE.Vector3().fromArray(this.ch.meta.backR).applyMatrix4(b.matrixWorld),
      { w, h, p, o, seg } = this,
      yaw = this.ch.root.rotation.y,
      back = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)),
      wid = A.distanceTo(B) / (w - 1),
      hips = this.ch.bones.pelvis.getWorldPosition(new THREE.Vector3());
    if (this.cold || p[0].distanceTo(A) > 1.5) {
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          p[j * w + i]
            .lerpVectors(A, B, i / (w - 1))
            .add(new THREE.Vector3(0, -j * seg, 0))
            .addScaledVector(back, 0.03 + j * 0.006);
          o[j * w + i].copy(p[j * w + i]);
        }
      this.cold = false;
    }
    this.acc = Math.min(this.acc + dt, 0.05);
    const D = 1 / 60,
      v = new THREE.Vector3(),
      gust = 0.5 + 0.5 * Math.sin(this.t * 1.3);
    while (this.acc >= D) {
      this.acc -= D;
      this.t += D;
      for (let j = 1; j < h; j++)
        for (let i = 0; i < w; i++) {
          const q = p[j * w + i],
            r = o[j * w + i];
          v.copy(q).sub(r).multiplyScalar(0.962);
          r.copy(q);
          q.add(v);
          q.y -= 7.5 * D * D;
          q.x += (0.9 * gust + 0.5 * Math.sin(this.t * 5 + j * 0.7 + i * 0.4)) * D * D;
          q.z += 0.4 * Math.sin(this.t * 3.7 + j) * D * D;
        }
      for (let i = 0; i < w; i++) p[i].lerpVectors(A, B, i / (w - 1));
      for (let it = 0; it < 5; it++) {
        const con = (a, b, l, pin) => {
          v.copy(p[b]).sub(p[a]);
          const d = v.length() || 1e-5,
            c = (d - l) / d;
          if (pin) p[b].addScaledVector(v, -c);
          else {
            p[a].addScaledVector(v, c * 0.5);
            p[b].addScaledVector(v, -c * 0.5);
          }
        };
        for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) con((j - 1) * w + i, j * w + i, seg, j === 1);
        for (let j = 1; j < h; j++) for (let i = 1; i < w; i++) con(j * w + i - 1, j * w + i, wid);
      }
      for (let j = 1; j < h; j++)
        for (let i = 0; i < w; i++) {
          const q = p[j * w + i],
            cap = A.y - j * seg * 0.3;
          if (q.y > cap) q.y += (cap - q.y) * 0.5;
          const y = q.y;
          if (y > hips.y - 0.35 * this.k) {
            const t = Math.min(1, Math.max(0, (y - hips.y) / Math.max(0.1, A.y - hips.y))),
              cx = hips.x + ((A.x + B.x) / 2 - back.x * 0.1 - hips.x) * t,
              cz = hips.z + ((A.z + B.z) / 2 - back.z * 0.1 - hips.z) * t,
              dx = q.x - cx,
              dz = q.z - cz,
              d = Math.hypot(dx, dz) || 1e-4,
              R = 0.172 * this.k;
            if (d < R) {
              q.x = cx + (dx / d) * R;
              q.z = cz + (dz / d) * R;
            }
            const side = (q.x - cx) * back.x + (q.z - cz) * back.z;
            if (side < 0.06) {
              q.x += back.x * (0.06 - side) * 0.5;
              q.z += back.z * (0.06 - side) * 0.5;
            }
          }
        }
    }
    const a = this.g.attributes.position;
    p.forEach((q, i) => a.setXYZ(i, q.x, q.y, q.z));
    a.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}
/** Ribbon that follows the striking end of a weapon. */
export class Trail {
  constructor(scene, n = 16) {
    this.n = n;
    this.h = [];
    this.on = 0;
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 2), 1));
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { c: { value: new THREE.Color(1, 0.9, 0.7) } },
      vertexShader:
        'attribute float a; varying float v; varying float e; void main(){ v=a; e=mod(float(gl_VertexID),2.); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 c; varying float v,e; void main(){ gl_FragColor=vec4(c, v*v*e*e*.42); }',
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }
  update(dt, weapon) {
    this.on = Math.max(0, this.on - dt);
    if (this.on > 0) {
      weapon.updateWorldMatrix(true, false);
      const u = weapon.userData;
      this.h.unshift([
        new THREE.Vector3(0, u.base, 0).applyMatrix4(weapon.matrixWorld),
        new THREE.Vector3(0, u.tip, 0).applyMatrix4(weapon.matrixWorld),
        1,
      ]);
      if (this.h.length > this.n) this.h.pop();
    }
    for (const s of this.h) s[2] -= dt * 5.5;
    while (this.h.length && this.h.at(-1)[2] <= 0) this.h.pop();
    this.mesh.visible = this.h.length > 1;
    if (!this.mesh.visible) return;
    const p = this.g.attributes.position,
      a = this.g.attributes.a;
    for (let i = 0; i < this.n; i++) {
      const s = this.h[Math.min(i, this.h.length - 1)];
      p.setXYZ(i * 2, ...s[0]);
      p.setXYZ(i * 2 + 1, ...s[1]);
      a.setX(i * 2, s[2]);
      a.setX(i * 2 + 1, s[2]);
    }
    p.needsUpdate = a.needsUpdate = true;
  }
}
/** Single-shot military rifle with a sword bayonet, modelled along +Y from the trigger. Sights face +Z. */
export function musket(bayonet = true) {
  const g = new THREE.Group(),
    w = wood(),
    put = (geo, m, x, y, z, rx = 0) => {
      const o = mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      g.add(o);
      return o;
    };
  const butt = new THREE.CylinderGeometry(0.021, 0.046, 0.3, 10);
  butt.scale(0.55, 1, 1.25);
  put(butt, w, 0, -0.225, -0.03, -0.13);
  const plate = new THREE.CylinderGeometry(0.047, 0.047, 0.01, 10);
  plate.scale(0.55, 1, 1.25);
  put(plate, gunmetal, 0, -0.375, -0.052, -0.13);
  const wrist = new THREE.CylinderGeometry(0.02, 0.021, 0.14, 10);
  wrist.scale(0.8, 1, 1.1);
  put(wrist, w, 0, -0.03, -0.01, -0.05);
  const fore = new THREE.CylinderGeometry(0.013, 0.021, 0.6, 10);
  fore.scale(0.9, 1, 1.1);
  put(fore, w, 0, 0.33, 0);
  put(new THREE.CylinderGeometry(0.0085, 0.0115, 0.84, 10), gunmetal, 0, 0.47, 0.017);
  put(new THREE.CylinderGeometry(0.0145, 0.0145, 0.17, 10), gunmetal, 0, 0.075, 0.016);
  const bolt = put(new THREE.CylinderGeometry(0.0045, 0.0045, 0.055, 6), gunmetal, -0.03, 0.02, 0.018);
  bolt.rotation.z = 1.35;
  put(new THREE.SphereGeometry(0.0085, 8, 6), gunmetal, -0.058, 0.014, 0.018);
  for (const y of [0.26, 0.44, 0.6]) put(new THREE.CylinderGeometry(0.0185, 0.0185, 0.014, 10), gunmetal, 0, y, 0.008);
  put(new THREE.BoxGeometry(0.004, 0.008, 0.012), gunmetal, 0, 0.86, 0.03);
  put(new THREE.TorusGeometry(0.022, 0.0028, 6, 14, 3.2), gunmetal, 0, 0.012, -0.026, 0).rotation.set(0, Math.PI / 2, Math.PI);
  if (bayonet) {
    const b = new THREE.CylinderGeometry(0.0015, 0.0105, 0.46, 4);
    b.scale(0.45, 1, 1);
    put(b, iron, 0.004, 1.1, -0.004);
    put(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 8), brass, 0, 0.845, -0.002);
  }
  g.userData = { muzzle: bayonet ? 0.9 : 0.89, base: 0.7, tip: bayonet ? 1.32 : 0.9 };
  return g;
}
/** Cork sun helmet covered in cloth, with a brass badge; officers wear a paler one with a puggaree. */
export function helmet(ch, officer = false) {
  const g = new THREE.Group(),
    h = ch.height,
    cloth = new THREE.MeshStandardMaterial({ ...Assets.pair('linen', 3), color: officer ? 0xb9ad90 : 0xa8946a, roughness: 0.96 }),
    dark = new THREE.MeshStandardMaterial({ color: 0x5a4127, roughness: 0.9, side: THREE.DoubleSide });
  const prof = [
      [0, 0.092],
      [0.022, 0.09],
      [0.042, 0.078],
      [0.055, 0.056],
      [0.061, 0.03],
      [0.0625, 0.008],
      [0.066, 0.002],
    ]
      .map(([r, y]) => new THREE.Vector2(r * h, y * h))
      .reverse(),
    dome = new THREE.LatheGeometry(prof, 36);
  dome.scale(1, 1, 1.18);
  g.add(mesh(dome, cloth));
  /* the brim dips front and back */ const pos = [],
    idx = [],
    uv = [],
    A = 48;
  for (const top of [1, 0])
    for (let j = 0; j <= 3; j++)
      for (let i = 0; i <= A; i++) {
        const a = (i / A) * Math.PI * 2,
          t = j / 3,
          c = Math.cos(a),
          r = 0.061 + t * (0.021 + 0.011 * Math.abs(c) + 0.01 * Math.max(0, -c));
        pos.push(Math.sin(a) * r * h, (0.004 - t * t * (0.01 + 0.02 * c * c) - (top ? 0 : 0.003)) * h, c * r * h * 1.16);
        uv.push((i / A) * 3, t);
      }
  for (let s = 0; s < 2; s++)
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < A; i++) {
        const k = s * 4 * (A + 1) + j * (A + 1) + i,
          q = [k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2];
        idx.push(...(s ? q.reverse() : q));
      }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bg.setIndex(idx);
  bg.computeVertexNormals();
  const bm = cloth.clone();
  bm.side = THREE.DoubleSide;
  g.add(mesh(bg, bm));
  const band = new THREE.CylinderGeometry(0.0615 * h, 0.0655 * h, 0.013 * h, 36, 1, true);
  band.scale(1, 1, 1.18);
  const b = mesh(band, officer ? new THREE.MeshStandardMaterial({ color: 0x33548a, roughness: 0.9 }) : dark);
  b.position.y = 0.012 * h;
  g.add(b);
  const badge = mesh(new THREE.CylinderGeometry(0.0085 * h, 0.0085 * h, 0.003 * h, 14), brass);
  badge.rotation.x = Math.PI / 2 - 0.2;
  badge.position.set(0, 0.034 * h, 0.0725 * h);
  g.add(badge);
  const knob = mesh(new THREE.SphereGeometry(0.006 * h, 10, 8), cloth);
  knob.position.y = 0.094 * h;
  g.add(knob);
  g.position.set(0, 0.072 * h, 0.01 * h);
  g.rotation.x = -0.13;
  g.scale.setScalar(0.9);
  const o = new THREE.Group();
  o.add(g);
  return ch.attach('Head', o);
}
