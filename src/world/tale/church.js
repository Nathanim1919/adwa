import * as THREE from 'three';
import { Mason, weatheredStone } from './masonry.js';

/**
 * Bete Giyorgis, the church of Saint George at Lalibela, after photographs and an old plan: a cross with equal arms,
 * walls that lean inward, false windows below and pointed ones above, and crosses within a cross on the roof.
 */
export const CHURCH = { reach: 6, arm: 2.75, foot: 1.5, height: 10.25, leaning: 0.06 };
const { reach, arm, foot, height, leaning } = CHURCH;

const END = { width: arm * 2, out: reach, aside: 0, turn: 0 };
const FLANK = { width: reach - arm, out: (reach + arm) / 2 };
const WINDOW_SILL = 0.635; // share of the height
const FALSE_WINDOW_SILL = 0.1;

/** How much narrower the church is at a height above the floor. */
export const narrowingAt = (y) => 1 - leaning * Math.max(0, (y - foot) / height);

export function createChurch() {
  const mason = new Mason();
  layCross(mason, 'rock', 0, foot, height - 0.02);
  carveSteps(mason);
  carveLedges(mason);
  carveRoof(mason);
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    carveFace(mason, yaw, END, side === 0 ? 'porch' : 'barred');
    for (const turn of [-1, 1])
      carveFace(mason, yaw, { ...FLANK, aside: turn * arm, turn: (turn * Math.PI) / 2 }, side === 0 ? 'door' : 'false');
  }
  const opening = new THREE.MeshBasicMaterial({ color: OPENING.day });
  const church = mason.build(
    {
      rock: weatheredStone({
        texture: 'plaster',
        color: 0x885a50,
        streaks: 0.6,
        stain: 0x4d3a36,
        lichen: 0.7,
        lichenColor: 0xa8821f,
        lichenFrom: 5,
      }),
      roof: weatheredStone({ texture: 'plaster', color: 0x85736a, streaks: 0.5, stain: 0x5a4d47, lichen: 0.45, lichenColor: 0x8a7c48 }),
      wood: weatheredStone({ texture: 'planks', color: 0x5d432f, streaks: 0.3 }),
      opening,
    },
    {
      metresPerTile: 2.2,
      shapeWall: (point) => {
        const share = narrowingAt(point.y);
        point.x *= share;
        point.z *= share;
      },
    },
  );
  /** By night, lamps burn inside. */
  church.userData.light = (isNight) => opening.color.copy(isNight ? OPENING.night : OPENING.day);
  return church;
}

const OPENING = { day: new THREE.Color(0x0d0705), night: new THREE.Color(1.5, 0.7, 0.22) };

/** The outline of a cross with four equal arms. */
function crossShape(length, half) {
  const corners = [
    [half, length],
    [half, half],
    [length, half],
    [length, -half],
    [half, -half],
    [half, -length],
    [-half, -length],
    [-half, -half],
    [-length, -half],
    [-length, half],
    [-half, half],
    [-half, length],
  ];
  return corners.map(([x, y]) => new THREE.Vector2(x, y));
}

/** A cross-shaped layer of rock, `extra` metres wider than the walls. With `hollow` only its edge stays. */
function layCross(mason, material, extra, y, thickness, { scale = 1, hollow = 0 } = {}) {
  const shape = new THREE.Shape(crossShape(reach * scale + extra, arm * scale + extra));
  if (hollow) shape.holes.push(new THREE.Path(crossShape(reach * scale + extra - hollow, arm * scale + extra - hollow).reverse()));
  const layer = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  mason.face(0, 0, 0).add(material, layer.rotateX(-Math.PI / 2).translate(0, y, 0));
}

function carveSteps(mason) {
  layCross(mason, 'rock', 1.4, 0, 0.78);
  layCross(mason, 'rock', 1.0, 0.78, 0.24);
  layCross(mason, 'rock', 0.65, 1.02, 0.24);
  layCross(mason, 'rock', 0.3, 1.26, 0.25);
  mason.face(0, reach + 1.4, 0);
  for (let i = 0; i < 4; i++) mason.box('rock', 3.2, 0.78 - i * 0.195, 0.42, 0, 0, i * 0.42);
}

/** The ledges that run around the church: one above the doors, double ones above. */
function carveLedges(mason) {
  const ledge = (share, out, thickness) => layCross(mason, 'rock', out, foot + height * share, thickness);
  ledge(0.36, 0.11, 0.17);
  ledge(0.6, 0.13, 0.11);
  ledge(0.617, 0.07, 0.12);
  ledge(0.835, 0.13, 0.11);
  ledge(0.852, 0.07, 0.12);
  ledge(0.93, 0.05, 0.07);
  ledge(0.95, 0.05, 0.07);
}

function carveRoof(mason) {
  const top = foot + height;
  layCross(mason, 'roof', 0.03, top - 0.12, 0.26, { hollow: 0.62 });
  layCross(mason, 'roof', 0, top - 0.06, 0.04);
  layCross(mason, 'roof', 0, top - 0.06, 0.24, { scale: 0.7, hollow: 0.42 });
  layCross(mason, 'roof', 0, top - 0.06, 0.2, { scale: 0.42, hollow: 0.34 });
  layCross(mason, 'roof', 0, top - 0.06, 0.14, { scale: 0.17 });
  for (let side = 0; side < 4; side++) {
    mason.face(0, 0, (side * Math.PI) / 2);
    mason.box('roof', 0.2, 0.18, 0.6, arm * 0.62, top - 0.55, reach - 0.1); // the spout for the rain
  }
}

function carveFace(mason, yaw, { out, aside, turn }, below) {
  const x = Math.sin(yaw) * out + Math.cos(yaw) * aside;
  const z = Math.cos(yaw) * out - Math.sin(yaw) * aside;
  mason.face(x, z, yaw + turn, foot);
  carvePointedWindow(mason, height * WINDOW_SILL);
  if (below === 'door') carveDoor(mason);
  else if (below === 'porch') carvePorch(mason);
  else carveFalseWindow(mason, height * FALSE_WINDOW_SILL, below === 'barred');
}

/** Stone cut like timber: a frame of beams whose square ends, the "monkey heads", stand out at the corners. */
function carveFrame(mason, width, y, tall, beam = 0.2, z = 0) {
  mason.box('rock', width + beam * 2, beam, 0.13, 0, y + tall, z);
  mason.box('rock', width + beam * 2, beam, 0.13, 0, y - beam, z);
  for (const side of [-1, 1]) {
    mason.box('rock', beam, tall, 0.13, side * (width / 2 + beam / 2), y, z);
    for (const end of [y + tall - 0.04, y - beam - 0.04])
      mason.box('rock', beam * 1.45, beam * 1.4, 0.32, side * (width / 2 + beam * 0.75), end, z);
  }
}

function carveFalseWindow(mason, y, isBarred) {
  const [width, tall] = [1, 1.25];
  carveFrame(mason, width, y + 0.55, tall);
  if (isBarred) {
    mason.box('opening', width, tall, 0.015, 0, y + 0.55);
    mason.box('rock', 0.2, tall, 0.09, 0, y + 0.55);
    mason.box('rock', width, 0.2, 0.09, 0, y + 0.55 + tall * 0.42);
    return;
  }
  mason.box('rock', width * 0.72, tall * 0.8, 0.06, 0, y + 0.55 + tall * 0.1);
}

function carveDoor(mason) {
  const [width, tall] = [1.15, 2.5];
  carveFrame(mason, width, 0.24, tall, 0.22);
  mason.box('opening', width, tall, 0.015, 0, 0.24);
  mason.box('wood', width * 0.46, tall, 0.07, width * 0.27, 0.24);
}

/** The main door, inside a second, larger frame that stands out from the wall. */
function carvePorch(mason) {
  for (const side of [-1, 1]) {
    mason.box('rock', 0.42, 3.35, 0.5, side * 1.42, 0);
    mason.box('rock', 0.2, 3.2, 0.3, side * 1.12, 0);
  }
  mason.box('rock', 3.26, 0.4, 0.58, 0, 3.3);
  carveDoor(mason);
}

/** A pointed arch over two small capitals, with tendrils and a cross above it. */
function carvePointedWindow(mason, y) {
  const arch = (shape, half, tall) => {
    shape.moveTo(-half, 0);
    shape.lineTo(-half, tall * 0.52);
    shape.bezierCurveTo(-half * 1.25, tall * 0.8, -half * 0.35, tall * 0.8, 0, tall);
    shape.bezierCurveTo(half * 0.35, tall * 0.8, half * 1.25, tall * 0.8, half, tall * 0.52);
    shape.lineTo(half, 0);
    shape.closePath();
    return shape;
  };
  mason.add('opening', new THREE.ShapeGeometry(arch(new THREE.Shape(), 0.3, 1.2), 14).translate(0, y + 0.1, 0.012));
  const band = (half, tall, inner, innerTall, thickness) => {
    const shape = arch(new THREE.Shape(), half, tall);
    shape.holes.push(arch(new THREE.Path(), inner, innerTall));
    mason.add(
      'rock',
      new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 14 }).translate(0, y + 0.1, 0),
    );
  };
  band(0.4, 1.36, 0.3, 1.2, 0.17);
  band(0.5, 1.52, 0.4, 1.36, 0.1);
  mason.box('rock', 1.1, 0.12, 0.2, 0, y);
  for (const side of [-1, 1]) {
    mason.box('rock', 0.27, 0.13, 0.25, side * 0.42, y + 0.66);
    const tendril = new THREE.TorusGeometry(0.15, 0.03, 5, 14, Math.PI * 1.5)
      .rotateZ(side > 0 ? -0.6 : Math.PI * 0.7)
      .translate(side * 0.42, y + 1.62, 0.02);
    mason.add('rock', tendril);
  }
  mason.box('rock', 0.09, 0.4, 0.09, 0, y + 1.6);
  mason.box('rock', 0.3, 0.09, 0.09, 0, y + 1.78);
}
