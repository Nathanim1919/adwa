import * as THREE from 'three';
import { Assets } from '../../core/Assets.js';
import { rng } from '../../core/noise.js';
import { Batch, ring, thatch } from '../Village.js';

const at = (geometry, x, y, z) => geometry.translate(x, y, z);

function townMaterials() {
  const made = (texture, repeat, details) =>
    new THREE.MeshStandardMaterial({ ...Assets.pair(texture, repeat), roughness: 0.95, side: THREE.DoubleSide, ...details });
  return {
    stone: made('drystone', 0.95, { color: new THREE.Color(1.6, 1.42, 1.2) }),
    plaster: made('plaster', 1, { color: 0xdcb48a }),
    white: made('plaster', 0.6, { color: 0xfff0d8 }),
    thatch: made('thatch', 1, { color: 0xe8c890 }),
    wood: made('planks', 1, { color: 0x8c6a4a }),
    red: made('plaster', 1, { color: 0xa83c28 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0d0806, roughness: 1 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.9, roughness: 0.36 }),
  };
}

/** Round houses under thatch, and round churches. `houses` and `churches` are lists of { x, y, z, yaw, size }. */
export function createTown({ houses = [], churches = [] }) {
  const town = new THREE.Group();
  const batch = new Batch();
  const materials = townMaterials();
  const random = rng(7);
  houses.forEach((house, i) => addHouse(batch, materials, house, i, random));
  churches.forEach((church, i) => addChurch(batch, materials, church, i));
  batch.flush(town);
  return town;
}

function addHouse(batch, materials, { x, y, z, yaw = 0, size = 2.6 }, i, random) {
  const wall = 2;
  batch.add(i % 3 ? materials.stone : materials.plaster, ring(size, wall, 1), x, y, z, yaw);
  const door = at(new THREE.PlaneGeometry(1.1, 1.8), 0, 0.9, size - 0.3);
  batch.add(materials.dark, door, x, y, z, yaw);
  batch.add(materials.wood, at(new THREE.BoxGeometry(1.5, 0.16, 0.5), 0, 1.86, size - 0.1), x, y, z, yaw);
  batch.add(materials.thatch, thatch(size + 0.7, size * 1.15, 4, i * 13 + 5), x, y + wall - 0.1, z, random() * 6);
}

/** Two roofs of thatch over a painted wall and a ring of wooden posts, with a cross on top. */
function addChurch(batch, materials, { x, y, z, yaw = 0 }, i) {
  const [porch, sanctuary] = [6.6, 4.4];
  batch.add(materials.stone, ring(porch + 0.7, 0.4, 0, 0.3), x, y, z);
  batch.add(materials.plaster, at(new THREE.CircleGeometry(porch + 0.7, 48).rotateX(-Math.PI / 2), 0, 0.4, 0), x, y, z);
  batch.add(materials.white, ring(sanctuary, 3.6, 1.6), x, y + 0.4, z, yaw);
  for (const height of [0.9, 3.3]) batch.add(materials.red, ring(sanctuary + 0.03, 0.8, 1.7, 0.3, 1), x, y + height + 0.4, z, yaw);
  batch.add(materials.dark, at(new THREE.PlaneGeometry(1.7, 2.7), 0, 1.35, sanctuary - 0.35), x, y + 0.4, z, yaw);
  for (let post = 0; post < 16; post++) {
    const angle = ((post + 0.5) / 16) * Math.PI * 2 + yaw;
    const pillar = new THREE.CylinderGeometry(0.1, 0.12, 2.6, 8);
    batch.add(materials.wood, pillar, x + Math.sin(angle) * porch, y + 1.7, z + Math.cos(angle) * porch);
  }
  batch.add(materials.thatch, thatch(porch + 1, 4.4, 6, 71 + i), x, y + 2.75, z);
  batch.add(materials.white, ring(1.9, 1.3), x, y + 6.1, z);
  batch.add(materials.thatch, thatch(2.7, 2.3, 4, 12 + i), x, y + 7.2, z);
  const cross = [
    at(new THREE.BoxGeometry(0.08, 1.4, 0.06), 0, 0.7, 0),
    at(new THREE.BoxGeometry(0.9, 0.08, 0.06), 0, 0.95, 0),
    ...[
      [0, 1.45],
      [-0.45, 0.95],
      [0.45, 0.95],
    ].map(([side, up]) => at(new THREE.TorusGeometry(0.13, 0.03, 8, 18), side, up, 0)),
  ];
  for (const part of cross) batch.add(materials.gold, part, x, y + 9.4, z, yaw);
}
