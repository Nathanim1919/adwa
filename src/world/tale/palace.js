import * as THREE from 'three';
import { Mason, weatheredStone } from './masonry.js';

const STEPS = 3;

/** A house of the great of Aksum: stepped stone base, walls that go in and out, layers of timber, towers at the corners. */
export function createPalace() {
  const mason = new Mason();
  for (let i = 0; i < STEPS; i++) {
    const size = 20 - i * 0.7;
    mason.box('stone', size, 0.6, size, 0, i * 0.6 - 0.4, -size / 2);
  }
  const ground = STEPS * 0.6 - 0.4;
  raiseBlock(mason, 0, 0, 11.5, 11.5, ground, 2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) raiseBlock(mason, x * 6.4, z * 6.4, 5, 5, ground, 3);
  mason.face(0, 0, 0);
  for (let i = 0; i < 6; i++) mason.box('stone', 4, 0.3, 0.42, 0, -0.4 + i * 0.3, 9.9 + (5 - i) * 0.42); // the stairs
  const [stone, wood, hollow] = [
    weatheredStone({ texture: 'drystone', color: 0x917a60, streaks: 0.35 }),
    weatheredStone({ texture: 'planks', color: 0x553c28, streaks: 0.3 }),
    new THREE.MeshStandardMaterial({ color: 0x1d1610, roughness: 1 }),
  ];
  return mason.build({ stone, wood, hollow }, { metresPerTile: 2.4 });
}

function raiseBlock(mason, x, z, width, depth, ground, storeys) {
  const storey = 3.1;
  const height = storeys * storey;
  mason.face(x, z, 0, ground).box('stone', width - 0.5, height, depth - 0.5, 0, 0, -(depth - 0.5) / 2);
  mason.box('stone', width + 0.3, 0.35, depth + 0.3, 0, height, -(depth + 0.3) / 2);
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const breadth = side % 2 ? depth : width;
    const reach = (side % 2 ? width : depth) / 2 - 0.25;
    mason.face(x + Math.sin(yaw) * reach, z + Math.cos(yaw) * reach, yaw, ground);
    for (const end of [-1, 1]) mason.box('stone', breadth * 0.24, height, 0.25, end * breadth * 0.38, 0);
    for (let floor = 0; floor < storeys; floor++) {
      const y = floor * storey;
      for (const level of [0.28, 0.92]) {
        mason.box('wood', breadth, 0.2, 0.34, 0, y + storey * level);
        const ends = Math.round(breadth / 0.75);
        for (let i = 0; i < ends; i++) mason.box('wood', 0.2, 0.2, 0.55, ((i + 0.5) / ends - 0.5) * breadth, y + storey * level - 0.22); // "monkey heads"
      }
      const windows = breadth > 8 ? [-1.3, 1.3] : [0];
      for (const at of windows) {
        mason.box('wood', 1.2, 1.5, 0.12, at, y + storey * 0.38);
        mason.box('hollow', 0.84, 1.14, 0.14, at, y + storey * 0.38 + 0.18);
        mason.box('wood', 0.1, 1.14, 0.17, at, y + storey * 0.38 + 0.18);
      }
    }
  }
}
