import * as THREE from 'three';
import { Mason, weatheredStone } from './masonry.js';

const KEEP = { width: 19, depth: 17, height: 11.5 };
const TOWER = { radius: 2.7, height: 14 };
const WATCHTOWER = { size: 6.4, height: 21, x: -4.2, z: -3.6 };
const MERLON = { width: 0.62, height: 0.95, depth: 0.45, gap: 0.55 };
const FLOORS = [0.6, 6.1];
const FIRE_IN_THE_WINDOWS = 0xff6a1c;

/**
 * The castle of Fasilides in Gondar: a square keep of brown basalt with a round, domed tower at each corner, a
 * higher watchtower over the roof, battlements, and arches framed in wine-red tuff.
 * `userData.burn(strength)` lights a fire behind its windows.
 */
export function createCastle() {
  const mason = new Mason();
  const { width, depth, height } = KEEP;
  mason.box('stone', width, height + 1, depth, 0, -1, -depth / 2);
  mason.box('trim', width + 0.3, 0.28, depth + 0.3, 0, height - 0.5, -(depth + 0.3) / 2);
  battlements(mason, width, depth, height);
  for (const x of [-1, 1]) for (const z of [-1, 1]) roundTower(mason, (x * width) / 2, (z * depth) / 2);
  watchtower(mason);

  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const [breadth, reach] = side % 2 ? [depth, width / 2] : [width, depth / 2];
    mason.face(Math.sin(yaw) * reach, Math.cos(yaw) * reach, yaw);
    const openings = [-0.3, 0, 0.3].map((share) => share * breadth);
    for (const x of openings) {
      arch(mason, x, FLOORS[0], x ? 1.3 : 2.2, x ? 2.4 : 3.8);
      arch(mason, x, FLOORS[1], 1.4, 2.7);
    }
    balcony(mason, 0, FLOORS[1] - 0.12);
  }
  outerStair(mason);

  const glow = new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 1, emissive: FIRE_IN_THE_WINDOWS, emissiveIntensity: 0 });
  const castle = mason.build(
    {
      stone: weatheredStone({ texture: 'drystone', color: 0x776552, streaks: 0.42, lichen: 0.16, lichenColor: 0x8d8456, lichenFrom: 5 }),
      trim: weatheredStone({ texture: 'plaster', color: 0x7a4038, streaks: 0.3 }),
      dome: weatheredStone({ texture: 'plaster', color: 0x9a8468, streaks: 0.6 }),
      wood: weatheredStone({ texture: 'planks', color: 0x5c4028, streaks: 0.25 }),
      hollow: glow,
    },
    { metresPerTile: 1.35 },
  );
  castle.userData.burn = (strength) => {
    glow.emissiveIntensity = strength;
  };
  return castle;
}

function battlements(mason, width, depth, top) {
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const [breadth, reach] = side % 2 ? [depth, width / 2] : [width, depth / 2];
    mason.face(Math.sin(yaw) * reach, Math.cos(yaw) * reach, yaw);
    merlons(mason, breadth, top);
  }
}

/** Upright stones on a wall, each with a small pointed cap. The wall's face is z = 0. */
function merlons(mason, breadth, top) {
  mason.box('stone', breadth, 0.75, MERLON.depth, 0, top, -MERLON.depth);
  const count = Math.max(2, Math.round(breadth / (MERLON.width + MERLON.gap)));
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * breadth;
    mason.box('stone', MERLON.width, MERLON.height, MERLON.depth, x, top + 0.75, -MERLON.depth);
    const cap = new THREE.ConeGeometry(MERLON.width * 0.62, 0.34, 4).rotateY(Math.PI / 4).scale(1, 1, MERLON.depth / MERLON.width);
    mason.add('stone', cap.translate(x, top + 0.75 + MERLON.height + 0.17, -MERLON.depth / 2));
  }
}

/** A round tower that narrows upward, under a dome shaped like an egg. */
function roundTower(mason, x, z) {
  const { radius, height } = TOWER;
  mason.face(x, z, 0);
  mason.add('stone', new THREE.CylinderGeometry(radius * 0.88, radius * 1.05, height + 1, 36, 6).translate(0, (height - 1) / 2, 0));
  for (const y of [5.6, height - 0.2])
    mason.add('trim', new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, 0.26, 36).translate(0, y, 0));
  mason.add('stone', new THREE.CylinderGeometry(radius * 0.7, radius * 0.76, 1.7, 28).translate(0, height + 0.7, 0));
  const dome = Array.from({ length: 15 }, (_, i) => {
    const up = i / 14;
    return new THREE.Vector2(radius * 0.8 * Math.cos((up * Math.PI) / 2) ** 0.75 + 0.001, up * 2.3);
  });
  mason.add('dome', new THREE.LatheGeometry(dome, 32).translate(0, height + 1.5, 0));
  mason.add('dome', new THREE.SphereGeometry(0.2, 12, 8).translate(0, height + 3.95, 0));
  for (let i = 0; i < 8; i++) {
    const yaw = (i / 8) * Math.PI * 2;
    mason.face(x + Math.sin(yaw) * radius * 0.72, z + Math.cos(yaw) * radius * 0.72, yaw);
    mason.box('hollow', 0.5, 0.85, 0.1, 0, height + 0.3);
    if (i % 2) continue;
    mason.face(x + Math.sin(yaw) * radius * 0.9, z + Math.cos(yaw) * radius * 0.9, yaw);
    for (const y of [3, 8.6]) mason.box('hollow', 0.42, 1.2, 0.14, 0, y);
  }
}

function watchtower(mason) {
  const { size, height, x, z } = WATCHTOWER;
  mason.face(x, z, 0);
  mason.box('stone', size, height, size, 0, 0, -size / 2);
  mason.box('trim', size + 0.24, 0.26, size + 0.24, 0, height - 0.45, -(size + 0.24) / 2);
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    mason.face(x + (Math.sin(yaw) * size) / 2, z + (Math.cos(yaw) * size) / 2, yaw);
    merlons(mason, size, height);
    for (const at of [-1.4, 1.4]) arch(mason, at, 15.6, 1, 2.4);
  }
}

const archShape = (width, height) => {
  const [half, spring] = [width / 2, height - width / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, spring);
  shape.absarc(0, spring, half, Math.PI, 0, true);
  shape.lineTo(half, 0);
  shape.closePath();
  return shape;
};

/** An opening with a round top, framed in red stone, with a wooden lattice in its arch. */
function arch(mason, x, y, width, height) {
  const at = (geometry) => geometry.translate(x, y, 0);
  const options = { bevelEnabled: false, curveSegments: 12 };
  const frame = archShape(width + 0.62, height + 0.31);
  frame.holes.push(archShape(width, height));
  mason.add('trim', at(new THREE.ExtrudeGeometry(frame, { depth: 0.2, ...options })));
  mason.add('hollow', at(new THREE.ExtrudeGeometry(archShape(width, height), { depth: 0.05, ...options })));
  mason.box('wood', width, 0.1, 0.12, x, y + height - width / 2);
  for (const side of [-0.25, 0, 0.25]) mason.box('wood', 0.07, height * 0.94, 0.1, x + side * width, y);
}

function balcony(mason, x, y) {
  mason.box('wood', 3.4, 0.16, 1.3, x, y);
  mason.box('wood', 3.4, 0.09, 0.09, x, y + 1.05, 1.2);
  for (let i = 0; i < 9; i++) mason.box('wood', 0.07, 1, 0.07, x + (i / 8 - 0.5) * 3.3, y + 0.1, 1.2);
  for (const side of [-1.4, 0, 1.4]) mason.box('wood', 0.16, 0.2, 1.2, x + side, y - 0.2);
}

/** The stair along the front wall to the first floor. */
function outerStair(mason) {
  mason.face(KEEP.width / 2 - 6.6, KEEP.depth / 2, 0);
  const steps = 18;
  for (let i = 0; i < steps; i++) mason.box('stone', 0.34, ((i + 1) / steps) * 5.6 + 0.6, 1.7, 3.6 - i * 0.34, -0.6, 0.35);
}

/** The wall around the royal compound: `course` is a list of [x, z] corners; `gates` tells which stretches have one. */
export function createCurtainWall(course, gates = []) {
  const mason = new Mason();
  const wall = 3.6;
  for (let i = 0; i < course.length - 1; i++) {
    const [[x0, z0], [x1, z1]] = [course[i], course[i + 1]];
    const length = Math.hypot(x1 - x0, z1 - z0);
    mason.face((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0));
    mason.box('stone', length, wall + 1.5, 0.9, 0, -1.5, -0.45);
    merlonsOfTheWall(mason, length, wall);
    if (gates.includes(i)) gatehouse(mason);
  }
  return mason.build(
    {
      stone: weatheredStone({ texture: 'drystone', color: 0x746250, streaks: 0.4, lichen: 0.2, lichenColor: 0x8d8456 }),
      trim: weatheredStone({ texture: 'plaster', color: 0x7a4038, streaks: 0.3 }),
      dome: weatheredStone({ texture: 'plaster', color: 0x9a8468, streaks: 0.6 }),
      wood: weatheredStone({ texture: 'planks', color: 0x5c4028, streaks: 0.25 }),
      hollow: new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 1 }),
    },
    { metresPerTile: 1.35 },
  );
}

function merlonsOfTheWall(mason, length, top) {
  const count = Math.round(length / 1.3);
  for (let i = 0; i < count; i++) mason.box('stone', 0.6, 0.7, 0.5, ((i + 0.5) / count - 0.5) * length, top, -0.25);
}

function gatehouse(mason) {
  mason.box('stone', 5.6, 7.2, 3.4, 0, -1, -1.7);
  for (const x of [-2.1, 0, 2.1]) mason.box('stone', 1, 0.8, 3.4, x, 6.2, -1.7);
  const frame = archShape(2.9, 4.1);
  frame.holes.push(archShape(2.3, 3.8));
  mason.add('trim', new THREE.ExtrudeGeometry(frame, { depth: 0.2, bevelEnabled: false }).translate(0, 0, 1.7));
  mason.add('hollow', new THREE.ExtrudeGeometry(archShape(2.3, 3.8), { depth: 0.06, bevelEnabled: false }).translate(0, 0, 1.7));
}
