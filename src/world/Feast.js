import * as THREE from 'three';
import { fbm } from '../core/noise.js';

const { lerp, smoothstep } = THREE.MathUtils;
const FULL_CIRCLE = Math.PI * 2;
const MESOB_HEIGHT = 0.62;
const INJERA_RADIUS = 0.5;

/** Food without meat, so that people of every faith can share it. `lumps` is how rough it looks, `shine` how much butter or oil is in it. */
const STEWS = {
  misir: { colour: 0x5e1c0a, light: 0x8f3a12, lumps: 0.9, shine: 0.6 }, // red lentils
  shiro: { colour: 0x7a4315, light: 0x9a6426, lumps: 0.25, shine: 0.55 }, // ground chickpeas
  gomen: { colour: 0x18260c, light: 0x3a4a1a, lumps: 1.1, shine: 0.35 }, // greens
  kik: { colour: 0x8f6416, light: 0xb58a34, lumps: 0.7, shine: 0.4 }, // yellow split peas
  ayib: { colour: 0xa89f8a, light: 0xcdc5b2, lumps: 1.2, shine: 0.05 }, // fresh cheese
};
const AROUND_THE_BREAD = ['misir', 'ayib', 'shiro', 'gomen', 'kik', 'ayib', 'gomen'];

/* ------------------------------------------------------------- drawing */

function drawTexture(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Injera is soft and full of small holes, its "eyes". */
function injeraMaterial() {
  const SIZE = 1024;
  const EYES = 9000;
  const map = drawTexture(SIZE, SIZE, (pen) => {
    pen.fillStyle = '#a98f70';
    pen.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < EYES; i++) {
      const radius = 1.2 + Math.random() ** 3 * 4;
      const [x, y] = [Math.random() * SIZE, Math.random() * SIZE];
      pen.fillStyle = 'rgba(203, 180, 148, .55)'; // the raised rim
      pen.beginPath();
      pen.arc(x, y, radius + 1.3, 0, FULL_CIRCLE);
      pen.fill();
      pen.fillStyle = 'rgba(94, 72, 50, .75)';
      pen.beginPath();
      pen.arc(x, y, radius, 0, FULL_CIRCLE);
      pen.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.95 });
}

/** Coils of grass sewn together, with bands of dyed grass. */
function basketMaterial() {
  const COILS = 48;
  const STITCHES = 256;
  const PIXEL = 4;
  const TEETH = 16; // stitches in one tooth of the pattern
  const dyed = (stitch, coil) => {
    const tooth = Math.abs((stitch % TEETH) - TEETH / 2);
    const row = coil % 16;
    if (row === 0 || row === 11) return [58, 34, 26];
    if (row > 1 && row < 10 && row - 1 <= tooth) return [122, 34, 26];
    if (row > 1 && row < 10 && row - 3 <= tooth) return [52, 74, 38];
    return [190, 152, 92];
  };
  const map = drawTexture(STITCHES * PIXEL, COILS * PIXEL, (pen) => {
    for (let coil = 0; coil < COILS; coil++) {
      for (let stitch = 0; stitch < STITCHES; stitch++) {
        const shade = 0.8 + Math.random() * 0.25;
        for (let line = 0; line < PIXEL; line++) {
          const round = shade * (line === 0 ? 0.55 : 1); // a dark gap between two coils
          pen.fillStyle = `rgb(${dyed(stitch, coil).map((part) => part * round)})`;
          pen.fillRect(stitch * PIXEL, coil * PIXEL + line, PIXEL, 1);
        }
      }
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 0.9, side: THREE.DoubleSide });
}

/* -------------------------------------------------------------- shapes */

const turned = (profile, material, segments = 48) =>
  new THREE.Mesh(
    new THREE.LatheGeometry(
      profile.map(([radius, height]) => new THREE.Vector2(radius, height)),
      segments,
    ),
    material,
  );

/** Colours each point of a shape: `colourAt(x, y, z, colour)` writes into `colour`. */
function paint(geometry, colourAt) {
  const { position } = geometry.attributes;
  const colours = new Float32Array(position.count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    colourAt(position.getX(i), position.getY(i), position.getZ(i), colour);
    colour.toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

/** A spoonful of something, spread on the bread or heaped in a bowl. */
function heap(radius, height, { colour, light, lumps, shine }) {
  const RINGS = 22;
  const seed = Math.random() * 90 + 10;
  const geometry = new THREE.RingGeometry(0.0001, 1, 44, RINGS).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const grain = (x, z) => fbm(x * 9 + seed, z * 9 + seed, 3);
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const out = Math.hypot(x, z);
    const edge = radius * (0.82 + 0.36 * fbm(x * 1.6 + seed, z * 1.6 + seed, 2));
    const full = 1 - out ** 4;
    position.setXYZ(i, x * edge, height * full * (0.75 + lumps * (grain(x, z) - 0.4)), z * edge);
  }
  geometry.computeVertexNormals();
  const [dark, bright] = [new THREE.Color(colour), new THREE.Color(light)];
  paint(geometry, (x, y, z, mixed) => mixed.lerpColors(dark, bright, smoothstep(grain(x / radius, z / radius), 0.3, 0.75)));
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: lerp(0.95, 0.3, shine) }));
}

/** Injera rolled up like a cloth, to tear pieces from. */
function rolledInjera(material, length) {
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, length, 14, 1), material);
  roll.rotation.z = Math.PI / 2;
  roll.scale.z = 1.25; // it sinks a little under its own weight
  return roll;
}

const withShadows = (group) => {
  group.traverse((node) => {
    if (node.isMesh) node.castShadow = node.receiveShadow = true;
  });
  return group;
};

/* --------------------------------------------------------------- mesob */

/** The woven table with one great injera, and stews laid on it for everyone. */
export function createMesob() {
  const table = new THREE.Group();
  const injera = injeraMaterial();
  const basket = turned(
    [
      [0.34, 0],
      [0.27, 0.1],
      [0.2, 0.24],
      [0.21, 0.34],
      [0.36, 0.45],
      [0.54, 0.53],
      [0.58, MESOB_HEIGHT + 0.03],
      [0.55, MESOB_HEIGHT + 0.03],
      [0.52, MESOB_HEIGHT - 0.02],
      [0, MESOB_HEIGHT - 0.03],
    ],
    basketMaterial(),
    72,
  );
  const bread = new THREE.Mesh(new THREE.CylinderGeometry(INJERA_RADIUS, INJERA_RADIUS, 0.008, 72), injera);
  bread.position.y = MESOB_HEIGHT;
  table.add(basket, bread);

  const top = MESOB_HEIGHT + 0.004;
  const serve = (name, radius, angle, out) => {
    const stew = heap(radius, 0.035, STEWS[name]);
    stew.position.set(Math.sin(angle) * out, top, Math.cos(angle) * out);
    table.add(stew);
  };
  serve('misir', 0.115, 0, 0);
  AROUND_THE_BREAD.forEach((name, i) => serve(name, 0.085, (i / AROUND_THE_BREAD.length) * FULL_CIRCLE, 0.255));

  const ROLLS = 10;
  for (let i = 0; i < ROLLS; i++) {
    const angle = (i / ROLLS) * FULL_CIRCLE;
    const roll = new THREE.Group();
    roll.add(rolledInjera(injera, 0.17));
    roll.position.set(Math.sin(angle) * 0.43, top + 0.022, Math.cos(angle) * 0.43);
    roll.rotation.y = angle;
    table.add(roll);
  }
  return withShadows(table);
}

/* ------------------------------------------------------------ raw meat */

const LEAN = new THREE.Color(0x32050b);
const LEAN_LIGHT = new THREE.Color(0x5c0d15);
const FAT = new THREE.Color(0xa87a42);

/** A long strip of beef, cut with the fat along one side. */
function stripOfBeef(length, width, thick) {
  const seed = Math.random() * 90 + 10;
  const geometry = new THREE.BoxGeometry(1, 1, 1, 48, 10, 20);
  const { position } = geometry.attributes;
  const point = new THREE.Vector3();
  const flat = new THREE.Vector3();
  const bend = (Math.random() - 0.5) * 0.5;
  const colours = new Float32Array(position.count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const { x: along, z: across } = point;
    /* the corners of the box are rounded away */
    flat.copy(point).multiplyScalar(2);
    const taper = 1 - 0.55 * smoothstep(Math.abs(along) + (fbm(seed, across + seed, 2) - 0.5) * 0.2, 0.22, 0.5);
    const roundness = 1 / Math.max(1, Math.hypot(flat.y, flat.z) * 0.86, Math.hypot(flat.x, flat.z) * 0.8);
    const uneven = 0.72 + 0.6 * fbm(along * 5 + seed, across * 3 + seed, 3);
    const fibre = fbm(along * 5 + seed, across * 34 + point.y * 20 + seed, 2);
    position.setXYZ(
      i,
      along * length * roundness,
      (point.y * roundness * uneven + (fibre - 0.5) * 0.08 + 0.4) * thick,
      (across * roundness * uneven * taper + bend * (along * along - 0.1)) * width,
    );
    const rim = smoothstep(across + (fbm(along * 4 + seed, point.y * 1.5 + seed, 3) - 0.5) * 1.1, 0.36, 0.44);
    const vein = smoothstep(fbm(along * 6 + seed + 30, across * 11 + seed, 3), 0.6, 0.68) * 0.45;
    colour
      .lerpColors(LEAN, LEAN_LIGHT, fibre)
      .lerp(FAT, Math.max(rim, vein))
      .toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }));
}

function knife() {
  const tool = new THREE.Group();
  const outline = new THREE.Shape([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.17, 0.004),
    new THREE.Vector2(0.21, 0.024),
    new THREE.Vector2(0, 0.028),
  ]);
  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outline, { depth: 0.0025, bevelEnabled: false }).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xaab0b4, metalness: 0.9, roughness: 0.35 }),
  );
  const handle = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.012, 0.085, 6, 14).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.5 }),
  );
  handle.position.set(-0.052, 0.004, -0.014);
  tool.add(blade, handle);
  return tool;
}

/** Half a lime, its cut side up. */
function halfLime() {
  const lime = new THREE.Group();
  const SEGMENTS = 9;
  const cut = drawTexture(256, 256, (pen) => {
    pen.fillStyle = '#e6ecc0';
    pen.fillRect(0, 0, 256, 256);
    pen.fillStyle = '#a9c052';
    for (let i = 0; i < SEGMENTS; i++) {
      const from = (i / SEGMENTS) * FULL_CIRCLE;
      pen.beginPath();
      pen.moveTo(128 + Math.cos(from + 0.35) * 14, 128 + Math.sin(from + 0.35) * 14);
      pen.arc(128, 128, 108, from + 0.05, from + FULL_CIRCLE / SEGMENTS - 0.05);
      pen.fill();
    }
  });
  const peel = new THREE.MeshStandardMaterial({ color: 0x4c7a1c, roughness: 0.5 });
  const half = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 12, 0, FULL_CIRCLE, Math.PI / 2, Math.PI / 2), peel);
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.024, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: cut, roughness: 0.35 }),
  );
  half.position.y = face.position.y = 0.022;
  lime.add(half, face);
  return lime;
}

function clayBowl(contents, radius = 0.05) {
  const bowl = new THREE.Group();
  const clay = new THREE.MeshStandardMaterial({ color: 0x3a2018, roughness: 0.6, side: THREE.DoubleSide });
  const shell = turned(
    [
      [0, 0],
      [radius * 0.6, 0],
      [radius, 0.03],
      [radius * 0.93, 0.031],
      [radius * 0.6, 0.008],
    ],
    clay,
    32,
  );
  contents.position.y = 0.017;
  bowl.add(shell, contents);
  return bowl;
}

const AWAZE = { colour: 0x450a04, light: 0x761c08, lumps: 0.2, shine: 1 }; // chilli paste
const MITMITA = { colour: 0x6e2c0c, light: 0x9a4c18, lumps: 1, shine: 0 }; // chilli powder

/** Tere siga: raw beef on a wooden board, with a knife for each guest, awaze, mitmita and lime. */
export function createRawMeat() {
  const board = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.7 });
  const plate = turned(
    [
      [0, 0],
      [0.27, 0],
      [0.31, 0.03],
      [0.295, 0.032],
      [0.26, 0.014],
      [0, 0.014],
    ],
    wood,
  );
  board.add(plate);

  const put = (thing, x, y, z, yaw) => {
    thing.position.set(x, y, z);
    thing.rotation.y = yaw;
    board.add(thing);
  };
  const STRIPS = 7;
  for (let i = 0; i < STRIPS; i++) {
    const strip = stripOfBeef(0.24 + Math.random() * 0.09, 0.075 + Math.random() * 0.025, 0.032);
    put(strip, -0.07 + (i % 2) * 0.03, 0.014, -0.17 + i * 0.056, 0.15 + (Math.random() - 0.5) * 0.6);
  }
  for (const [x, z, yaw] of [
    [-0.08, -0.05, 0.9],
    [-0.03, 0.08, -0.7],
  ]) {
    put(stripOfBeef(0.2, 0.06, 0.034), x, 0.043, z, yaw);
  }
  put(clayBowl(heap(0.044, 0.006, AWAZE)), 0.19, 0.014, -0.07, 0);
  put(clayBowl(heap(0.04, 0.022, MITMITA)), 0.19, 0.014, 0.05, 0);
  put(halfLime(), 0.1, 0.014, 0.16, 0.4);
  put(halfLime(), 0.135, 0.014, -0.17, 1.4);
  put(knife(), 0.02, 0.034, 0.25, 0.25);
  put(knife(), 0.04, 0.034, -0.255, 3.3);
  return withShadows(board);
}
