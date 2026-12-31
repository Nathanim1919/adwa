import * as THREE from 'three';
import { Character } from '../characters/Character.js';
import { hold } from '../characters/gear.js';
import { wearItalianKit } from '../characters/italianKit.js';
import { RifleHold, aimBone } from '../characters/RifleHold.js';
import { CrowdMesh, FINE_HEAD, addHorse, addPerson } from './crowdMesh.js';
import { saddledRider } from './marchers.js';

/**
 * The soldiers of a battle, ready for the graphics card: every kind has one small body and a list of baked moves.
 * What they decide to do is in game/Battlefield.js.
 */

const NOWHERE = new THREE.Vector3();
const TIME_STEP = 1 / 60;

/**
 * The moves of people on foot. `reach` is the metres one cycle covers; other moves last `seconds`.
 * `part` is the piece of the animation that is used. `gun` is how a rifle is held (see RifleHold).
 */
const MOVES = {
  stand: { clip: 'swordIdle', frames: 6, seconds: 1.8, loops: true, gun: 'ready' },
  walk: { clip: 'walk', frames: 10, reach: 1.45, loops: true, gun: 'port' },
  run: { clip: 'jog', frames: 12, reach: 3.1, loops: true, gun: 'port' },
  charge: { clip: 'sprint', frames: 12, reach: 4.4, loops: true, gun: 'ready' },
  aim: { clip: 'idle', frames: 3, seconds: 2, loops: true, gun: 'aim' },
  fire: { clip: 'idle', frames: 5, seconds: 0.4, gun: 'aim', kick: true },
  reload: { clip: 'swordIdle', frames: 10, seconds: 1.6, loops: true, gun: 'ready', works: true },
  cut: { clip: 'atkA', frames: 11, seconds: 0.72, gun: 'ready', thrust: true },
  chop: { clip: 'heavy', frames: 12, seconds: 0.95, part: [0.05, 0.6], gun: 'ready', thrust: true },
  guard: { clip: 'block', frames: 5, seconds: 0.4, part: [0, 0.4], gun: 'port' },
  hurt: { clip: 'hitHead', frames: 7, seconds: 0.6, gun: 'port' },
  thrown: { clip: 'knockback', frames: 13, seconds: 1.05, gun: 'port' },
  fall: { clip: 'fall', frames: 13, seconds: 1.25, gun: 'port' },
  cheer: { clip: 'cheer', frames: 10, seconds: 1.5, loops: true, gun: 'port' },
};
const RIDER_MOVES = {
  stand: { speed: 0, frames: 4, seconds: 2, loops: true },
  walk: { speed: 1.6, frames: 12, loops: true },
  charge: { speed: 8.5, frames: 14, loops: true, sword: true },
};

/* ------------------------------------------------ simple weapons, because hundreds are drawn */

const part = (geometry, color, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(x, y, z);
  return mesh;
};
const group = (...parts) => new THREE.Group().add(...parts);

/** Along +Y from the trigger, like the detailed rifle in gear.js. */
function simpleRifle({ bayonet = false } = {}) {
  const rifle = group(
    part(new THREE.CylinderGeometry(0.018, 0.034, 0.36, 5), 0x4a2d19, 0, -0.2, -0.02),
    part(new THREE.CylinderGeometry(0.014, 0.019, 0.66, 5), 0x3b2415, 0, 0.3, 0),
    part(new THREE.CylinderGeometry(0.009, 0.011, 0.84, 5), 0x3c3d40, 0, 0.47, 0.018),
  );
  if (bayonet) rifle.add(part(new THREE.CylinderGeometry(0.002, 0.011, 0.44, 4), 0xc4c8cc, 0, 1.08, 0));
  rifle.userData = { muzzle: 0.9 };
  return rifle;
}

function simpleSpear() {
  const spear = group(
    part(new THREE.CylinderGeometry(0.013, 0.014, 2, 5), 0x3a2414, 0, 0.15, 0),
    part(new THREE.ConeGeometry(0.036, 0.32, 4), 0xb4b8bc, 0, 1.3, 0),
  );
  spear.userData = { muzzle: 1.4 };
  return spear;
}

/** The curved shotel, from the fist upward. */
function simpleShotel() {
  const sword = group(part(new THREE.CylinderGeometry(0.016, 0.016, 0.15, 5), 0x2c1b10));
  const pieces = 6;
  for (let i = 0; i < pieces; i++) {
    const bend = (i / (pieces - 1)) * 1.25;
    const blade = part(new THREE.BoxGeometry(0.007, 0.16, 0.036 - i * 0.004), 0xc9ced2);
    blade.position.set(0, 0.14 + 0.62 * Math.sin(bend * 0.92) + 0.02, 0.4 * (1 - Math.cos(bend)));
    blade.rotation.x = bend * 0.9;
    sword.add(blade);
  }
  return sword;
}

function simpleShield() {
  const shield = group(part(new THREE.CylinderGeometry(0.24, 0.28, 0.05, 12), 0x3f2417), part(new THREE.SphereGeometry(0.07, 7, 5), 0xb98d3a));
  for (const mesh of shield.children) mesh.rotation.x = Math.PI / 2;
  shield.children[1].position.z = 0.03;
  return group(shield);
}

function sunHelmet(person) {
  const h = person.height;
  const dome = part(new THREE.SphereGeometry(0.066 * h, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xe2d8bd, 0, 0.066 * h, 0.004 * h);
  dome.scale.set(1, 1.35, 1.18);
  const brim = part(new THREE.CylinderGeometry(0.068 * h, 0.092 * h, 0.012 * h, 14), 0xd3c8aa, 0, 0.066 * h, 0.004 * h);
  brim.scale.z = 1.2;
  return person.attach('Head', group(dome, brim));
}

/* ------------------------------------------------ people on foot */

/** Puts one person into any frame of any move. */
class Poser {
  constructor(person, longWeapon) {
    this.person = person;
    this.arms = longWeapon && new RifleHold(new THREE.Scene(), person, longWeapon);
    this.rows = Object.entries(MOVES).flatMap(([name, move]) => Array.from({ length: move.frames }, (_, i) => ({ name, move, i })));
  }

  pose = (frame) => {
    const { person, arms } = this;
    const { move, i } = this.rows[frame];
    const share = i / (move.loops ? move.frames : move.frames - 1);
    const [from, to] = move.part ?? [0, 1];
    if (this.clip !== move.clip) {
      person.mixer.stopAllAction();
      person.current = null;
      person.play(move.clip, 0);
      this.clip = move.clip;
    }
    const { duration } = person.current.getClip();
    person.mixer.setTime(duration * Math.min(0.995, from + (to - from) * share));
    person.root.updateMatrixWorld(true);
    if (arms) this.holdLongWeapon(move, share);
    person.root.updateMatrixWorld(true);
    return NOWHERE;
  };

  holdLongWeapon(move, share) {
    const { arms, person } = this;
    arms.first = true;
    arms.kick = move.kick ? 1 - share : 0;
    arms.thrust = move.thrust ? Math.sin(Math.min(1, share * 1.15) * Math.PI) ** 0.7 || 0 : 0;
    arms.work = move.works ? (share * Math.PI) / 7 + 0.01 : 0;
    const target = new THREE.Vector3(0, person.height * 0.84, 20);
    arms.update(0, 0, move.gun, target, () => 0);
    arms.gun.updateMatrixWorld(true);
  }
}

/** The painted skin is read while the small body is built, so its picture must have arrived. */
async function skinOf(person) {
  let picture = null;
  person.model.traverse((mesh) => {
    if (mesh.name === 'skin') picture = mesh.material.map;
  });
  while (!picture.image?.width) await new Promise((done) => setTimeout(done, 30));
}

/** @param dress puts hats and weapons on the person; returns [tools, long weapon for both hands or null] */
function onFoot(kind, dress) {
  return async () => {
    const person = await Character.create(kind);
    await skinOf(person);
    const [tools, longWeapon] = dress(person);
    const poser = new Poser(person, longWeapon);
    poser.pose(0);
    return {
      height: person.height,
      moves: MOVES,
      pose: poser.pose,
      build(isFar) {
        const crowd = new CrowdMesh();
        addPerson(crowd, person, isFar, isFar ? undefined : FINE_HEAD);
        for (const tool of longWeapon ? [...tools, longWeapon] : tools) crowd.addTool(tool);
        return crowd;
      },
    };
  };
}

const withRifle = (person) => [[], simpleRifle()];
const asItalian = (kit) => (person) => [[sunHelmet(person), ...wearItalianKit(person, { ...kit, sides: 5 })], simpleRifle({ bayonet: true })];
const withSpear = () => [[], simpleSpear()];
const withSwordAndShield = (person) => [[hold(person, simpleShotel()), hold(person, simpleShield(), 'l')], null];

/* ------------------------------------------------ the cavalry */

/** A horse at a stand, a walk and a gallop, with or without its rider. */
function mounted({ hasRider }) {
  return async () => {
    const { person, horse, step } = await saddledRider();
    const sword = hold(person, simpleShotel());
    const rows = [];
    for (const [name, move] of Object.entries(RIDER_MOVES)) for (let i = 0; i < move.frames; i++) rows.push({ name, move, i });
    const start = { cycle: 0, z: 0 };
    const moves = Object.fromEntries(Object.entries(RIDER_MOVES).map(([name, move]) => [name, { ...move }]));

    const raiseSword = () => {
      aimBone(person, 'upperarm_r', 'lowerarm_r', new THREE.Vector3(-0.5, 0.75, 0.25));
      aimBone(person, 'lowerarm_r', 'hand_r', new THREE.Vector3(-0.12, 0.95, -0.12));
    };
    const pose = (frame) => {
      const { move, name, i } = rows[frame];
      if (i === 0) {
        for (let time = 0; time < 2.5; time += TIME_STEP) step(TIME_STEP, move.speed); // until the gait is steady
        Object.assign(start, { cycle: horse.cyc, z: horse.pos.z });
      }
      if (move.speed) while (horse.cyc < start.cycle + i / move.frames) step(TIME_STEP / 4, move.speed);
      else if (i) step(move.seconds / move.frames, 0);
      if (move.speed && i === move.frames - 1) moves[name].reach = ((horse.pos.z - start.z) * move.frames) / i;
      horse.root.updateMatrixWorld(true);
      person.root.updateMatrixWorld(true);
      if (move.sword && hasRider) raiseSword();
      person.root.updateMatrixWorld(true);
      return new THREE.Vector3(0, 0, horse.pos.z);
    };
    for (let frame = 0; frame < rows.length; frame++) pose(frame);
    return {
      height: person.height,
      moves,
      pose,
      build(isFar) {
        const crowd = new CrowdMesh();
        addHorse(crowd, horse.root, isFar);
        if (hasRider) {
          addPerson(crowd, person, isFar);
          crowd.addTool(sword);
        }
        return crowd;
      },
    };
  };
}

/* ------------------------------------------------ who fights */

export const ETHIOPIAN = 'ethiopian';
export const ITALIAN = 'italian';

/** `share` is the part of that army. `shoots` and `mounted` decide how a kind fights. */
export const SOLDIER_KINDS = {
  rifleman: { side: ETHIOPIAN, share: 0.32, shoots: true, create: onFoot('fighter', withRifle) },
  youngRifleman: { side: ETHIOPIAN, share: 0.12, shoots: true, create: onFoot('youth', withRifle) },
  spearman: { side: ETHIOPIAN, share: 0.2, create: onFoot('guard', withSpear) },
  swordsman: { side: ETHIOPIAN, share: 0.2, create: onFoot('warrior', withSwordAndShield) },
  rider: { side: ETHIOPIAN, share: 0.16, mounted: true, create: mounted({ hasRider: true }) },
  infantryman: { side: ITALIAN, share: 0.65, shoots: true, create: onFoot('soldato', asItalian()) },
  bersagliere: { side: ITALIAN, share: 0.35, shoots: true, create: onFoot('soldato', asItalian({ bersagliere: true })) },
  looseHorse: { side: null, share: 0, mounted: true, create: mounted({ hasRider: false }) },
};
