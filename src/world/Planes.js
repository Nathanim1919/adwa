import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** A three-engined, high-winged Italian bomber of the middle 1930s, after the Caproni Ca.133. Nose along +Z. */
export function bomber() {
  const g = new THREE.Group(),
    skin = new THREE.MeshStandardMaterial({ color: 0xa39a7c, roughness: 0.55, metalness: 0.25 }),
    dark = new THREE.MeshStandardMaterial({ color: 0x3b3a34, roughness: 0.6, metalness: 0.4 }),
    glass = new THREE.MeshStandardMaterial({ color: 0x24343c, roughness: 0.15, metalness: 0.6 }),
    add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      o.castShadow = true;
      g.add(o);
      return o;
    };
  /* slab-sided fuselage, tapering to the tail */ const S = [
      [-7.6, 0.22, 0.55, 0.75],
      [-5, 0.55, 0.85, 0.45],
      [-1.5, 0.85, 1.18, 0.05],
      [2.6, 0.88, 1.22, 0],
      [4.6, 0.82, 1.12, 0],
      [5.5, 0.62, 0.8, 0],
    ],
    P = [],
    I = [],
    K = 12;
  for (const [z, w, h, y] of S)
    for (let i = 0; i < K; i++) {
      const a = (i / K) * Math.PI * 2 + Math.PI / K,
        c = Math.cos(a),
        s = Math.sin(a),
        q = 1 / Math.pow(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.2);
      P.push(c * q * w, s * q * h + y, z);
    }
  for (let j = 0; j < S.length - 1; j++)
    for (let i = 0; i < K; i++) {
      const a = j * K + i,
        b = j * K + ((i + 1) % K);
      I.push(a, b, b + K, a, b + K, a + K);
    }
  for (const [o, f] of [
    [0, 1],
    [(S.length - 1) * K, 0],
  ])
    for (let i = 1; i < K - 1; i++) I.push(...(f ? [o, o + i + 1, o + i] : [o, o + i, o + i + 1]));
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  f.setIndex(I);
  f.computeVertexNormals();
  add(f, skin);
  const wing = (span, chord, th, tip) => {
    const s = new THREE.Shape();
    s.moveTo(-span / 2 + tip, -chord * 0.42);
    s.quadraticCurveTo(-span / 2 - 0.1, 0, -span / 2 + tip, chord * 0.55);
    s.lineTo(span / 2 - tip, chord * 0.55);
    s.quadraticCurveTo(span / 2 + 0.1, 0, span / 2 - tip, -chord * 0.42);
    const e = new THREE.ExtrudeGeometry(s, {
      depth: th,
      bevelEnabled: true,
      bevelSize: 0.1,
      bevelThickness: 0.08,
      bevelSegments: 2,
      curveSegments: 8,
    });
    e.rotateX(Math.PI / 2);
    return e;
  };
  add(wing(21.2, 3.0, 0.22, 1.2), skin, 0, 1.42, 1.5);
  add(wing(7.2, 1.7, 0.08, 0.7), skin, 0, 1.0, -6.7);
  const fin = new THREE.Shape();
  fin.moveTo(-1.1, 0);
  fin.quadraticCurveTo(-1.2, 2.1, -0.2, 2.2);
  fin.quadraticCurveTo(0.5, 2.0, 1.1, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false });
  fg.rotateY(-Math.PI / 2);
  add(fg, skin, 0.05, 1.0, -6.9);
  this_engine(0, 0, 5.55);
  this_engine(-3.7, 0.55, 2.9);
  this_engine(3.7, 0.55, 2.9);
  function this_engine(x, y, z) {
    add(new THREE.CylinderGeometry(0.62, 0.55, 0.8, 18), dark, x, y, z + 0.3, Math.PI / 2);
    add(new THREE.SphereGeometry(0.5, 14, 10), skin, x, y, z - 0.4).scale.set(1, 1, 2.4);
    add(new THREE.ConeGeometry(0.14, 0.3, 10), dark, x, y, z + 0.86, Math.PI / 2);
    const d = add(
      new THREE.CircleGeometry(1.35, 28),
      new THREE.MeshBasicMaterial({ color: 0x1c1a16, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
      x,
      y,
      z + 0.82,
    );
    d.castShadow = false;
    for (let i = 0; i < 2; i++) {
      const b = add(new THREE.BoxGeometry(2.6, 0.14, 0.04), dark, x, y, z + 0.84);
      b.name = 'prop';
      b.userData.o = i * 1.57;
    }
  }
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), dark, s * 2.1, 0.35, 1.9, 0, 0, s * -1.05);
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), dark, s * 2.0, -0.7, 2.3, 0, 0, s * 0.75);
    add(new THREE.CylinderGeometry(0.55, 0.55, 0.28, 18), dark, s * 2.55, -1.55, 2.4, 0, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.04, 0.42, 3.6), glass, s * 0.87, 0.45, 1.2);
  }
  add(new THREE.BoxGeometry(1.3, 0.5, 0.9), glass, 0, 0.92, 4.35, -0.35);
  /* wing roundels: three fasces were reduced here to plain dark bars on white */ const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#e8e3d2';
  c.beginPath();
  c.arc(32, 32, 31, 0, 7);
  c.fill();
  c.fillStyle = '#1d1b18';
  for (const x of [14, 28, 42]) c.fillRect(x, 12, 8, 40);
  const rm = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, roughness: 0.7 });
  for (const s of [-1, 1]) {
    const r = add(new THREE.CircleGeometry(1.0, 24), rm, s * 8, 1.05, 1.5, Math.PI / 2);
    r.castShadow = false;
  }
  /* fin flash: green, white, red */ [0x2c6b3f, 0xe9e4d4, 0xa3241f].forEach((col, i) => {
    for (const s of [-1, 1]) {
      const m = add(
        new THREE.PlaneGeometry(0.34, 1.0),
        new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.7 }),
        s * 0.075,
        1.75,
        -7.25 + i * 0.34,
        0,
        Math.PI / 2,
      );
      m.castShadow = false;
    }
  });
  return g;
}
export function bombMesh() {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: 0x33352f, roughness: 0.5, metalness: 0.5 }),
    b = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, -0.75],
          [0.13, -0.62],
          [0.19, -0.3],
          [0.19, 0.15],
          [0.1, 0.55],
          [0.05, 0.75],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        14,
      ),
      m,
    );
  g.add(b);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.015), m);
    f.position.set(Math.cos(i * 1.57) * 0.12, 0.68, Math.sin(i * 1.57) * 0.12);
    f.rotation.y = -i * 1.57;
    g.add(f);
  }
  g.userData.tilt = -1.4;
  return g;
}

/** A flight of bombers on straight runs over the map, dropping real bombs that fall where they were aimed. */
export class Squadron {
  constructor(game, n = 3) {
    this.g = game;
    this.on = false;
    this.t = 0;
    this.planes = Array.from({ length: n }, (_, i) => {
      const o = bomber();
      o.visible = false;
      game.scene.add(o);
      o.userData.slot = [
        [0, 0, 0],
        [-19, 3, -17],
        [20, 2, -22],
      ][i];
      o.userData.props = [];
      o.traverse((m) => m.name === 'prop' && o.userData.props.push(m));
      return o;
    });
    this.g.audio.drone();
  }
  /** Fly from a to b at `h` metres above sea level of the map, dropping on `targets` [x, z, options] as they pass over. */
  run(a, b, { h = 62, speed = 42, targets = [], from = 0 } = {}) {
    const old = this.done;
    this.done = null;
    old?.();
    this.a = V(a[0], h, a[1]);
    this.d = V(b[0] - a[0], 0, b[1] - a[1]);
    this.len = this.d.length();
    this.d.normalize();
    this.speed = speed;
    this.s = from;
    this.on = true;
    this.todo = targets
      .map(([x, z, o]) => ({ x, z, o: o || {}, s: (x - a[0]) * this.d.x + (z - a[1]) * this.d.z }))
      .sort((p, q) => p.s - q.s);
    this.planes.forEach((p) => {
      p.visible = true;
    });
    return new Promise((r) => {
      this.done = r;
    });
  }
  get lead() {
    return this.planes[0].position;
  }
  update(dt) {
    this.t += dt;
    const g = this.g;
    let near = 1e9;
    if (this.on) {
      this.s += this.speed * dt;
      const yaw = Math.atan2(this.d.x, this.d.z),
        R = V(Math.cos(yaw), 0, -Math.sin(yaw));
      this.planes.forEach((p, i) => {
        const [sx, sy, sz] = p.userData.slot;
        p.position
          .copy(this.a)
          .addScaledVector(this.d, this.s + sz)
          .addScaledVector(R, sx);
        p.position.y += sy + Math.sin(this.t * 0.6 + i * 2) * 0.8;
        p.rotation.set(Math.sin(this.t * 0.5 + i) * 0.015, yaw, Math.sin(this.t * 0.43 + i * 1.7) * 0.035, 'YXZ');
        near = Math.min(near, p.position.distanceTo(g.camera.position));
        for (const q of p.userData.props) q.rotation.z = this.t * 38 + q.userData.o;
      });
      const fall = 2.9;
      while (this.todo.length && this.todo[0].s - this.s < this.speed * fall * 0.82) {
        const b = this.todo.shift(),
          p = this.planes.reduce((m, q) =>
            Math.hypot(q.position.x - b.x, q.position.z - b.z) < Math.hypot(m.position.x - b.x, m.position.z - b.z) ? q : m,
          ),
          o = bombMesh();
        o.position.copy(p.position);
        o.position.y -= 1.6;
        g.scene.add(o);
        g.war.shell(b.x, b.z, { fuse: fall, r: 6, dmg: 60, ...b.o, bomb: { o, p: o.position.clone() } }).then(() => b.o.then?.());
      }
      if (this.s > this.len + 30) {
        this.on = false;
        this.planes.forEach((p) => {
          p.visible = false;
        });
        this.done?.();
      }
    }
    g.audio.droneAt(near);
  }
}
