import * as THREE from 'three';
import { fbm, rng } from '../../core/noise.js';
import { Particles } from '../Effects.js';
import { plantGrove } from '../Vegetation.js';
import { createCastle, createCurtainWall } from './castle.js';
import { Gang, basketOfStone, recorded, rejoice, working } from './labour.js';
import { createLand, hills } from './landscape.js';
import { createUmbrella } from './regalia.js';
import { HOURS, place } from './staging.js';
import { createTown } from './town.js';

const { lerp, smoothstep } = THREE.MathUtils;

const CASTLE = { x: 0, z: -14 };
const LOOKOUT = { x: 23, z: 38, height: 5.4 }; // the hill from which young Kassa sees the city
const CROWNING = { x: -30, z: 8 };
const WALL = [
  [-20, -36],
  [-24, -8],
  [-21, 8],
  [-3, 13],
  [19, 9],
  [26, -8],
  [22, -36],
];
const GATES = [1, 3];
const CHURCHES = [
  { x: -37, z: -4, yaw: 0.52 },
  { x: 38, z: -10, yaw: -0.5 },
  { x: 14, z: -48, yaw: 0 },
];

/* The lines of the story at which the picture changes. */
const CROWNING_LINE = 2;

/** The city itself. Two pictures show it: in the evening sun, and on the night when it burned. */
class City {
  constructor(crowded) {
    this.group = new THREE.Group();
    this.castle = createCastle();
    this.castle.position.set(CASTLE.x, 0, CASTLE.z);
    this.houses = housePlaces(crowded ? 34 : 18);
    const onGround = (spot) => ({ ...spot, y: heightAt(spot.x, spot.z) });
    this.churches = CHURCHES.map(onGround);
    this.group.add(
      createCountry(),
      this.castle,
      createCurtainWall(WALL, GATES),
      createTown({ houses: this.houses, churches: this.churches }),
    );
    plantGrove(this.group, treePlaces(crowded ? 90 : 45), crowded ? 0.6 : 0.4);
  }
}

/** Gondar of the castles. A boy from Qwara looks at it from a hill, and years later he is crowned. */
export class Gondar {
  static async create(players, dust, crowded, lights, king) {
    const picture = new Gondar(players, king, new City(crowded));
    const guests = crowded ? 36 : 16;
    const crowd = (kind, from) =>
      Gang.create(picture.group, kind, guestPlaces(guests, from), { cheer: working('idle', rejoice), stand: recorded('idle') });
    picture.gangs = await Promise.all([crowd('fighter', 0), crowd('woman', 1)]);
    return picture;
  }

  constructor(players, king, city) {
    this.players = players;
    this.king = king;
    this.city = city;
    this.hasGround = true;
    this.light = HOURS.golden;
    this.group = new THREE.Group();
    this.umbrellas = [createUmbrella(0x8e1420), createUmbrella(0x1f5a3a)];
    this.group.add(...this.umbrellas);
  }

  begin() {
    this.group.add(this.city.group);
    this.city.castle.userData.burn(0);
    for (const umbrella of this.umbrellas) umbrella.visible = false;
    for (const gang of this.gangs) gang.show(null);
    this.crowned = false;
    const { x, z } = LOOKOUT;
    const boy = this.players.find(({ kind }) => kind === 'youth');
    place(boy, x, heightAt(x, z), z, Math.atan2(CASTLE.x - x, CASTLE.z - z), 'idle', 0.7);
    boy.setMood({ browUp: 0.3 });
  }

  turnTo(line) {
    if (line === CROWNING_LINE) this.crown();
  }

  /** Crowned in 1855 in a church, among priests and soldiers. */
  crown() {
    this.crowned = true;
    const { x, z } = CROWNING;
    const facing = 0.52;
    const spot = (side, ahead) => ({
      x: x + Math.cos(facing) * side + Math.sin(facing) * ahead,
      z: z - Math.sin(facing) * side + Math.cos(facing) * ahead,
    });
    const stand = (player, side, ahead, yaw, pose) => {
      const at = spot(side, ahead);
      place(player, at.x, heightAt(at.x, at.z), at.z, yaw, pose);
    };
    this.king.dress('crowned');
    stand(this.king, 0, 0, facing, 'idle');
    this.king.setMood({ browDown: 0.15 });
    this.umbrellas.forEach((umbrella, i) => {
      const at = spot(i ? 1.35 : -0.55, i ? -2 : -0.85);
      umbrella.position.set(at.x, heightAt(at.x, at.z), at.z);
      umbrella.rotation.set(0.05, i, i ? -0.04 : 0.05);
      umbrella.visible = true;
    });
    this.players.forEach((player, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      if (row === 0) stand(player, i ? 1.35 : -0.7, i ? -2.25 : -1.1, facing, 'idle');
      else stand(player, side * (1.9 + (row % 2) * 0.5), 0.2 + row * 0.95, facing - side * 1.75, 'kneeling');
      player.setMood({ smile: 0.3 });
    });
    for (const gang of this.gangs) gang.show('cheer');
  }

  update(time) {
    if (!this.crowned) return;
    for (const gang of this.gangs)
      gang.update(({ x, z, yaw, phase }) => ({ x, y: heightAt(x, z), z, yaw, phase: (phase + time * 0.8) % 1 }));
  }

  dispose() {
    for (const gang of this.gangs) gang.dispose();
  }
}

/** Both sides of the open way before the church. */
function guestPlaces(count, from) {
  const random = rng(31 + from);
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const across = side * (3.6 + random() * 4.5);
    const ahead = -4 + random() * 9;
    const x = CROWNING.x + Math.cos(0.52) * across + Math.sin(0.52) * ahead;
    const z = CROWNING.z - Math.sin(0.52) * across + Math.cos(0.52) * ahead;
    return { x, z, yaw: Math.atan2(CROWNING.x - x, CROWNING.z - z) };
  });
}

/* ---------------------------------------------------------- the fire */

const FLAMES_PER_SECOND = 420;
const SMOKE_PER_SECOND = 34;
const MOST_AT_ONCE = 900; // flames and clouds of smoke
const WATCHING = { x: 21.4, z: 37.4 };
const FLEEING_SPEED = 1.15;
const ROAD_OUT = { from: 11, to: 40, x: 9 };

/** Gondar in December 1866. The king watches his own soldiers burn the city and its churches. */
export class BurningGondar {
  static async create(players, dust, crowded, lights, king, { city }) {
    const picture = new BurningGondar(lights, king, city);
    const flight = (kind, count, load) => Gang.create(picture.group, kind, fugitives(count, kind.length), { walk: recorded('walk') }, load);
    picture.gangs = await Promise.all([flight('woman', crowded ? 16 : 8, basketOfStone), flight('elder', crowded ? 10 : 5)]);
    return picture;
  }

  constructor(lights, king, city) {
    Object.assign(this, { lights, king, city });
    this.hasGround = true;
    this.light = HOURS.fire;
    this.group = new THREE.Group();
    this.fire = new Particles(this.group, MOST_AT_ONCE);
    this.random = rng(3);
    this.fires = [
      ...city.churches.map(({ x, y, z }) => ({ x, y: y + 5, z, size: 4.6 })),
      ...city.houses.filter((_, i) => i % 3 === 0).map(({ x, y, z, size }) => ({ x, y: y + 2.4, z, size })),
      { x: CASTLE.x - 5, y: 12, z: CASTLE.z, size: 4 },
      { x: CASTLE.x + 5, y: 12, z: CASTLE.z + 2, size: 4 },
    ];
  }

  begin() {
    this.group.add(this.city.group);
    this.king.dress('golden');
    const { x, z } = WATCHING;
    place(this.king, x, heightAt(x, z), z, Math.atan2(CASTLE.x - x, CASTLE.z - z), 'idle', 0.5);
    this.king.setMood({ frown: 0.8, browUp: 0.4 });
    for (const gang of this.gangs) gang.show('walk');
    for (let i = 0; i < 90; i++) {
      this.feed(1 / 30); // the fire has been burning for a while
      this.fire.update(1 / 30);
    }
  }

  feed(dt) {
    const pick = () => this.fires[Math.floor(this.random() * this.fires.length)];
    const scatter = (size) => (this.random() - 0.5) * size;
    for (let due = FLAMES_PER_SECOND * dt; due > this.random(); due--) {
      const { x, y, z, size } = pick();
      this.fire.emit({
        x: x + scatter(size * 1.5),
        y: y + this.random() * 1.2,
        z: z + scatter(size * 1.5),
        vx: 0.5,
        vy: 2.2 + this.random() * 2.4,
        life: 0.8 + this.random() * 0.9,
        s0: size * 0.95,
        s1: 0.25,
        a: 0.62,
        r: 3.2,
        gr: 0.85,
        b: 0.12,
      });
    }
    for (let due = SMOKE_PER_SECOND * dt; due > this.random(); due--) {
      const { x, y, z, size } = pick();
      this.fire.emit({
        x: x + scatter(size),
        y: y + 3,
        z: z + scatter(size),
        vx: 1.1,
        vy: 2.4,
        life: 5,
        s0: size * 0.7,
        s1: size * 2.6,
        a: 0.42,
        r: 0.2,
        gr: 0.085,
        b: 0.05,
      });
    }
  }

  update(time, dt) {
    this.feed(dt);
    this.fire.update(dt);
    const flicker = (i) => 1 + 0.22 * Math.sin(time * 11 + i * 2) + 0.14 * Math.sin(time * 23 + i);
    this.city.castle.userData.burn(1.9 * flicker(0));
    this.lights.forEach((light, i) => {
      light.color.set(0xff7a2c);
      light.distance = 60;
      light.intensity = 420 * flicker(i);
      light.position.set(i ? 24 : -8, 11, i ? 6 : 4);
    });
    for (const gang of this.gangs)
      gang.update(({ start, x, phase }) => {
        const share = (start + (time * FLEEING_SPEED) / (ROAD_OUT.to - ROAD_OUT.from)) % 1;
        const z = lerp(ROAD_OUT.from, ROAD_OUT.to, share);
        const at = x + Math.sin(share * 3) * 2;
        return { x: at, y: heightAt(at, z), z, yaw: 0.12, phase: (phase + time * 0.95) % 1 };
      });
  }

  dispose() {
    for (const gang of this.gangs) gang.dispose();
    for (const light of this.lights) {
      light.color.set(0xffa24a);
      light.distance = 16;
    }
  }
}

function fugitives(count, seed) {
  const random = rng(seed);
  return Array.from({ length: count }, (_, i) => ({ start: (i + random() * 0.6) / count, x: ROAD_OUT.x + (random() - 0.5) * 5 }));
}

/* ------------------------------------------------------- the country */

function heightAt(x, z) {
  const lookout = LOOKOUT.height * Math.exp(-(((x - LOOKOUT.x - 3) / 9) ** 2) - ((z - LOOKOUT.z - 4) / 10) ** 2);
  const uneven = (fbm(x * 0.1, z * 0.1) - 0.45) * 1.3 * smoothstep(Math.hypot(x, z + 10), 24, 46);
  return uneven + lookout + hills(x, z, 50, 15);
}

const EARTH = new THREE.Color(0x86694b);
const GRASS = new THREE.Color(0x857a3a);
const HIGHLAND = new THREE.Color(0x4d5a2c);

function createCountry() {
  const colorAt = (color, x, z, y) => {
    const grass = smoothstep(fbm(x * 0.16 + 4, z * 0.16), 0.4, 0.55) * smoothstep(Math.hypot(x, z + 10), 16, 34);
    color.copy(EARTH).lerp(GRASS, grass);
    color.lerp(HIGHLAND, smoothstep(y, 2.5, 8) * (0.4 + fbm(x * 0.2, z * 0.2)));
  };
  return createLand({ heightAt, colorAt, rings: 90, spokes: 200 });
}

const near = ({ x, z }, others, distance) => others.some((other) => Math.hypot(x - other.x, z - other.z) < distance);
const insideTheWall = (x, z) => x > -26 && x < 28 && z > -38 && z < 15;

function housePlaces(count) {
  const random = rng(19);
  const places = [];
  for (let tries = 0; places.length < count && tries < 4000; tries++) {
    const [x, z] = [(random() - 0.5) * 110, -42 + random() * 72];
    const spot = { x, z, size: 2.2 + random() * 0.9, yaw: random() * 6.28 };
    if (insideTheWall(x, z) || Math.hypot(x, z) > 58) continue;
    if (near(spot, CHURCHES, 14) || near(spot, places, 7.4) || near(spot, [LOOKOUT], 15) || near(spot, [CROWNING], 14)) continue;
    if (Math.abs(x - ROAD_OUT.x) < 6 && z > 10) continue;
    places.push({ ...spot, y: heightAt(x, z) - 0.1 });
  }
  return places;
}

/** Tall junipers around each church, olives between the houses. */
function treePlaces(count) {
  const random = rng(23);
  const houses = housePlaces(34);
  const places = [];
  while (places.length < count) {
    const holy = places.length < count * 0.45 ? CHURCHES[places.length % CHURCHES.length] : null;
    const angle = random() * Math.PI * 2;
    const radius = holy ? 11 + random() * 5 : 30 + random() * 44;
    const spot = { x: (holy?.x ?? 0) + Math.sin(angle) * radius, z: (holy?.z ?? 0) + Math.cos(angle) * radius };
    if (insideTheWall(spot.x, spot.z) || near(spot, houses, 4.4) || near(spot, [LOOKOUT], 13) || near(spot, [CROWNING], 12)) continue;
    if (Math.abs(spot.x - ROAD_OUT.x) < 5 && spot.z > 10) continue;
    places.push({
      kind: holy || random() < 0.4 ? 'juniper' : 'olive',
      ...spot,
      y: heightAt(spot.x, spot.z) - 0.1,
      size: 0.8 + random() * 0.7,
    });
  }
  return places;
}
