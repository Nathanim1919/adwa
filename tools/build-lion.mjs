// Builds the resting lion: a scanned-quality face on a body sculpted from simple muscles, with a mane of hair.
// Usage: node tools/build-lion.mjs <raw-dir> <output-dir>
// Input : <raw-dir>/lion_head/lion_head.gltf, "Lion Head" from Poly Haven (CC0), 1k.
// Output: lion.glb with the meshes head, body, headMane (it turns with the head) and mane. Metres; +Z is forward, the ground is y = 0.
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier } from 'meshoptimizer';
import { Strands, random, spread, surfaceSampler } from './strands.mjs';

const [, , SOURCE, OUT] = process.argv;
const { clamp, lerp } = THREE.MathUtils;
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
await MeshoptSimplifier.ready;

/* -------------------------------------------------------------- the head */
const HEAD_SCALE = 2.1;
const HEAD_TRIANGLES = 14000;
const PLINTH_TOP = 0.062; // the sculpture stands on a plinth, which we cut away
const SCULPTURE_CENTRE = vec(0, 0.27, 0); // between the eyes and the mouth
const HEAD_CENTRE = vec(0, 0.93, 0.62);

const onLion = (point) => point.sub(SCULPTURE_CENTRE).multiplyScalar(HEAD_SCALE).add(HEAD_CENTRE);

/** The sculpture has a mane of carved stone. We press it back, so that real hair can cover it. */
function flattenCarvedMane(position) {
  const FACE = [0.15, 0.195];
  const MIDDLE = 0.955;
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i];
    const y = position[i + 1] - MIDDLE;
    const reach = Math.hypot(x / FACE[0], y / FACE[1]);
    if (reach < 1.02) continue;
    const pressed = (1.02 + (reach - 1.02) * 0.5) / reach;
    position[i] = x * pressed;
    position[i + 1] = MIDDLE + y * pressed;
    position[i + 2] -= Math.min(0.05, (reach - 1.02) * 0.09);
  }
}

async function readHead() {
  const source = await new NodeIO().read(path.join(SOURCE, 'lion_head', 'lion_head.gltf'));
  const [primitive] = source.getRoot().listMeshes()[0].listPrimitives();
  const read = (name) => primitive.getAttribute(name).getArray();
  const position = read('POSITION');
  const index = primitive.getIndices().getArray();
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    if (corners.every((corner) => position[corner * 3 + 1] > PLINTH_TOP)) kept.push(...corners);
  }
  const moved = new Float32Array(position.length);
  for (let i = 0; i < position.length; i += 3) onLion(vec(position[i], position[i + 1], position[i + 2])).toArray(moved, i);
  flattenCarvedMane(moved);
  const { index: few } = simplify({ position: moved, index: new Uint32Array(kept) }, HEAD_TRIANGLES);
  return { position: moved, normal: read('NORMAL'), uv: read('TEXCOORD_0'), index: few };
}

/* -------------------------------------------------------------- the body */
// Each muscle: [from, to, radius at from, radius at to, width factor, how softly it blends]. x is mirrored.
const MUSCLES = [
  [[0, 0.37, 0.34], [0, 0.37, -0.26], 0.29, 0.27, 0.8, 0.08], // ribs
  [[0, 0.37, -0.2], [0, 0.36, -0.66], 0.26, 0.23, 0.84, 0.08], // loins
  [[0, 0.42, 0.4], [0, 0.74, 0.44], 0.27, 0.22, 0.9, 0.1], // neck
  [[0, 0.93, 0.5], [0, 0.72, 0.34], 0.19, 0.23, 0.95, 0.08], // back of the skull
  [[0, 0.6, 0.16], [0, 0.55, -0.3], 0.11, 0.07, 0.8, 0.1], // withers
  [[0, 0.37, -0.68], [0, 0.29, -0.92], 0.21, 0.13, 0.95, 0.07], // rump
  [[0.17, 0.45, 0.34], [0.22, 0.24, 0.24], 0.15, 0.12, 0.75, 0.05], // shoulder
  [[0.22, 0.13, 0.2], [0.225, 0.085, 0.84], 0.095, 0.062, 0.95, 0.05], // forearm on the ground
  [[0.225, 0.075, 0.86], [0.225, 0.06, 0.99], 0.078, 0.066, 1.12, 0.03], // front paw
  [[0.16, 0.34, -0.72], [0.23, 0.25, -0.42], 0.215, 0.165, 0.68, 0.05], // haunch
  [[0.28, 0.12, -0.4], [0.29, 0.07, -0.76], 0.075, 0.052, 0.9, 0.04], // hind leg, folded
  [[0.32, 0.055, -0.76], [0.33, 0.05, -0.38], 0.046, 0.052, 1.0, 0.03], // hind foot
  [[0.33, 0.055, -0.36], [0.33, 0.045, -0.28], 0.064, 0.052, 1.12, 0.02], // hind paw
];
for (const [x, z] of [
  [0.225, 1.035],
  [0.33, -0.25],
]) {
  // toes
  for (const offset of [-0.052, -0.018, 0.018, 0.052])
    MUSCLES.push([[x + offset, 0.05, z - 0.03], [x + offset, 0.036, z + 0.012], 0.029, 0.024, 1, 0.012]);
}

const muscles = MUSCLES.map(([from, to, radiusFrom, radiusTo, width, blend]) => {
  const along = [(to[0] - from[0]) / width, to[1] - from[1], to[2] - from[2]];
  return { from, along, radiusFrom, radiusTo, width, blend, lengthSq: along.reduce((sum, v) => sum + v * v, 1e-9) };
});

function distanceToMuscle(m, x, y, z) {
  const dx = (x - m.from[0]) / m.width;
  const dy = y - m.from[1];
  const dz = z - m.from[2];
  const t = clamp((dx * m.along[0] + dy * m.along[1] + dz * m.along[2]) / m.lengthSq, 0, 1);
  const distance = Math.hypot(dx - m.along[0] * t, dy - m.along[1] * t, dz - m.along[2] * t) - lerp(m.radiusFrom, m.radiusTo, t);
  return distance * Math.min(1, (1 + m.width) / 2);
}

function smoothMin(a, b, blend) {
  const h = Math.max(blend - Math.abs(a - b), 0) / blend;
  return Math.min(a, b) - h * h * blend * 0.25;
}

/** Distance from a point to the skin; negative inside. The belly is flat where it rests on the ground. */
function lionShape(x, y, z) {
  let distance = 1;
  for (const m of muscles) distance = smoothMin(distance, distanceToMuscle(m, Math.abs(x), y, z), m.blend);
  return Math.max(distance, 0.004 - y);
}

function skinNormal({ x, y, z }, step = 0.004) {
  return vec(
    lionShape(x + step, y, z) - lionShape(x - step, y, z),
    lionShape(x, y + step, z) - lionShape(x, y - step, z),
    lionShape(x, y, z + step) - lionShape(x, y, z - step),
  ).normalize();
}

/** Turns the shape into triangles ("surface nets"): one point in each cell the skin passes through. */
function meshOf(shape, low, high, cell) {
  const size = low.map((v, i) => Math.ceil((high[i] - v) / cell) + 1);
  const [nx, ny, nz] = size;
  const at = (i, j, k) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) field[at(i, j, k)] = shape(low[0] + i * cell, low[1] + j * cell, low[2] + k * cell);

  const pointOf = new Int32Array(field.length).fill(-1);
  const position = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const corner = Array.from({ length: 8 }, (_, c) => field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
        const sum = [0, 0, 0];
        let crossings = 0;
        for (let a = 0; a < 8; a++)
          for (let axis = 0; axis < 3; axis++) {
            const b = a | (1 << axis);
            if (a === b || corner[a] < 0 === corner[b] < 0) continue;
            const t = corner[a] / (corner[a] - corner[b]);
            for (let c = 0; c < 3; c++) sum[c] += ((a >> c) & 1) + (c === axis ? t : 0);
            crossings++;
          }
        if (!crossings) continue;
        pointOf[at(i, j, k)] = position.length / 3;
        position.push(
          low[0] + (i + sum[0] / crossings) * cell,
          low[1] + (j + sum[1] / crossings) * cell,
          low[2] + (k + sum[2] / crossings) * cell,
        );
      }

  const index = [];
  const strides = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = at(i, j, k);
        for (let axis = 0; axis < 3; axis++) {
          const inside = field[here] < 0;
          if (inside === field[here + strides[axis]] < 0) continue;
          const u = strides[(axis + 1) % 3];
          const v = strides[(axis + 2) % 3];
          const [a, b, c, d] = [here - u - v, here - v, here, here - u].map((cellAt) => pointOf[cellAt]);
          if (Math.min(a, b, c, d) < 0) continue;
          index.push(...(inside ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
      }
  return { position: new Float32Array(position), index: new Uint32Array(index) };
}

function simplify({ position, index }, triangles) {
  const [few] = MeshoptSimplifier.simplify(index, position, 3, triangles * 3, 0.004, []);
  return { position, index: few };
}

const TAIL = new THREE.CatmullRomCurve3([
  vec(0, 0.27, -0.96),
  vec(0.06, 0.13, -1.12),
  vec(0.24, 0.045, -1.2),
  vec(0.5, 0.038, -1.08),
  vec(0.64, 0.036, -0.82),
  vec(0.6, 0.036, -0.6),
]);

function buildBody() {
  const skin = simplify(meshOf(lionShape, [-0.5, -0.02, -1.12], [0.5, 1.2, 1.12], 0.0135), 9000);
  const normal = new Float32Array(skin.position.length);
  for (let i = 0; i < normal.length; i += 3) skinNormal(vec().fromArray(skin.position, i)).toArray(normal, i);
  const tail = new THREE.TubeGeometry(TAIL, 40, 0.024, 8);
  const offset = skin.position.length / 3;
  return {
    position: Float32Array.from([...skin.position, ...tail.attributes.position.array]),
    normal: Float32Array.from([...normal, ...tail.attributes.normal.array]),
    index: Uint32Array.from([...skin.index, ...Array.from(tail.index.array, (i) => i + offset)]),
  };
}

/* -------------------------------------------------------------- the mane */

/** True on the bare face, where only short fur grows. */
function onFace({ x, y, z }) {
  return Math.hypot(x / 0.15, (y - 0.955) / 0.195) < 0.97 && z > 0.6;
}

/** The hair that frames the face: golden near the skin of the face, darker outside, swept back and down. */
function growHeadMane(head) {
  const hair = new Strands();
  const sample = surfaceSampler(head);
  for (let i = 0; i < 3600; i++) {
    const { point, normal } = sample();
    if (onFace(point) || point.z < 0.3) continue;
    const outward = vec(point.x, point.y - 0.93, 0);
    const rim = clamp((outward.length() - 0.16) / 0.16, 0, 1);
    outward.normalize();
    const chin = clamp((0.86 - point.y) / 0.12, 0, 1);
    hair.grow({
      root: point.clone().addScaledVector(normal, -0.004),
      direction: outward
        .clone()
        .multiplyScalar(0.7)
        .addScaledVector(normal, 0.3)
        .add(vec(spread(0.2), lerp(0, -0.6, chin) + spread(0.12), lerp(-0.55, 0.05, chin))),
      outward: normal,
      length: lerp(0.09, 0.2, rim) * (0.7 + random() * 0.6),
      width: 0.042,
      steps: 4,
      shade: lerp(0.8, 0.4, rim) - chin * 0.15 + spread(0.16),
      droop: 1.7,
      curl: 0.2,
    });
  }
  return hair;
}

/** Moves a point along `direction` until it touches the skin. */
function toSkin(point, direction) {
  for (let i = 0; i < 50; i++) point.addScaledVector(direction, lionShape(point.x, point.y, point.z) * 0.8);
  return point;
}

const touchesSkin = (point) => Math.abs(lionShape(point.x, point.y, point.z)) < 0.01;

/** Neck, shoulders and chest: long, heavy locks that fall over each other like tiles. */
function growBodyMane() {
  const hair = new Strands();
  for (let i = 0; i < 2900; i++) {
    const back = random() ** 0.8;
    const angle = spread(Math.PI);
    const centre = vec(0, lerp(0.88, 0.52, back), lerp(0.5, 0.06, back));
    const radial = vec(Math.sin(angle), Math.cos(angle), spread(0.3)).normalize();
    const root = toSkin(centre.addScaledVector(radial, 0.55), radial.clone().negate());
    if (root.y < 0.2 || root.z < -0.22 || !touchesSkin(root)) continue;
    const normal = skinNormal(root);
    hair.grow({
      root,
      direction: normal
        .clone()
        .multiplyScalar(0.55)
        .add(vec(spread(0.25), -0.35, -0.6 + spread(0.25))),
      outward: normal,
      length: (0.17 + random() * 0.13) * lerp(1, 0.75, back),
      width: 0.05,
      steps: 4,
      shade: lerp(0.55, 0.16, clamp(back * 1.3, 0, 1)) + spread(0.18),
      droop: 1.2,
      curl: 0.25,
    });
  }
  for (let i = 0; i < 1000; i++) {
    const root = toSkin(vec(spread(0.27), lerp(0.24, 0.8, random()), 1.1), vec(0, 0, -1));
    if (!touchesSkin(root)) continue;
    const normal = skinNormal(root);
    hair.grow({
      root,
      direction: vec(root.x * 1.5 + spread(0.2), -0.75, 0.5),
      outward: normal,
      length: 0.16 + random() * 0.12,
      width: 0.05,
      steps: 4,
      shade: lerp(0.12, 0.5, (root.y - 0.24) / 0.56) + spread(0.18),
      droop: 0.9,
      curl: 0.3,
    });
  }
  const tip = TAIL.getPoint(1);
  const forward = TAIL.getTangent(1);
  for (let i = 0; i < 90; i++) {
    hair.grow({
      root: tip.clone().add(vec(spread(0.015), spread(0.012), spread(0.02))),
      direction: forward.clone().add(vec(spread(0.4), 0.05 + spread(0.2), spread(0.3))),
      outward: vec(0, 1, 0),
      length: 0.11 + random() * 0.07,
      width: 0.022,
      shade: 0.05 + random() * 0.15,
      droop: 0.4,
    });
  }
  return hair;
}

/* -------------------------------------------------------------- saving */
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('lion');
const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);

function save(name, { position, normal, uv, tint, index }) {
  const used = new Map(); // drop the points no triangle uses any more
  const order = [];
  const packed = Uint32Array.from(index, (i) => {
    if (!used.has(i)) {
      used.set(i, order.length);
      order.push(i);
    }
    return used.get(i);
  });
  const pick = (array, size) => Float32Array.from(order.flatMap((i) => Array.from({ length: size }, (_, c) => array[i * size + c])));
  const primitive = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial(name))
    .setIndices(accessor('SCALAR', order.length > 65535 ? packed : Uint16Array.from(packed)))
    .setAttribute('POSITION', accessor('VEC3', pick(position, 3)))
    .setAttribute('NORMAL', accessor('VEC3', pick(normal, 3)));
  if (uv) primitive.setAttribute('TEXCOORD_0', accessor('VEC2', pick(uv, 2)));
  if (tint) primitive.setAttribute('TEXCOORD_1', accessor('VEC2', pick(tint, 2)));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)));
  console.log(name, packed.length / 3, 'triangles');
}

const head = await readHead();
save('head', head);
save('body', buildBody());
save('headMane', growHeadMane(head));
save('mane', growBodyMane());
await new NodeIO().write(path.join(OUT, 'lion.glb'), doc);
