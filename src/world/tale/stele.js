import * as THREE from 'three';
import { Mason, weatheredStone } from './masonry.js';

/*
 * Measured by eye from photographs of the two carved stelae that stand in Aksum. Both imitate a tall house of stone and
 * timber: a door, storeys with shuttered windows, and rows of round beam ends, all cut from a single block.
 */
const SHAPE = { width: 0.122, depth: 0.078, narrowing: 0.27, crown: 0.055 }; // shares of the height
const STOREYS = 10;
const PIER = 0.085; // metres that the corners stand out beside the middle
const PANELS = [
  { from: -0.5, to: -0.21, windows: 1, out: PIER },
  { from: -0.21, to: 0.21, windows: 2, out: 0 },
  { from: 0.21, to: 0.5, windows: 1, out: PIER },
];
const BEAM_SPACING = 0.27;

export const steleDepth = (height) => height * SHAPE.depth;

const granite = () =>
  weatheredStone({ texture: 'plaster', color: 0x8b8677, streaks: 0.55, stain: 0x6b665c, lichen: 0.35, lichenColor: 0x7e774f });
const hollow = () => new THREE.MeshStandardMaterial({ color: 0x35322c, roughness: 1 });

/** A carved stele of so many metres, standing on the origin and facing +Z. */
export function createCarvedStele(height) {
  const mason = new Mason();
  const width = height * SHAPE.width;
  const depth = height * SHAPE.depth;
  const shaft = height * (1 - SHAPE.crown * 1.9);
  mason.box('stone', width - PIER * 2, shaft, depth - PIER * 2, 0, 0, -depth / 2 + PIER);
  const faces = [
    [0, depth / 2, 0, width],
    [0, -depth / 2, Math.PI, width],
    [width / 2, 0, Math.PI / 2, depth],
    [-width / 2, 0, -Math.PI / 2, depth],
  ];
  faces.forEach(([x, z, yaw, breadth], i) => {
    const inward = PIER;
    mason.face(x - Math.sin(yaw) * inward, z - Math.cos(yaw) * inward, yaw);
    for (const panel of PANELS) carvePanel(mason, panel, breadth, shaft / STOREYS, i === 0);
  });
  mason.face(0, 0, 0, shaft);
  carveCrown(mason, width, depth);

  const narrow = (point) => {
    const share = 1 - SHAPE.narrowing * (Math.min(point.y, shaft) / shaft);
    point.x *= share;
    point.z *= share;
  };
  return mason.build({ stone: granite(), hollow: hollow() }, { metresPerTile: 3, shapeWall: narrow });
}

function carvePanel(mason, { from, to, windows, out }, breadth, storey, hasDoor) {
  const middle = ((from + to) / 2) * breadth;
  const width = (to - from) * breadth;
  if (out) mason.box('stone', width, storey * STOREYS, out, middle, 0);
  for (let floor = 0; floor < STOREYS; floor++) {
    const y = floor * storey;
    if (floor === 0) {
      if (hasDoor && !out) carveDoor(mason, width, storey);
      else for (const share of [0.22, 0.5, 0.78]) carveBeams(mason, middle, width, y + storey * share, out);
      continue;
    }
    carveBeams(mason, middle, width, y + storey * 0.3, out);
    mason.box('stone', width, 0.055, out + 0.07, middle, y + storey - 0.055); // the ledge over the windows
    for (let i = 0; i < windows; i++) {
      const x = middle + (i - (windows - 1) / 2) * (width / windows) * 0.94;
      carveWindow(mason, x, y + storey * 0.5, Math.min((width / windows) * 0.8, 0.62), storey * 0.46, out);
    }
  }
}

/** A layer of timber whose round beam ends hang below it like a wave. */
function carveBeams(mason, middle, width, y, out) {
  const count = Math.max(2, Math.round(width / BEAM_SPACING));
  const gap = width / count;
  mason.box('stone', width, 0.11, out + 0.05, middle, y);
  for (let i = 0; i < count; i++) {
    const x = middle + (i - (count - 1) / 2) * gap;
    mason.add('stone', new THREE.CylinderGeometry(gap * 0.3, gap * 0.3, 0.05, 12).rotateX(Math.PI / 2).translate(x, y, out + 0.025));
  }
}

/** A shuttered window in a stepped frame, with four small openings in a cross. */
function carveWindow(mason, x, y, width, height, out) {
  mason.box('stone', width, 0.07, out + 0.065, x, y + height - 0.07);
  for (const side of [-1, 1]) mason.box('stone', width * 0.17, height * 0.92, out + 0.045, x + side * width * 0.36, y + height * 0.04);
  mason.box('stone', width * 0.36, height * 0.86, out + 0.03, x, y + height * 0.06);
  for (const side of [-1, 1])
    for (const level of [0.56, 0.72])
      mason.box('hollow', width * 0.1, height * 0.09, out + 0.034, x + side * width * 0.085, y + height * level);
}

/** The false door, with its lock carved in stone. */
function carveDoor(mason, width, storey) {
  const height = storey * 0.82;
  mason.box('stone', width * 0.98, 0.1, 0.16, 0, height);
  for (const side of [-1, 1]) {
    mason.box('stone', width * 0.13, height, 0.11, side * width * 0.4, 0);
    mason.box('stone', width * 0.08, height * 0.94, 0.06, side * width * 0.28, 0);
  }
  mason.box('stone', width * 0.42, height * 0.86, 0.025, 0, 0);
  mason.add('stone', new THREE.TorusGeometry(0.075, 0.022, 6, 16).translate(-width * 0.08, height * 0.5, 0.045));
}

/** The head: cut in at the neck, then a round arch, hollowed where metal plates were once nailed. */
function carveCrown(mason, width, depth) {
  const outline = (scale) => {
    const w = width * scale;
    const shape = new THREE.Shape();
    shape.moveTo(-w * 0.44, 0);
    shape.quadraticCurveTo(-w * 0.3, w * 0.1, -w * 0.36, w * 0.26);
    shape.lineTo(-w * 0.53, w * 0.3);
    shape.absarc(0, w * 0.34, w * 0.53, Math.PI, 0, true);
    shape.lineTo(w * 0.53, w * 0.3);
    shape.lineTo(w * 0.36, w * 0.26);
    shape.quadraticCurveTo(w * 0.3, w * 0.1, w * 0.44, 0);
    return shape;
  };
  mason.slab('stone', outline(1), depth * 0.6, -depth * 0.3);
  const rim = new THREE.Shape();
  const y = width * 0.34;
  rim.moveTo(-width * 0.53, y);
  rim.absarc(0, y, width * 0.53, Math.PI, 0, true);
  rim.lineTo(width * 0.38, y);
  rim.absarc(0, y, width * 0.38, 0, Math.PI, false);
  for (const z of [depth * 0.3, -depth * 0.48]) mason.slab('stone', rim, depth * 0.18, z);
}

/** A plain stele: one tall slab with a round head, as most of them are. */
export function createPlainStele(height) {
  const width = 0.5 + height * 0.085;
  const depth = width * 0.45;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, -0.3);
  shape.lineTo(-width * 0.42, height - width * 0.5);
  shape.quadraticCurveTo(-width * 0.38, height, 0, height);
  shape.quadraticCurveTo(width * 0.38, height, width * 0.42, height - width * 0.5);
  shape.lineTo(width / 2, -0.3);
  return new Mason().slab('stone', shape, depth, -depth / 2).build({ stone: granite() }, { metresPerTile: 2.5 });
}
