import * as THREE from 'three';
import { fbm, rng } from '../../core/noise.js';
import { WHEEL_RADIUS, createGunWagon } from './gun.js';
import { createSpear, leanOnSpear } from './kingship.js';
import { Gang, ROPE_HEIGHT, ROPE_SIDE, pullRope, working } from './labour.js';
import { createLand, rubbleGeometry } from './landscape.js';
import { Mason, weatheredStone } from './masonry.js';
import { HOURS, place } from './staging.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;

/* The road climbs toward -z. A wall of rock stands on its left, and on its right the mountain falls away. */
const SLOPE = 0.27; // one in four; an eyewitness wrote one in three
const ROAD = { left: -3.6, right: 3.7 };
const ABYSS = 34; // metres below the road

const HEAVE_SECONDS = 1.9;
const STEP = 0.5; // metres that the gun moves in each heave
const GUN_AT = 9;
const FIRST_ROW = 3.1; // metres ahead of the gun
const ROW_SPACING = 1.05;
const ROPES = [-0.95, 0.95];
const ROPE_LENGTH = 27;

const ROCK = { x: 4.1, z: -1.5, height: 1.5 };
const CARRYING = { x: -2.5, from: 1.5, to: 6.6, speed: 0.55 };

/* The lines of the story at which the king moves. */
const STONES_LINE = 1;
const SILENCE_LINE = 2;
const SILENCE_AFTER = 3.4; // seconds into that line

/** The mortar Sebastopol on its way up to Maqdala, March 1868. */
export class Sebastopol {
  static async create(players, dust, crowded, lights, king) {
    const picture = new Sebastopol(players, dust, king, crowded);
    const gang = (kind, side) => {
      const people = picture.otherSlots.filter((slot) => slot.side === side).map((slot) => ({ slot }));
      return Gang.create(picture.group, kind, people, {
        pull: working('idle', (person, phase) => pullRope(person, phase, side)),
        rest: working('idle', (person) => pullRope(person, 0, side, 0)),
      });
    };
    picture.gangs = await Promise.all([gang('fighter', 1), gang('youth', -1)]);
    return picture;
  }

  constructor(players, dust, king, crowded) {
    Object.assign(this, { players, dust, king });
    this.hasGround = true;
    this.light = HOURS.golden;
    this.group = new THREE.Group();
    this.wagon = createGunWagon();
    this.wagon.rotation.x = Math.atan(SLOPE);
    this.ropes = ROPES.map(() => createDrawRope());
    this.spear = createSpear();
    this.burden = createBurden();
    this.group.add(createMountain(), createStones(), this.wagon, ...this.ropes, this.spear, this.burden);

    const rows = crowded ? 23 : 12;
    const slots = [];
    for (let row = 0; row < rows; row++) for (const rope of ROPES) for (const side of [-1, 1]) slots.push({ row, rope, side });
    /* the troupe pulls where the camera is near; the gangs do the rest */
    this.heroSlots = slots.splice(0, players.length);
    this.otherSlots = slots;
  }

  begin() {
    Object.assign(this, { heaves: 0, resting: 0, raised: 0, line: 0, sinceLine: 0, dustDue: 0 });
    this.king.dress('soldier');
    this.players.forEach((player) => {
      place(player, 0, 0, 0, 0, 'idle');
      player.setMood({ browDown: 0.7, frown: 0.3 });
    });
    this.standOnTheRock();
    this.show('pull');
    this.update(0, 0);
  }

  turnTo(line) {
    this.line = line;
    this.sinceLine = 0;
    if (line === STONES_LINE) this.carryStone();
    if (line === SILENCE_LINE) this.standOnTheRock();
  }

  show(movement) {
    if (this.movement === movement) return;
    this.movement = movement;
    for (const gang of this.gangs) gang.show(movement);
  }

  standOnTheRock() {
    this.carrying = false;
    this.burden.visible = false;
    this.spear.visible = true;
    const { x, z, height } = ROCK;
    place(this.king, x, roadHeight(z) + height, z, -0.42, 'idle', 0.6);
    this.king.setMood({ browDown: 0.2 });
  }

  carryStone() {
    this.carrying = true;
    this.burden.visible = true;
    this.spear.visible = false;
    const { x, from } = CARRYING;
    place(this.king, x, roadHeight(from), from, 0, 'carryWalk', 0.55);
    this.king.setMood({ browDown: 0.45 });
  }

  update(time, dt) {
    this.sinceLine += dt;
    const silent = this.line >= SILENCE_LINE && this.sinceLine > SILENCE_AFTER;
    this.raised = clamp(this.raised + (this.line >= SILENCE_LINE && this.sinceLine > SILENCE_AFTER - 1.1 ? dt : -dt) * 1.3, 0, 1);
    const phase = this.heaves % 1;
    const goesOn = !silent || phase > 0.02; // the last heave is finished before everyone rests
    if (goesOn) this.heaves += dt / HEAVE_SECONDS;
    this.show(goesOn ? 'pull' : 'rest');
    this.haul(goesOn ? this.heaves % 1 : 0, goesOn, dt);
    if (this.carrying) this.moveBurden(dt);
    else leanOnSpear(this.king, this.spear, smoothstep(this.raised, 0, 1));
  }

  haul(phase, pulling, dt) {
    const travelled = (Math.floor(this.heaves + 1e-6) + smoothstep(phase, 0.06, 0.6)) * STEP;
    const gunZ = GUN_AT - travelled;
    this.wagon.position.set(0, roadHeight(gunZ), gunZ);
    for (const wheel of this.wagon.userData.wheels) wheel.rotation.x = -travelled / WHEEL_RADIUS;
    this.ropes.forEach((rope, i) => {
      const [from, to] = [gunZ - 1.5, gunZ - 1.5 - ROPE_LENGTH];
      rope.position.set(ROPES[i], roadHeight((from + to) / 2) + ROPE_HEIGHT, (from + to) / 2);
      rope.rotation.x = Math.atan(SLOPE) - Math.PI / 2;
    });
    const spot = ({ row, rope, side }) => {
      const z = gunZ - FIRST_ROW - row * ROW_SPACING - (side > 0 ? 0.35 : 0);
      return { x: rope - side * ROPE_SIDE, y: roadHeight(z), z };
    };
    this.players.forEach((player, i) => {
      const slot = this.heroSlots[i];
      const { x, y, z } = spot(slot);
      player.root.position.set(x, y, z);
      pullRope(player, phase, slot.side, pulling ? 1 : 0);
    });
    for (const gang of this.gangs) gang.update(({ slot }) => ({ ...spot(slot), yaw: 0, phase }));
    if (pulling && phase > 0.1 && phase < 0.55) this.raiseDust(gunZ, dt);
  }

  raiseDust(gunZ, dt) {
    for (this.dustDue += dt * 26; this.dustDue > 1; this.dustDue--) {
      const z = gunZ + 1.4 - Math.random() * (Math.random() < 0.5 ? 3 : 22);
      this.dust.dust((Math.random() - 0.5) * 3.4, roadHeight(z), z, 1, 0.8);
    }
  }

  moveBurden(dt) {
    const { root, bones } = this.king;
    const z = Math.min(CARRYING.to, root.position.z + CARRYING.speed * dt);
    if (z === CARRYING.to) this.king.play('idle', 0.3);
    root.position.set(CARRYING.x, roadHeight(z), z);
    root.updateMatrixWorld(true);
    if (z === CARRYING.to)
      this.burden.position.lerp(new THREE.Vector3(CARRYING.x - 0.5, roadHeight(z + 0.5) + 0.12, z + 0.5), Math.min(1, dt * 6));
    else {
      const [left, right] = [bones.hand_l, bones.hand_r].map((hand) => this.group.worldToLocal(hand.getWorldPosition(new THREE.Vector3())));
      this.burden.position.lerpVectors(left, right, 0.5);
      this.burden.position.y += 0.1;
      this.burden.position.z += 0.06;
    }
  }

  dispose() {
    for (const gang of this.gangs) gang.dispose();
  }
}

/* ------------------------------------------------------ the mountain */

const roadHeight = (z) => -SLOPE * z;

function createDrawRope() {
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, ROPE_LENGTH, 8),
    new THREE.MeshStandardMaterial({ color: 0x5b3d26, roughness: 0.85 }), // plaited leather
  );
  rope.castShadow = true;
  return rope;
}

function heightAt(x, z) {
  const road = roadHeight(clamp(z, -46, 40));
  const wander = (fbm(z * 0.11, 3) - 0.45) * 2.4;
  if (x < ROAD.left + wander) {
    const beside = ROAD.left + wander - x;
    const rough = fbm(x * 0.32, z * 0.32) * 2.6;
    const ledge = 5 + fbm(z * 0.09, 9) * 5;
    return (
      road +
      Math.min(beside * 3.4, ledge) +
      smoothstep(beside, 4, 9) * (6 + rough) +
      smoothstep(beside, 12, 40) * 9 +
      rough * Math.min(1, beside) * 0.5
    );
  }
  const edge = ROAD.right + 0.7 + wander * 0.4;
  if (x > edge) {
    const beside = x - edge;
    const fall = smoothstep(beside, 0, 10);
    const terraces = Math.sin(beside * 1.7 + fbm(z * 0.2, x * 0.2) * 5) * 0.7 * Math.min(1, beside);
    const valley = -ABYSS + fbm(x * 0.06, z * 0.06) * 9 + ambas(x, z);
    return lerp(road, valley, fall ** 0.75) + terraces;
  }
  return road + (fbm(x * 0.9, z * 0.9) - 0.45) * 0.09;
}

/** Flat-topped mountains beyond the valley. */
function ambas(x, z) {
  let height = 0;
  for (const [atX, atZ, radius, top] of [
    [50, -34, 12, 33],
    [62, 4, 11, 28],
    [44, 44, 10, 24],
    [30, -64, 10, 38],
    [66, 34, 8, 34],
  ]) {
    const away = Math.hypot(x - atX, z - atZ) + (fbm(x * 0.18, z * 0.18) - 0.45) * 7;
    height = Math.max(
      height,
      (1 - smoothstep(away, radius * 0.72, radius)) * top * 0.62 + (1 - smoothstep(away, radius, radius * 2)) * top * 0.38,
    );
  }
  return height;
}

const DUST = new THREE.Color(0xa98a62);
const BASALT = new THREE.Color(0x7a5b42);
const RED_BAND = new THREE.Color(0x8f5a3a);
const VALLEY_GREEN = new THREE.Color(0x6f7444);

function createMountain() {
  const colorAt = (color, x, z, y) => {
    const onRoad = 1 - smoothstep(Math.abs(x), 2.6, 4.4);
    const bands = smoothstep(Math.sin(y * 1.15 + fbm(x * 0.2, z * 0.2) * 3), -0.2, 0.7);
    color.copy(BASALT).lerp(RED_BAND, bands * 0.75);
    color.lerp(VALLEY_GREEN, smoothstep(-y, 14, 24) * 0.75);
    color.lerp(DUST, onRoad);
  };
  const material = weatheredStone({ texture: 'rock', color: 0xffffff, streaks: 0.4, vertexColors: true });
  return createLand({ heightAt, colorAt, rings: 150, spokes: 300, material });
}

/** The rock on which the king stands, stones cleared from the road, and a few still in the way. */
function createStones() {
  const mason = new Mason();
  const random = rng(8);
  const { x, z, height } = ROCK;
  mason.add(
    'rock',
    rubbleGeometry(1.7, 3)
      .scale(1, 1.05, 1)
      .translate(x + 0.25, roadHeight(z) + height - 1.28, z),
  );
  mason.box('rock', 1.15, 0.5, 1.15, x, roadHeight(z) + height - 0.5, z - 0.57);
  for (let i = 0; i < 46; i++) {
    const at = 11 - random() * 34;
    const size = 0.12 + random() * 0.3;
    const beside = i % 3 ? -3.1 - random() * 0.7 : 3.5 + random() * 0.6;
    mason.add('rock', rubbleGeometry(size, i + 9).translate(beside, roadHeight(at) + size * 0.4, at));
  }
  for (let i = 0; i < 9; i++) {
    const size = 0.17 + random() * 0.08;
    mason.add(
      'rock',
      rubbleGeometry(size, i + 70).translate(
        CARRYING.x - 0.45 - (i % 3) * 0.32,
        roadHeight(7.3 + (i % 2) * 0.3) + 0.12 + Math.floor(i / 5) * 0.24,
        7.3 + (i % 4) * 0.3,
      ),
    );
  }
  return mason.build({ rock: weatheredStone({ texture: 'rock', color: 0x9a7a5c, streaks: 0.3 }) }, { metresPerTile: 1.4 });
}

function createBurden() {
  const mason = new Mason().add('rock', rubbleGeometry(0.23, 5));
  return mason.build({ rock: weatheredStone({ texture: 'rock', color: 0xa88a6c, streaks: 0.1 }) }, { metresPerTile: 0.8 });
}
