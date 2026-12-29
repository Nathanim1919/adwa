import * as THREE from 'three';
import { fbm, rng } from '../../core/noise.js';
import { gasha, hold } from '../../characters/gear.js';
import { createSpear, leanOnSpear, liftPistol } from './kingship.js';
import { Gang, recorded } from './labour.js';
import { createLand, rubbleGeometry } from './landscape.js';
import { Mason, weatheredStone } from './masonry.js';
import { createPistol, createShroud } from './regalia.js';
import { HOURS, place } from './staging.js';
import { Birds, Rain } from './storm.js';
import { createTown } from './town.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

const SUMMIT = 17; // metres from the middle of the stage to the edge of the cliff
const WEST = 0.977; // radians: the side of the evening light, and of the enemy
const SHOULDER = -13; // Islamgee, the lower ground from which the soldiers climb
const DEEP = -36;

/** A point `ahead` metres toward the light and `side` metres to its left. */
const toward = (side, ahead) => ({
  x: Math.sin(WEST) * ahead + Math.cos(WEST) * side,
  z: Math.cos(WEST) * ahead - Math.sin(WEST) * side,
});

/** Places on the summit, as [side, ahead]. The camera of FiresideTale.js uses the same measures. */
export const MAQDALA_AT = (side, up, ahead) => {
  const { x, z } = toward(side, ahead);
  return [x, up, z];
};

const KING = { side: 0, ahead: 12.6 };
const FOLLOWERS = [
  [-1.7, 8.6],
  [-0.5, 7.9],
  [0.9, 8.1],
  [2.1, 8.9],
];
const SERVANT = 2; // the one follower who stayed to the end

/* The lines of the story at which the picture changes. */
const FAREWELL_LINE = 2;
const LAST_LINE = 3;
const SILENCE_LINE = 4;
/** Seconds into the last line: the rich robe is laid aside, the pistol rises, and the shot is heard while we look at the sky. */
const LAST = { lift: 3.6, lifted: 7, shot: 10.8 };

const BOLTS = [1.4, 6.8, 13.5, 21, 29];
const SOLDIERS = { ranks: 6, files: 11 };

/** Maqdala, 13 April 1868: the last day of Tewodros. */
export class Maqdala {
  static async create(players, dust, crowded, lights, king) {
    const picture = new Maqdala(players, dust, lights, king);
    const files = crowded ? SOLDIERS.files : 6;
    const soldiers = Array.from({ length: SOLDIERS.ranks * files }, (_, i) => ({
      rank: Math.floor(i / files),
      file: (i % files) - (files - 1) / 2,
    }));
    picture.army = await Gang.create(picture.group, 'soldato', soldiers, { walk: recorded('walk') }, shoulderedRifle, true);
    return picture;
  }

  constructor(players, dust, lights, king) {
    Object.assign(this, { players, dust, lights, king });
    this.hasGround = true;
    this.group = new THREE.Group();
    this.random = rng(77);
    this.rain = new Rain(this.random);
    this.birds = new Birds(this.random);
    this.spear = createSpear();
    this.pistol = createPistol();
    hold(king, this.pistol);
    this.shroud = createShroud();
    this.shield = new THREE.Group();
    this.shield.add(gasha(0.33));
    this.robe = createFoldedRobe();
    this.group.add(createSummit(), createGate(), createVillage(), this.rain.lines, this.birds.group);
    this.group.add(this.spear, this.shroud, this.shield, this.robe);
  }

  get light() {
    return this.line >= SILENCE_LINE ? HOURS.clearing : HOURS.storm;
  }

  begin() {
    Object.assign(this, { line: 0, sinceLine: 0, fired: false, flash: 0, wet: 1, volley: 0 });
    this.shroud.visible = this.robe.visible = false;
    this.pistol.visible = false;
    this.birds.group.visible = false;
    this.king.dress('golden');
    this.standKing(WEST);
    this.king.setMood({ browDown: 0.35, frown: 0.2 });
    this.spear.visible = true;
    this.placeShield(true);
    this.followers = this.players.slice(0, FOLLOWERS.length);
    this.followers.forEach((player, i) => {
      const [side, ahead] = FOLLOWERS[i];
      const { x, z } = toward(side, ahead);
      place(player, x, heightAt(x, z), z, WEST + side * -0.12, 'idle');
      player.setMood({ frown: 0.5, browUp: 0.4 });
    });
    this.army.show('walk');
    this.update(0, 0);
  }

  turnTo(line) {
    if (line > LAST_LINE) this.fire(); // a listener in a hurry still hears it
    this.line = line;
    this.sinceLine = 0;
    if (line === FAREWELL_LINE) this.sayFarewell();
    if (line === LAST_LINE) this.standAlone();
    if (line === SILENCE_LINE) this.mourn();
  }

  standKing(yaw) {
    const { x, z } = toward(KING.side, KING.ahead);
    place(this.king, x, heightAt(x, z), z, yaw, 'idle', 0.6);
  }

  /** He turns to those who are left. "Leave me", he told them; and they would not. */
  sayFarewell() {
    this.standKing(WEST + Math.PI - 0.12);
    this.king.setMood({ browUp: 0.35, smile: 0.15 });
    this.followers.forEach((player, i) => {
      player.play(i === SERVANT ? 'kneeling' : 'idle', 0);
      player.look = this.king.root.localToWorld(new THREE.Vector3(0, 1.6, 0));
    });
  }

  /** In a plain soldier's cloth again, as he began. */
  standAlone() {
    for (const player of this.followers) player.root.visible = false;
    this.king.dress('soldier');
    this.standKing(WEST);
    this.king.setMood({ browUp: 0.1 });
    this.spear.visible = false;
    this.pistol.visible = true;
    this.robe.visible = true;
    this.placeShield(false);
  }

  /** The shield hangs beside him at first; later it lies on the ground with the spear. */
  placeShield(standing) {
    const { x, z } = toward(KING.side + (standing ? 1.05 : -1.75), KING.ahead - 0.35);
    this.shield.position.set(x, heightAt(x, z) + (standing ? 0.32 : 0.06), z);
    this.shield.rotation.set(standing ? 0.25 : -Math.PI / 2, standing ? WEST + Math.PI : 0.4, 0);
  }

  fire() {
    if (this.fired) return;
    this.fired = true;
    this.onSound?.('shot');
    const { x, z } = toward(3, SUMMIT + 3);
    this.birds.fly(new THREE.Vector3(x, 0, z), new THREE.Vector3(Math.sin(WEST + 0.5), 0, Math.cos(WEST + 0.5)));
  }

  /** The storm opens. He lies under the white cloth; one servant is still with him. */
  mourn() {
    this.king.root.visible = false;
    this.pistol.visible = false;
    const lying = toward(KING.side, KING.ahead - 0.5);
    this.shroud.visible = true;
    this.shroud.position.set(lying.x, heightAt(lying.x, lying.z), lying.z);
    this.shroud.rotation.y = WEST + Math.PI / 2;
    const beside = toward(KING.side + 0.5, KING.ahead - 2.05);
    const servant = this.followers[SERVANT];
    place(servant, beside.x, heightAt(beside.x, beside.z), beside.z, WEST, 'kneeling', 0.4);
    servant.look = this.shroud.localToWorld(new THREE.Vector3(0, 0.2, 0));
    servant.setMood({ frown: 1, browUp: 0.8 });
    this.spear.visible = true;
    const spear = toward(KING.side, KING.ahead + 0.65);
    this.spear.position.set(spear.x, heightAt(spear.x, spear.z) + 0.05, spear.z);
    this.spear.rotation.set(0, WEST, Math.PI / 2);
  }

  update(time, dt) {
    this.sinceLine += dt;
    this.wet = clamp(this.wet + (this.line >= LAST_LINE ? -dt * 0.22 : dt), 0, 1);
    this.rain.update(dt, this.wet);
    this.birds.update(dt);
    this.lightning(time, dt);
    this.climb(time, dt);
    if (this.line < LAST_LINE) leanOnSpear(this.king, this.spear);
    if (this.line !== LAST_LINE) return;
    liftPistol(this.king, smoothstep(this.sinceLine, LAST.lift, LAST.lifted));
    if (this.sinceLine > LAST.shot) this.fire();
  }

  lightning(time, dt) {
    const struck = BOLTS.some((bolt) => time >= bolt && time - dt < bolt);
    if (struck && this.line < LAST_LINE) {
      this.flash = 1;
      this.onSound?.('thunder');
    }
    this.flash *= Math.exp(-dt * 5.5);
    const [light] = this.lights;
    light.color.set(0xbfd2ff);
    light.distance = 90;
    light.intensity = 1500 * this.flash;
    light.position.set(-6, 24, 22);
  }

  /** The storming party comes up the ridge, firing as it comes. */
  climb(time, dt) {
    this.army.update(({ rank, file, phase }) => {
      const { x, z } = toward(file * 1.25 + Math.sin(rank * 5) * 0.4, Math.max(27, 47 + rank * 1.9 - time * 0.42));
      return { x, y: heightAt(x, z), z, yaw: WEST + Math.PI, phase: (phase * 0.15 + time * 0.8) % 1 };
    });
    if (this.line >= SILENCE_LINE) return;
    for (this.volley += dt * 7; this.volley > 1; this.volley--) {
      const { x, z } = toward((this.random() - 0.5) * 15, Math.max(27, 47 - time * 0.42) + this.random() * 5);
      const y = heightAt(x, z) + 1.5;
      this.dust.emit({ x, y, z, life: 0.13, s0: 1.1, s1: 0.4, a: 1, r: 5, gr: 2.9, b: 1 });
      this.dust.emit({ x, y, z, vx: -0.6, vy: 0.5, vz: 0.3, life: 3.2, s0: 0.6, s1: 3.4, a: 0.4, r: 0.62, gr: 0.6, b: 0.58 });
    }
  }

  dispose() {
    this.army.dispose();
    this.pistol.removeFromParent();
    for (const light of this.lights) {
      light.color.set(0xffa24a);
      light.distance = 16;
    }
  }
}

function shoulderedRifle(crowd, { back }, height) {
  crowd.addLoad(new THREE.CylinderGeometry(0.014, 0.02, 1.2, 5), 0x3b2415, back, { x: -0.17, y: height * 0.86, z: 0.02, tiltX: -0.5 });
}

/* ------------------------------------------------------ the mountain */

const angleTo = (x, z) => Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - WEST), Math.cos(Math.atan2(x, z) - WEST)));

function heightAt(x, z) {
  const radius = Math.hypot(x, z);
  const edge = SUMMIT + (fbm(x * 0.14 + 3, z * 0.14) - 0.45) * 6;
  const last = toward(KING.side, KING.ahead);
  const summit = (fbm(x * 0.5, z * 0.5) - 0.45) * 0.16 * smoothstep(Math.hypot(x - last.x, z - last.z), 2, 4); // level where he falls
  if (radius < edge) return summit;
  const beyond = radius - edge;
  const onTheRidge = 1 - smoothstep(angleTo(x, z), 0.24, 0.5);
  const behind = smoothstep(angleTo(x, z), 1.9, 2.5); // the plateau goes on behind us
  const ground = lerp(lerp(DEEP, SHOULDER, onTheRidge), -0.6, behind) + fbm(x * 0.09, z * 0.09) * 5 * (1 - behind);
  const steps = 0.62 * smoothstep(beyond, 0, 2.2) + 0.12 * smoothstep(beyond, 3.4, 4.4) + 0.26 * smoothstep(beyond, 4.6, 15);
  return lerp(summit, ground, steps) + distantAmbas(x, z);
}

function distantAmbas(x, z) {
  let height = 0;
  for (const [angle, away, radius, top] of [
    [WEST - 0.62, 64, 12, 35],
    [WEST + 0.72, 60, 10, 30],
    [WEST + 0.05, 74, 11, 21],
    [WEST - 1.25, 60, 12, 39],
    [WEST + 1.35, 66, 13, 34],
  ]) {
    const from = Math.hypot(x - Math.sin(angle) * away, z - Math.cos(angle) * away) + (fbm(x * 0.2, z * 0.2) - 0.45) * 6;
    height = Math.max(
      height,
      (1 - smoothstep(from, radius * 0.75, radius)) * top * 0.65 + (1 - smoothstep(from, radius, radius * 1.9)) * top * 0.35,
    );
  }
  return height;
}

const GRASS = new THREE.Color(0x6f6a3e);
const EARTH = new THREE.Color(0x6d5641);
const CLIFF = new THREE.Color(0x65503f);
const IRON_RED = new THREE.Color(0x7e4c36);

function createSummit() {
  const colorAt = (color, x, z, y) => {
    const bands = smoothstep(Math.sin(y * 1.1 + fbm(x * 0.2, z * 0.2) * 3), -0.1, 0.7);
    const top = smoothstep(y, -0.7, -0.15);
    color.copy(CLIFF).lerp(IRON_RED, bands * 0.7);
    color.lerp(EARTH, top).lerp(GRASS, top * smoothstep(fbm(x * 0.35 + 8, z * 0.35), 0.42, 0.56) * 0.8);
    color.lerp(GRASS, smoothstep(-y, 22, 32) * 0.6);
  };
  const material = weatheredStone({ texture: 'rock', color: 0xffffff, streaks: 0.45, vertexColors: true });
  const land = new THREE.Group();
  const mason = new Mason();
  const random = rng(15);
  for (let i = 0; i < 60; i++) {
    const { x, z } = toward((random() - 0.5) * 24, 9 + random() * 8);
    if (Math.hypot(x, z) > SUMMIT - 1 || Math.hypot(x - toward(0, KING.ahead).x, z - toward(0, KING.ahead).z) < 2.6) continue;
    const size = 0.08 + random() ** 3 * 0.75;
    mason.add('rock', rubbleGeometry(size, i).translate(x, heightAt(x, z) + size * 0.3, z));
  }
  land.add(
    createLand({ heightAt, colorAt, rings: 150, spokes: 300, material }),
    mason.build({ rock: weatheredStone({ texture: 'rock', color: 0x80674f, streaks: 0.3 }) }, { metresPerTile: 1.5 }),
  );
  return land;
}

/** The upper gate at the head of the path, with a wall and a hedge of thorn poles along the cliff. */
function createGate() {
  const mason = new Mason();
  const { x, z } = toward(9.5, 9);
  mason.face(x, z, WEST + 0.75);
  for (const side of [-1, 1]) mason.box('stone', 1.5, 3.3, 1.8, side * 1.75, -0.4, -0.9);
  mason.box('wood', 5.4, 0.3, 1.9, 0, 2.7, -0.95);
  for (let i = 0; i < 13; i++) mason.box('wood', 0.1, 0.1, 2.9, (i / 12 - 0.5) * 5.6, 3, -1.45);
  for (let i = 0; i < 7; i++) mason.box('wood', 0.26, 2.7, 0.1, (i / 6 - 0.5) * 1.75, 0, 0.3);
  const random = rng(4);
  for (const side of [-1, 1])
    for (let i = 0; i < 34; i++) {
      const pole = new THREE.CylinderGeometry(0.02, 0.05, 1.6 + random() * 0.8, 5);
      pole.rotateZ((random() - 0.5) * 0.7).rotateX((random() - 0.5) * 0.5);
      mason.add('wood', pole.translate(side * (2.7 + i * 0.17), 0.75, (random() - 0.5) * 0.5 - (i * 0.17) ** 2 * 0.045));
    }
  return mason.build(
    {
      stone: weatheredStone({ texture: 'drystone', color: 0x75604a, streaks: 0.5 }),
      wood: weatheredStone({ texture: 'bark', color: 0x5d4632, streaks: 0.3 }),
    },
    { metresPerTile: 1.8 },
  );
}

function createVillage() {
  const houses = [
    [-9, -4, 2.8],
    [-3, -10, 3],
    [5, -7, 2.5],
    [11, -2, 2.6],
    [-14, 1, 2.4],
    [-10, -13, 2.7],
    [9, -13, 3],
    [-18, -10, 2.6],
    [2, -19, 2.8],
  ].map(([side, ahead, size]) => {
    const { x, z } = toward(side, ahead);
    return { x, y: heightAt(x, z) - 0.1, z, size, yaw: WEST + side * 0.03 };
  });
  return createTown({ houses });
}

/** The golden robe, laid over a stone. */
function createFoldedRobe() {
  const geometry = new THREE.SphereGeometry(0.46, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const shade = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(x, z);
    const low = 1 - y / 0.46;
    const fold = 1 + low * (0.28 * Math.sin(angle * 5) + 0.12 * Math.sin(angle * 11 + 1));
    position.setXYZ(i, x * fold * 1.25, y * 0.85, z * fold);
    shade.set(low > 0.84 || Math.abs(Math.sin(angle * 2 + 0.4)) < 0.1 ? 0xc8922c : 0x5c1016);
    colors.set([shade.r, shade.g, shade.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const robe = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
  const { x, z } = toward(2.1, KING.ahead - 0.1);
  robe.position.set(x, heightAt(x, z) - 0.03, z);
  robe.castShadow = robe.receiveShadow = true;
  return robe;
}
