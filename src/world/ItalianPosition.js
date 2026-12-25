import * as THREE from 'three';
import { Assets } from '../core/Assets.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** A small brass-and-steel mountain gun on spoked wheels. Muzzle along +Z. */
function cannon() {
  const g = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ ...Assets.pair('planks', 1), color: 0x7f8a62, roughness: 0.8 }),
    steel = new THREE.MeshStandardMaterial({ color: 0x4a4c4e, metalness: 0.8, roughness: 0.45 }),
    brass = new THREE.MeshStandardMaterial({ color: 0xa9803a, metalness: 0.85, roughness: 0.4 }),
    add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, to = g) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, rz);
      o.castShadow = o.receiveShadow = true;
      to.add(o);
      return o;
    };
  for (const s of [-1, 1]) {
    add(new THREE.TorusGeometry(0.44, 0.032, 8, 28), wood, s * 0.46, 0.47, 0, 0, Math.PI / 2);
    add(new THREE.TorusGeometry(0.47, 0.012, 6, 28), steel, s * 0.46, 0.47, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.016, 0.02, 0.86, 6), wood, s * 0.46, 0.47, 0, (i / 6) * Math.PI);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12), steel, s * 0.46, 0.47, 0, 0, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.05, 0.16, 1.75), wood, s * 0.15, 0.3, -0.75, -0.24);
  }
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), steel, 0, 0.47, 0, 0, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(0.36, 0.06, 0.16), steel, 0, 0.09, -1.55);
  const b = new THREE.Group();
  b.position.set(0, 0.64, 0);
  b.rotation.x = -0.1;
  g.add(b);
  g.userData.barrel = b;
  const pr = [
    [0.0, -0.42],
    [0.095, -0.4],
    [0.1, -0.1],
    [0.082, 0.1],
    [0.062, 0.85],
    [0.074, 0.9],
    [0.072, 0.94],
    [0.036, 0.94],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.LatheGeometry(pr, 20), brass, 0, 0, 0, Math.PI / 2, 0, 0, b);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), steel, 0, 0, 0, 0, 0, Math.PI / 2, b);
  return g;
}
export function tent(R = 2.1, H = 2.9) {
  const p = [
      [R, 0],
      [R * 0.985, 0.55],
      [R * 0.62, 1.45],
      [R * 0.3, 2.25],
      [0.05, H],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    g = new THREE.LatheGeometry(p, 40),
    q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const a = Math.atan2(q.getX(i), q.getZ(i)),
      k = 1 + 0.022 * Math.cos(a * 14) * (1 - q.getY(i) / H);
    q.setX(i, q.getX(i) * k);
    q.setZ(i, q.getZ(i) * k);
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({ ...Assets.pair('linen', 6), color: 0xd9ccaa, roughness: 0.95, side: THREE.DoubleSide }),
  );
  o.castShadow = o.receiveShadow = true;
  return o;
}
/** Ammunition boxes at Adwa on which the wounded sit: [x, z]. */
export const BOX_SEATS = [
  [2.6, -59.4],
  [-9, -58],
  [-5, -68],
  [9, -66],
];

/** What stands where. guns: [x, z, yaw]; tents: [x, z, size]; crates: [x, z, yaw, height above the ground]. */
const POSITIONS = {
  alagi: {
    guns: [
      [-24, -52.5, 0.12],
      [-12, -52.6, 0.04],
      [13, -52.6, -0.04],
      [28, -52.4, -0.14],
    ],
    tents: [
      [-30, -66, 1],
      [-22, -70, 1.05],
      [21, -66, 1],
      [31, -69, 0.96],
      [-14, -100, 1.08],
    ],
    crates: [
      [-18.5, -54, 0.3, 0.4],
      [-18.2, -55, 0.1, 0.4],
      [-18.4, -54.4, 0.5, 1.0],
      [7, -55, -0.2, 0.4],
      [19, -54, 0.9, 0.4],
      [20, -54.8, 0.2, 0.4],
      [-10, 16.5, 0.4, 0.4],
      [12, 15.5, 1, 0.4],
      [12.7, 16.4, 0.2, 0.4],
    ],
    flag: { x: 3.4, z: -112 },
  },
  /** They marched all night: guns and boxes, but no tents. */
  adwa: {
    guns: [
      [-20, -53, 0.12],
      [-10, -53.4, 0.04],
      [13, -53.4, -0.04],
      [24, -52.6, -0.14],
    ],
    tents: [],
    crates: [
      [-15.5, -55, 0.3, 0.4],
      [-15.2, -56, 0.1, 0.4],
      [-15.4, -55.4, 0.5, 1.0],
      [18, -55, 0.9, 0.4],
      [19, -55.8, 0.2, 0.4],
      ...BOX_SEATS.map(([x, z], i) => [x, z, i * 0.9, 0.3]),
    ],
    flag: { x: 3.4, z: -70 },
  },
};

/** Guns behind a wall, bell tents, stores and the tricolour of 1895. `world` is a key of POSITIONS. */
export function buildItalianPosition(scene, terrain, col, world) {
  const position = POSITIONS[world];
  const put = (o, x, z, a = 0, dy = 0) => {
      o.position.set(x, terrain.height(x, z) + dy, z);
      o.rotation.y = a;
      scene.add(o);
      return o;
    },
    guns = [];
  for (const [x, z, a] of position.guns) {
    const g = put(cannon(), x, z, a);
    col.circle(x, z, 0.62, terrain.height(x, z) + 1);
    guns.push(g);
  }
  for (const [x, z, s] of position.tents) {
    const t = put(tent(), x, z, x);
    t.scale.setScalar(s);
    col.circle(x, z, 2.1 * s);
  }
  const crate = new THREE.MeshStandardMaterial({ ...Assets.pair('planks', 1), color: 0xb79a6c, roughness: 0.9 });
  for (const [x, z, a, h] of position.crates) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), crate);
    o.castShadow = o.receiveShadow = true;
    put(o, x, z, a, h - 0.13);
    col.circle(x, z, 0.45, terrain.height(x, z) + 1);
  }
  /* tricolour with the shield of Savoy */ const c = document.createElement('canvas');
  c.width = 192;
  c.height = 128;
  const k = c.getContext('2d');
  ['#2f6e44', '#ece6d6', '#a8292a'].forEach((f, i) => {
    k.fillStyle = f;
    k.fillRect(i * 64, 0, 64, 128);
  });
  k.fillStyle = '#a8292a';
  k.beginPath();
  k.moveTo(78, 42);
  k.lineTo(114, 42);
  k.lineTo(114, 70);
  k.quadraticCurveTo(112, 86, 96, 92);
  k.quadraticCurveTo(80, 86, 78, 70);
  k.fill();
  k.fillStyle = '#ece6d6';
  k.fillRect(92, 42, 8, 48);
  k.fillRect(78, 58, 36, 8);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 5.4, 10), crate);
  pole.castShadow = true;
  const F = position.flag;
  put(pole, F.x, F.z, 0, 2.6);
  const g = new THREE.PlaneGeometry(1.9, 1.25, 22, 8);
  g.translate(0.98, 0, 0);
  const cloth = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.9 }));
  cloth.castShadow = true;
  put(cloth, F.x, F.z, 0.5, 4.5);
  const base = g.attributes.position.array.slice();
  return {
    guns,
    flag: cloth,
    F,
    t: 0,
    update(dt) {
      this.t += dt;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3],
          y = base[i * 3 + 1];
        p.setXYZ(i, x * 0.97, y - x * x * 0.05, Math.sin(x * 3.6 - this.t * 7 + y) * 0.13 * x);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      for (const n of guns) n.userData.barrel.position.z += (0 - n.userData.barrel.position.z) * Math.min(1, dt * 5);
    },
    /** Fire gun `i`; the shell lands at (x, z). */ fire(game, i, x, z, o = {}) {
      const n = guns[i],
        b = n.userData.barrel;
      if (n.userData.taken) return;
      n.rotation.y = Math.atan2(x - n.position.x, z - n.position.z);
      n.updateMatrixWorld(true);
      const m = V(0, 0.05, 1).applyMatrix4(b.matrixWorld),
        d = V(0, 0, 1).transformDirection(b.matrixWorld);
      game.war.muzzle(m, d, m.distanceTo(game.camera.position), 2.4);
      b.position.z = -0.35;
      return game.war.shell(x, z, { fuse: 2.3, r: 4, dmg: 40, ...o });
    },
  };
}
