// Gives an existing body a face of its own, for the great people of the story.
// Usage: node tools/build-faces.mjs <raw-dir> <models-dir>
// Input : <raw-dir>/base.obj and the *.target files of MakeHuman (CC0), all in one folder; <models-dir>/fighter.glb and woman.glb.
// Output: <models-dir>/menelik.glb, taytu.glb and tewodros.glb.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { Strands, random, spread, surfaceSampler } from './strands.mjs';

const [, , SOURCE, MODELS] = process.argv;
const { clamp, smoothstep } = THREE.MathUtils;
const METRES = 0.1; // MakeHuman counts in decimetres

/** The same change on both sides of the face. */
const both = (shapes) =>
  Object.fromEntries(Object.entries(shapes).flatMap(([name, v]) => ['l', 'r'].map((side) => [`${side}-${name}`, v])));

/** `age` moves the face toward an older one; `shapes` are MakeHuman targets with their strength. A negative strength undoes one. */
const PEOPLE = {
  // After a painted portrait: a broad, weathered face, heavy brows, full cheeks and a grey beard.
  menelik: {
    body: 'fighter',
    scale: 1,
    sex: 'male',
    age: 0.55,
    drop: ['turban', 'netela', 'belt'],
    beard: { cards: 5200, length: 0.03, shade: [0.2, 0.9] },
    shapes: {
      'head-square': 0.25,
      'head-oval': -0.3,
      'head-fat-incr': 0.45,
      'head-scale-horiz-incr': 0.3,
      'chin-triangle': -0.4,
      'chin-width-incr': 0.35,
      'nose-hump-incr': -0.5,
      'nose-width1-incr': 0.35,
      'nose-width2-incr': 0.6,
      'nose-width3-incr': 0.75,
      'nose-flaring-incr': 0.5,
      'nose-volume-incr': 0.4,
      'nose-point-width-incr': 0.4,
      'eyebrows-trans-down': 0.35,
      'eyebrows-trans-forward': 0.55,
      'eyebrows-angle-down': 0.2,
      'mouth-lowerlip-volume-incr': 0.5,
      'mouth-scale-horiz-incr': 0.2,
      ...both({ 'eye-bag-incr': 0.8, 'eye-bag-out': 0.4, 'eye-eyefold-down': 0.35, 'eye-scale-incr': -0.15, 'cheek-volume-incr': 0.45 }),
    },
  },
  // After a tinted photograph: a round face, high forehead, full cheeks and lips, calm eyes.
  taytu: {
    body: 'woman',
    scale: 0.98,
    sex: 'female',
    age: 0.12,
    drop: ['turban', 'netela', 'hair'],
    shapes: {
      'head-round': 0.45,
      'head-oval': -0.2,
      'head-fat-incr': 0.45,
      'forehead-scale-vert-incr': 0.45,
      'forehead-nubian-incr': 0.35,
      'nose-width2-incr': 0.3,
      'nose-width3-incr': 0.4,
      'nose-point-width-incr': 0.3,
      'nose-scale-vert-decr': 0.2,
      'mouth-upperlip-volume-incr': 0.35,
      'mouth-lowerlip-volume-incr': 0.35,
      'mouth-angles-up': 0.4,
      'mouth-scale-horiz-incr': 0.15,
      'chin-height-decr': 0.25,
      'neck-scale-vert-incr': 0.2,
      ...both({ 'cheek-volume-incr': 0.5, 'cheek-bones-incr': -0.2, 'eye-corner2-up': 0.35, 'eye-height2-incr': 0.2 }),
    },
  },
  // After engravings and written descriptions: lean, with a high forehead, an arched nose and burning eyes.
  tewodros: {
    body: 'fighter',
    scale: 1,
    sex: 'male',
    age: 0.22,
    drop: ['turban', 'belt'],
    beard: { cards: 2600, length: 0.013, shade: [0, 0.3] },
    shapes: {
      'head-fat-decr': 0.35,
      'head-scale-vert-incr': 0.15,
      'forehead-scale-vert-incr': 0.4,
      'nose-hump-incr': 0.25,
      'nose-scale-vert-incr': 0.25,
      'nose-point-down': 0.25,
      'eyebrows-trans-down': 0.25,
      'eyebrows-trans-forward': 0.35,
      'chin-prominent-incr': 0.3,
      'chin-jaw-drop-incr': 0.15,
      ...both({ 'cheek-bones-incr': 0.4, 'eye-push2-in': 0.2, 'cheek-inner-decr': 0.25 }),
    },
  },
};

/* ------------------------------------------------------------- MakeHuman */

function readObj(file) {
  const vertices = [];
  const uvs = [];
  const groups = {};
  let group;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const [kind, ...rest] = line.trim().split(/\s+/);
    if (kind === 'v') vertices.push(rest.map(Number));
    else if (kind === 'vt') uvs.push(rest.map(Number));
    else if (kind === 'g') group = groups[rest[0]] ||= [];
    else if (kind === 'f') group.push(...rest.map((corner) => corner.split('/').map((n) => n - 1)));
  }
  return { vertices, uvs, groups };
}

const base = readObj(path.join(SOURCE, 'base.obj'));

const mean = (list) => list.reduce((sum, v) => sum.add(v), new THREE.Vector3()).divideScalar(list.length);
const eyePoints = (side) => [...new Set(base.groups[`helper-${side}-eye`].map(([point]) => point))];

/** The movement of every point of the base body, for one target file. */
function readTarget(name) {
  const lines = fs.readFileSync(path.join(SOURCE, `${name}.target`), 'utf8').split('\n');
  return lines.filter((line) => line && line[0] !== '#').map((line) => line.trim().split(/\s+/).map(Number));
}

function movements({ shapes, age, sex, scale }) {
  const moved = base.vertices.map(() => new THREE.Vector3());
  const add = (name, strength) => {
    for (const [i, x, y, z] of readTarget(name)) moved[i].addScaledVector(new THREE.Vector3(x, y, z), strength * scale * METRES);
  };
  for (const [name, strength] of Object.entries(shapes)) add(name, strength);
  const shaped = moved.map((v) => v.clone());
  add(`african-${sex}-old`, age);
  add(`african-${sex}-young`, -age);
  const aged = moved.map((v, i) => v.clone().sub(shaped[i]));
  const wholeHead = mean(
    eyePoints('l')
      .concat(eyePoints('r'))
      .map((i) => aged[i]),
  ); // an older body is also shorter, which we do not want
  for (const shift of aged) shift.sub(wholeHead);
  return { shaped, aged };
}

/* ------------------------------------------------------------- the model */

/** Finds the MakeHuman point that belongs to a place on the skin picture, or undefined when there is none. */
const pointNear = (() => {
  const CELLS = 2000;
  const TOLERANCE = 2e-5;
  const cells = new Map();
  const key = (u, v) => Math.floor(u * CELLS) * 10000 + Math.floor(v * CELLS);
  for (const [point, uv] of new Map(base.groups.body.map((corner) => [corner.join(), corner])).values()) {
    const [u, v] = base.uvs[uv];
    const place = { point, u, v: 1 - v };
    const cell = key(place.u, place.v);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push(place);
  }
  return (u, v) => {
    let best;
    let nearest = TOLERANCE;
    for (const du of [-1, 0, 1]) {
      for (const dv of [-1, 0, 1]) {
        for (const place of cells.get(key(u + du / CELLS, v + dv / CELLS)) || []) {
          const distance = Math.hypot(place.u - u, place.v - v);
          if (distance < nearest) [best, nearest] = [place.point, distance];
        }
      }
    }
    return best;
  };
})();

const semantic = (primitive, name) => primitive.getAttribute(name).getArray();

/** How much each vertex follows the head: 1 on the face, 0 on the chest. */
function headShare(primitive, headJoint) {
  const joints = semantic(primitive, 'JOINTS_0');
  const weights = semantic(primitive, 'WEIGHTS_0');
  return Array.from({ length: joints.length / 4 }, (_, i) =>
    [0, 1, 2, 3].reduce((sum, k) => sum + (joints[i * 4 + k] === headJoint ? weights[i * 4 + k] : 0), 0),
  );
}

function smoothNormals(position, index) {
  const keyOf = (i) => [0, 1, 2].map((k) => position[i * 3 + k].toFixed(5)).join();
  const sums = new Map();
  const at = (i) => new THREE.Vector3().fromArray(position, i * 3);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [at(index[i]), at(index[i + 1]), at(index[i + 2])];
    const normal = b.sub(a).cross(c.sub(a));
    for (let k = 0; k < 3; k++) {
      const key = keyOf(index[i + k]);
      if (!sums.has(key)) sums.set(key, new THREE.Vector3());
      sums.get(key).add(normal);
    }
  }
  return (i) => (sums.get(keyOf(i)) || new THREE.Vector3(0, 0, 1)).clone().normalize();
}

/** Moves the points of the skin, and returns how far each point near the face has gone. */
function reshapeSkin(primitive, moves, headJoint) {
  const position = semantic(primitive, 'POSITION').slice();
  const uv = semantic(primitive, 'TEXCOORD_0');
  const share = headShare(primitive, headJoint);
  const guides = [];
  const lost = [];
  const shifts = Array.from(share, (_, i) => {
    const point = pointNear(uv[i * 2], uv[i * 2 + 1]);
    if (point === undefined) {
      lost.push(i);
      return new THREE.Vector3();
    }
    const shift = moves.aged[point].clone().multiplyScalar(smoothstep(share[i], 0.3, 1)); // only the face grows older
    shift.addScaledVector(moves.shaped[point], smoothstep(share[i], 0, 0.5));
    if (share[i] > 0.02) guides.push({ from: new THREE.Vector3().fromArray(position, i * 3), shift });
    return shift;
  });
  for (const i of lost) if (share[i] > 0.02) shifts[i] = shiftNearby(new THREE.Vector3().fromArray(position, i * 3), guides);
  shifts.forEach((shift, i) =>
    new THREE.Vector3()
      .fromArray(position, i * 3)
      .add(shift)
      .toArray(position, i * 3),
  );
  console.log('  skin points without a match:', lost.length, 'of', share.length);
  primitive.getAttribute('POSITION').setArray(position);

  const index = primitive.getIndices().getArray();
  const normalAt = smoothNormals(position, index);
  const normal = semantic(primitive, 'NORMAL').slice();
  for (let i = 0; i < share.length; i++) if (share[i] > 0.02) normalAt(i).toArray(normal, i * 3);
  primitive.getAttribute('NORMAL').setArray(normal);
  return { guides, surface: { position, normal, index } };
}

/** The movement of the skin around a point: near neighbours count most. */
function shiftNearby(point, guides) {
  const shift = new THREE.Vector3();
  let total = 0;
  for (const guide of guides) {
    const distance = guide.from.distanceToSquared(point);
    if (distance > 0.0009) continue;
    const weight = 1 / (distance + 1e-7) ** 1.5;
    shift.addScaledVector(guide.shift, weight);
    total += weight;
  }
  return total ? shift.divideScalar(total) : shift;
}

/** Everything that sits on the skin goes along with the skin next to it. */
function followSkin(primitive, guides, share) {
  const position = semantic(primitive, 'POSITION').slice();
  for (let i = 0; i < position.length / 3; i++) {
    if (share[i] < 0.02) continue;
    const point = new THREE.Vector3().fromArray(position, i * 3);
    point.add(shiftNearby(point, guides)).toArray(position, i * 3);
  }
  primitive.getAttribute('POSITION').setArray(position);
}

/** Eyeballs stay round: each one only moves and changes size. */
function moveEyes(primitive, moves) {
  const position = semantic(primitive, 'POSITION').slice();
  for (const side of ['l', 'r']) {
    const points = eyePoints(side);
    const places = points.map((i) => new THREE.Vector3(...base.vertices[i]).multiplyScalar(METRES));
    const shifts = points.map((i) => moves.shaped[i].clone().add(moves.aged[i]));
    const middle = mean(places);
    const shift = mean(shifts);
    let stretch = 0;
    let size = 0;
    places.forEach((place, i) => {
      const arm = place.clone().sub(middle);
      stretch += shifts[i].clone().sub(shift).dot(arm);
      size += arm.lengthSq();
    });
    const mine = Array.from({ length: position.length / 3 }, (_, i) => i).filter((i) => position[i * 3] > 0 === (side === 'l'));
    const centre = mean(mine.map((i) => new THREE.Vector3().fromArray(position, i * 3)));
    for (const i of mine) {
      const point = new THREE.Vector3().fromArray(position, i * 3);
      point
        .sub(centre)
        .multiplyScalar(1 + stretch / size)
        .add(centre)
        .add(shift)
        .toArray(position, i * 3);
    }
  }
  primitive.getAttribute('POSITION').setArray(position);
}

/** Real whiskers instead of painted ones, growing where the body already has a beard. */
function growBeard(doc, beardMesh, { cards, length, shade }, headJoint) {
  const [primitive] = beardMesh.listPrimitives();
  const surface = {
    position: semantic(primitive, 'POSITION'),
    normal: semantic(primitive, 'NORMAL'),
    index: primitive.getIndices().getArray(),
  };
  const density = semantic(primitive, 'TEXCOORD_0');
  const sample = surfaceSampler(surface);
  const hair = new Strands();
  const low = primitive.getAttribute('POSITION').getMin([])[1];
  const high = primitive.getAttribute('POSITION').getMax([])[1];
  for (let i = 0; i < cards; i++) {
    const { point, normal, corners, weights } = sample();
    const thick = corners.reduce((sum, corner, k) => sum + density[corner * 2] * weights[k], 0);
    if (thick < random() * 0.7) continue;
    const down = 1 - clamp((point.y - low) / (high - low), 0, 1); // longest under the chin
    const direction = normal
      .clone()
      .multiplyScalar(0.55)
      .add(new THREE.Vector3(spread(0.35), -0.75, 0.15));
    hair.grow({
      root: point.addScaledVector(normal, -0.001),
      direction,
      outward: normal,
      length: length * (0.3 + 0.9 * down * down) * (0.7 + random() * 0.6),
      width: 0.0055,
      shade: THREE.MathUtils.lerp(shade[0], shade[1], random()),
      droop: 0.8,
      curl: 0.5,
      steps: 4,
    });
  }
  const buffer = doc.getRoot().listBuffers()[0];
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const count = hair.position.length / 3;
  const joints = new Uint8Array(count * 4);
  const weights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    joints[i * 4] = headJoint;
    weights[i * 4] = 1;
  }
  const whiskers = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial('whiskers'))
    .setIndices(accessor('SCALAR', Uint16Array.from(hair.index)))
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(hair.position)))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(hair.normal)))
    .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(hair.uv)))
    .setAttribute('TEXCOORD_1', accessor('VEC2', new Float32Array(hair.tint)))
    .setAttribute('JOINTS_0', accessor('VEC4', joints))
    .setAttribute('WEIGHTS_0', accessor('VEC4', weights));
  return doc.createMesh('whiskers').addPrimitive(whiskers);
}

/* ------------------------------------------------------------- building */

for (const [name, person] of Object.entries(PEOPLE)) {
  console.log(name);
  const doc = await new NodeIO().read(path.join(MODELS, `${person.body}.glb`));
  const nodes = doc.getRoot().listNodes();
  const parts = new Map(nodes.filter((node) => node.getMesh()).map((node) => [node.getMesh().getName(), node]));
  const skin = parts.get('skin').getSkin();
  const headJoint = skin.listJoints().findIndex((joint) => joint.getName() === 'Head');
  for (const part of person.drop) parts.get(part)?.dispose();

  const moves = movements(person);
  const primitiveOf = (part) => parts.get(part).getMesh().listPrimitives()[0];
  const { guides } = reshapeSkin(primitiveOf('skin'), moves, headJoint);
  moveEyes(primitiveOf('eyes'), moves);
  for (const part of ['beard', 'teeth', 'brows', 'lashes']) {
    if (parts.has(part)) followSkin(primitiveOf(part), guides, headShare(primitiveOf(part), headJoint));
  }
  if (person.beard) {
    const beard = parts.get('beard');
    const whiskers = doc
      .createNode('whiskers')
      .setMesh(growBeard(doc, beard.getMesh(), person.beard, headJoint))
      .setSkin(skin);
    (beard.getParentNode() || doc.getRoot().listScenes()[0]).addChild(whiskers);
  }
  parts.get('beard')?.dispose(); // the whiskers replace it
  await removeUnused(doc);
  const file = path.join(MODELS, `${name}.glb`);
  await new NodeIO().write(file, doc);
  console.log('  ', Math.round(fs.statSync(file).size / 1024), 'kB');
}

async function removeUnused(doc) {
  const { prune } = await import('@gltf-transform/functions');
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }));
}
