import * as THREE from 'three';
import { Character } from '../characters/Character.js';
import { COATS } from '../characters/horseLook.js';
import { Horse } from '../game/Horse.js';
import { CrowdMesh, FRAMES, addHorse, addPerson } from './crowdMesh.js';

/** Metres that one walk cycle of a person covers, for each second of its animation. */
const WALKING_REACH = 1.16;
const CLIMBING_REACH = 1.43;
const RIDING_SPEED = { march: 1.2, climb: 2.1 };
const TIME_STEP = 1 / 60;

/* ------------------------------------------------ what they carry */

function slungRifle(crowd, { back }, height) {
  crowd.addLoad(new THREE.CylinderGeometry(0.014, 0.02, 1.15, 5), 0x3b2415, back, { x: 0.02, y: height * 0.72, z: -0.19, tiltZ: 0.62 });
  crowd.addLoad(new THREE.BoxGeometry(0.035, 0.3, 0.06), 0x4a2d19, back, { x: 0.31, y: height * 0.72 - 0.4, z: -0.19, tiltZ: 0.62 });
}

function spear(crowd, { back }, height) {
  crowd.addLoad(new THREE.CylinderGeometry(0.012, 0.013, 2.3, 5), 0x3a2414, back, { x: -0.23, y: height * 0.75, z: 0.1, tiltX: 0.1 });
  crowd.addLoad(new THREE.ConeGeometry(0.036, 0.3, 4), 0xb4b8bc, back, { x: -0.23, y: height * 0.75 + 1.29, z: 0.23, tiltX: 0.1 });
}

function spearAndShield(crowd, bones, height) {
  spear(crowd, bones, height);
  crowd.addLoad(new THREE.CylinderGeometry(0.27, 0.29, 0.05, 14), 0x3f2417, bones.back, {
    x: 0.03,
    y: height * 0.7,
    z: -0.24,
    tiltX: Math.PI / 2,
  });
}

/** A round shape turned on a wheel, from [radius, height] pairs. */
const turned = (outline) =>
  new THREE.LatheGeometry(
    outline.map(([radius, height]) => new THREE.Vector2(radius, height)),
    14,
  );

/** Bread for the road, in a woven basket with a pointed lid, carried on the head. */
function breadBasket(crowd, { head }, height) {
  const onHead = { x: 0, y: height + 0.015, z: 0.01 };
  crowd.addLoad(new THREE.TorusGeometry(0.075, 0.025, 6, 14), 0xe6d8b8, head, { ...onHead, tiltX: Math.PI / 2 });
  const basket = turned([
    [0.001, 0.02],
    [0.13, 0.02],
    [0.23, 0.1],
    [0.25, 0.19],
  ]);
  const band = turned([
    [0.252, 0.17],
    [0.262, 0.2],
    [0.252, 0.23],
  ]);
  const lid = turned([
    [0.25, 0.22],
    [0.17, 0.33],
    [0.05, 0.42],
    [0.001, 0.47],
  ]);
  crowd.addLoad(basket, 0xb98a48, head, onHead);
  crowd.addLoad(band, 0x8e1b16, head, onHead);
  crowd.addLoad(lid, 0xcaa05a, head, onHead);
}

/** The big clay water jar, tied on the back with a cloth. */
function waterJar(crowd, { back }, height) {
  const onBack = { x: 0, y: height * 0.6, z: -0.29, tiltX: -0.22 };
  const jar = turned([
    [0.001, -0.2],
    [0.13, -0.15],
    [0.2, 0],
    [0.17, 0.13],
    [0.07, 0.22],
    [0.065, 0.3],
    [0.095, 0.33],
  ]);
  crowd.addLoad(jar, 0x5e2f1c, back, onBack);
  crowd.addLoad(new THREE.TorusGeometry(0.195, 0.022, 6, 18), 0xe6d8b8, back, { ...onBack, tiltX: Math.PI / 2 - 0.22 });
}

/* ------------------------------------------------ the kinds of marchers */

/** A person on foot. */
function onFoot(kind, load) {
  return async (climbing) => {
    const person = await Character.create(kind);
    person.play('walk', 0);
    const { duration } = person.current.getClip();
    const nowhere = new THREE.Vector3();
    return {
      stride: duration * (climbing ? CLIMBING_REACH : WALKING_REACH),
      build(isFar) {
        const crowd = new CrowdMesh();
        load(crowd, addPerson(crowd, person, isFar), person.height);
        return crowd;
      },
      pose(frame) {
        person.mixer.setTime((duration * frame) / FRAMES);
        person.root.updateMatrixWorld(true);
        return nowhere;
      },
    };
  };
}

/** Just enough of a game for one horse to walk over flat, empty ground. */
function emptyGround() {
  const silent = { burst() {}, land() {}, step() {} };
  return {
    scene: new THREE.Scene(),
    terrain: { height: () => 0, normal: () => ({ x: 0, y: 1, z: 0 }) },
    collision: { resolve() {}, blocked: () => false },
    camera: { position: new THREE.Vector3(0, 0, -1e4) },
    fx: { dust() {} },
    audio: silent,
    npcColliders: [],
    player: null,
  };
}

/** A warrior in the saddle of the game's own horse. `step(dt, speed)` lets them ride. */
export async function saddledRider() {
  const game = emptyGround();
  const person = await Character.create('warrior');
  const horse = await Horse.create(game, { name: '', x: 0, z: 0, coat: COATS.bay, master: { isNpc: true } });
  const seated = { ch: person, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, isNpc: true, free() {} };
  horse.mount(seated, true);
  person.mixer.timeScale = 0;
  const step = (dt, speed) => {
    horse.move(dt, 0, speed);
    horse.pose(dt);
    horse.seat(dt);
  };
  return { person, horse, step };
}

/** A rider at a walk. We keep one stride. */
async function rider(climbing) {
  const { person, horse, step: ride } = await saddledRider();
  const speed = climbing ? RIDING_SPEED.climb : RIDING_SPEED.march;
  const step = (dt) => ride(dt, speed);
  for (let time = 0; time < 3; time += TIME_STEP) step(TIME_STEP); // until the walk is steady

  const start = { cycle: 0, z: 0 };
  const walkOneStride = (frame) => {
    if (frame === 0) Object.assign(start, { cycle: horse.cyc, z: horse.pos.z });
    while (horse.cyc < start.cycle + frame / FRAMES) step(TIME_STEP / 4);
    horse.root.updateMatrixWorld(true);
    person.root.updateMatrixWorld(true);
    return new THREE.Vector3(0, 0, horse.pos.z);
  };
  for (let frame = 0; frame <= FRAMES; frame++) walkOneStride(frame);
  return {
    stride: horse.pos.z - start.z,
    build(isFar) {
      const crowd = new CrowdMesh();
      addHorse(crowd, horse.root, isFar);
      spearAndShield(crowd, addPerson(crowd, person, isFar), person.height);
      return crowd;
    },
    pose: walkOneStride,
  };
}

/** The side of the provisions file on which they walk. */
const LEFT = -1;
const RIGHT = 1;

/**
 * Who marches. `share` is the part of the army on the road north, `climbing` the part that storms Amba Alagi:
 * there the women with the food and water stay behind the lines.
 */
export const MARCHERS = [
  { create: onFoot('fighter', slungRifle), share: 0.32, climbing: 0.38 },
  { create: onFoot('guard', spear), share: 0.18, climbing: 0.24 },
  { create: onFoot('youth', slungRifle), share: 0.14, climbing: 0.18 },
  { create: onFoot('warrior', spearAndShield), share: 0.1, climbing: 0.12 },
  { create: rider, share: 0.14, climbing: 0.08, mounted: true },
  { create: onFoot('woman', breadBasket), share: 0.07, climbing: 0, provisions: LEFT },
  { create: onFoot('woman', waterJar), share: 0.05, climbing: 0, provisions: RIGHT },
];
