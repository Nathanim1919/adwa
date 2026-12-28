import * as THREE from 'three';
import { fbm, rng } from '../../core/noise.js';
import { plantGrove } from '../Vegetation.js';
import { CHURCH, createChurch, narrowingAt } from './church.js';
import {
  DIG_REACH,
  Gang,
  basketOfStone,
  carve,
  createChisel,
  createHammer,
  createPick,
  dig,
  enchant,
  placeTools,
  recorded,
  steadyLoad,
  swingPick,
  working,
} from './labour.js';
import { createLand, hills, rubbleGeometry } from './landscape.js';
import { Mason, weatheredStone } from './masonry.js';
import { HOURS, glow, place } from './staging.js';

const { lerp, smoothstep } = THREE.MathUtils;

const PIT = { half: 12, depth: 12 };
/** They dug from the top down: this is how high the floor still stands in the first picture. */
const UNFINISHED_FLOOR = 4.7;
const RAMP = { from: -9.5, to: 10.6, z: -10.45, width: 2.5 };

const CARVING_SECONDS = 0.95;
const DIGGING_SECONDS = 1.75;
const CARRYING_PACE = 0.95; // metres in a second
const STRIDE = 1.25; // metres in one walk cycle
const CARRIERS = 9; // of each of two kinds
const PILGRIMS = 26;
const LAMPS = 26;

/** Where the masons stand: the wall they face, how far along it, and how high the chisel bites. */
const FRONT = { yaw: 0, out: CHURCH.reach };
const RIGHT = { yaw: Math.PI / 2, out: CHURCH.reach };
const MASONS = [
  { ...FRONT, aside: 1.7, y: 6 },
  { ...FRONT, aside: -0.9, y: 6.3 },
  { ...RIGHT, aside: 1.3, y: 6.1 },
  { ...RIGHT, aside: -1.6, y: 5.9 },
  { yaw: 0, out: CHURCH.arm, aside: 4.6, y: 6.2 },
];
/** Who does what, by their number in the troupe. */
const ROLES = { masons: [0, 1, 4, 6, 9], diggers: [5, 7], roof: 8, master: 3, watchers: [2, 10] };
const DIGGERS = [
  [9, 8.6, -2.4],
  [6.2, 9.8, 2.6],
  [-8.7, 5.5, 0.4],
  [-9.4, 0.5, 1.2],
  [-7.4, 8.9, 2.2],
  [9.7, -3.5, -0.6],
  [0.5, 9.7, 1.5],
  [-5.4, -8, 2.9],
];

/** Lalibela: a church is freed from the rock by day, by night, and stands finished in the morning. */
export class Lalibela {
  static async create(players, dust, crowded, lights) {
    const picture = new Lalibela(players, dust, crowded, lights);
    await picture.callGangs(crowded);
    return picture;
  }

  constructor(players, dust, crowded, lights) {
    Object.assign(this, { players, dust, lights, hasGround: true });
    this.group = new THREE.Group();
    this.church = createChurch();
    this.diggings = createDiggings();
    this.group.add(createCountry(), createWalls(), this.church, this.diggings);
    plantGrove(this.group, treePlaces(crowded ? 85 : 45), crowded ? 0.6 : 0.4);
    this.giveTools();
    this.createAngels();
    this.route = createRoute();
    this.light = HOURS.golden;
  }

  giveTools() {
    const pair = () => {
      const tools = { hammer: createHammer(), chisel: createChisel() };
      this.group.add(tools.hammer, tools.chisel);
      return tools;
    };
    const present = (numbers) => numbers.map((number) => this.players[number]).filter(Boolean);
    this.masons = present(ROLES.masons).map((player, i) => ({ player, tools: pair(), offset: i * 0.37, ...MASONS[i] }));
    this.roofer = this.players[ROLES.roof] && { player: this.players[ROLES.roof], tools: pair(), offset: 0.2 };
    this.watchers = present(ROLES.watchers);
    this.diggers = DIGGERS.map(([x, z, yaw], i) => {
      const pick = createPick();
      this.group.add(pick);
      const root = new THREE.Object3D();
      root.position.set(x, UNFINISHED_FLOOR, z);
      root.rotation.y = yaw;
      this.group.add(root);
      return { pick, root, offset: i * 0.29, player: this.players[ROLES.diggers[i]] };
    });
  }

  /** Lamps and tools that work on by themselves, as the old ones say. */
  createAngels() {
    this.angels = new THREE.Group();
    this.angelTools = [];
    const random = rng(77);
    for (let i = 0; i < 9; i++) {
      const wall = { yaw: ((i % 2) * Math.PI) / 2, out: i % 3 === 2 ? CHURCH.arm : CHURCH.reach };
      const aside = i % 3 === 2 ? (i % 2 ? -1 : 1) * (3.4 + random() * 2) : (random() - 0.5) * 4.4;
      const tools = { hammer: createHammer(), chisel: createChisel() };
      enchant(tools.hammer, tools.chisel);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), glow(1.8));
      this.angels.add(tools.hammer, tools.chisel, halo);
      this.angelTools.push({ tools, halo, ...wall, aside, y: 2.6 + i * 0.85, offset: random() });
    }
    this.lamps = Array.from({ length: LAMPS }, (_, i) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.012, 10, 8), glow(1.3));
      lamp.userData = { angle: i * 2.4, radius: 7.6 + (i % 4) * 0.8, height: 1 + ((i * 1.7) % 10.5), pace: 0.05 + (i % 4) * 0.02 };
      return lamp;
    });
    this.angels.add(...this.lamps);
    this.group.add(this.angels);
  }

  async callGangs(crowded) {
    const carriers = (first) => Array.from({ length: crowded ? CARRIERS : 5 }, (_, i) => ({ start: (i * 2 + first) / (CARRIERS * 2) }));
    const carry = { carry: (person, phase) => (recorded('walk')(person, phase), steadyLoad(person)) };
    const spare = this.diggers.filter(({ player }) => !player);
    const handsOnly = createPick();
    this.group.add(handsOnly);
    const digging = working('idle', (person, phase) => dig(person, handsOnly, phase));
    [this.women, this.youths, this.crew, this.pilgrims] = await Promise.all([
      Gang.create(this.group, 'woman', carriers(0), carry, basketOfStone),
      Gang.create(this.group, 'youth', carriers(1), carry, basketOfStone),
      Gang.create(
        this.group,
        'guard',
        spare.map((digger) => ({ digger, scale: 1 })),
        { dig: digging },
      ),
      Gang.create(this.group, 'elder', pilgrimPlaces(crowded ? PILGRIMS : 12), { stand: recorded('idle') }),
    ]);
    this.group.remove(handsOnly);
  }

  begin() {
    this.turnTo(0);
  }

  turnTo(line) {
    const hour = ['work', 'night'][line] ?? 'morning';
    if (line === 0 || hour !== this.hour) this[hour]();
    this.hour = hour;
  }

  /** Hides everything that belongs to another hour. */
  clear() {
    for (const player of this.players) player.root.visible = false;
    for (const gang of [this.women, this.youths, this.crew, this.pilgrims]) gang.show(null);
    for (const { tools } of [...this.masons, this.roofer].filter(Boolean)) tools.hammer.visible = tools.chisel.visible = false;
    for (const { pick } of this.diggers) pick.visible = false;
    this.diggings.visible = this.angels.visible = false;
    for (const light of this.lights) light.intensity = 0;
    this.church.userData.light(false);
    this.light = HOURS.golden;
  }

  work() {
    this.clear();
    this.diggings.visible = true;
    this.women.show('carry');
    this.youths.show('carry');
    this.crew.show('dig');
    for (const { player, tools, yaw, ...spot } of this.masons) {
      const { point } = wallPoint({ yaw, ...spot });
      place(player, point.x + Math.sin(yaw) * 0.62, UNFINISHED_FLOOR, point.z + Math.cos(yaw) * 0.62, yaw + Math.PI, 'idle');
      tools.hammer.visible = tools.chisel.visible = true;
    }
    for (const { player, root, pick } of this.diggers) {
      pick.visible = true;
      if (player) place(player, root.position.x, UNFINISHED_FLOOR, root.position.z, root.rotation.y, 'idle');
    }
    const roof = CHURCH.foot + CHURCH.height;
    if (this.roofer) {
      place(this.roofer.player, 0.6, roof + 0.02, 3.35, -2.2, 'idle');
      this.roofer.tools.hammer.visible = this.roofer.tools.chisel.visible = true;
    }
    place(this.players[ROLES.master], 9.4, UNFINISHED_FLOOR, 4.6, -2, 'armsFolded');
    this.watchers.forEach((player, i) => place(player, -13.6, groundHeight(-13.6, 3 + i * 1.3), 3 + i * 1.3, 1.6, i ? 'idle' : 'talk'));
  }

  night() {
    this.clear();
    this.angels.visible = true;
    this.light = HOURS.night;
    this.church.userData.light(true);
    this.lights[0].position.set(8.6, 3.4, 8.6);
    this.lights[1].position.set(2.6, 8.4, 9.6);
    for (const light of this.lights) light.intensity = 30;
  }

  morning() {
    this.clear();
    this.pilgrims.show('stand');
    this.pilgrims.update(({ x, y, z, yaw, phase }) => ({ x, y, z, yaw, phase }));
    this.players.forEach((player, i) => {
      const angle = -0.5 + (i / this.players.length) * 2.7;
      const distance = 9.7 + (i % 2) * 0.9;
      const [x, z] = [Math.sin(angle) * distance, Math.cos(angle) * distance];
      place(player, x, 0, z, Math.atan2(-x, -z), i % 4 === 1 ? 'kneeling' : 'idle');
      player.setMood({ smile: 0.6 });
      player.look = this.group.localToWorld(new THREE.Vector3(0, 7, 0));
    });
  }

  update(time, dt) {
    if (this.hour === 'work') this.keepWorking(time);
    if (this.hour === 'night') this.keepWatch(time);
    if (this.hour === 'morning') this.pilgrims.update(({ x, y, z, yaw, phase }) => ({ x, y, z, yaw, phase: phase + time * 0.22 }));
    this.sinceDust = (this.sinceDust ?? 0) + dt;
  }

  keepWorking(time) {
    for (const mason of this.masons) {
      const { point, out } = wallPoint(mason, wander(time, mason.offset));
      this.strike(mason, point, out, time, (at) => this.chips(at, out));
    }
    if (this.roofer) {
      const point = new THREE.Vector3(0.1 + wander(time, 0.2), CHURCH.foot + CHURCH.height + 0.16, 2.9);
      this.strike(this.roofer, point, new THREE.Vector3(0.35, 1, 0.3).normalize(), time, (at) => this.chips(at, UP));
    }
    for (const digger of this.diggers) this.swing(digger, time);
    this.crew.update(({ digger: { root, phase } }) => ({
      x: root.position.x,
      y: UNFINISHED_FLOOR,
      z: root.position.z,
      yaw: root.rotation.y,
      phase,
    }));
    for (const gang of [this.women, this.youths])
      gang.update(({ start }) => {
        const walked = time * CARRYING_PACE + start * this.route.length;
        return { ...this.route.at(walked), phase: walked / STRIDE };
      });
  }

  strike(worker, point, out, time, onBlow) {
    const phase = (time / CARVING_SECONDS + worker.offset) % 1;
    carve(worker.player, worker.tools, this.group.localToWorld(point.clone()), out, phase);
    if (phase < (worker.phase ?? 0)) onBlow(point);
    worker.phase = phase;
  }

  swing(digger, time) {
    const { player, pick, root, offset } = digger;
    const phase = (time / DIGGING_SECONDS + offset) % 1;
    if (player) dig(player, pick, phase);
    else swingPick(pick, root, phase);
    if (phase < (digger.phase ?? 0)) {
      const yaw = root.rotation.y;
      const [x, z] = [root.position.x + Math.sin(yaw) * DIG_REACH, root.position.z + Math.cos(yaw) * DIG_REACH];
      this.dust.dust(x, UNFINISHED_FLOOR, z, 4, 1);
      this.chips(new THREE.Vector3(x, UNFINISHED_FLOOR + 0.05, z), UP);
    }
    digger.phase = phase;
  }

  chips({ x, y, z }, out) {
    const scatter = () => (Math.random() - 0.5) * 1.3;
    for (let i = 0; i < 5; i++)
      this.dust.emit({
        x,
        y,
        z,
        vx: out.x + scatter(),
        vy: out.y + 0.6 + scatter(),
        vz: out.z + scatter(),
        g: -8,
        life: 0.6,
        s0: 0.035,
        s1: 0.02,
        a: 1,
        r: 0.62,
        gr: 0.34,
        b: 0.27,
      });
    this.dust.emit({
      x,
      y,
      z,
      vx: out.x * 0.3,
      vy: 0.15,
      vz: out.z * 0.3,
      drag: 1.5,
      life: 1.3,
      s0: 0.1,
      s1: 0.5,
      a: 0.16,
      r: 0.8,
      gr: 0.55,
      b: 0.45,
    });
  }

  keepWatch(time) {
    for (const angel of this.angelTools) {
      const { tools, halo, offset, yaw } = angel;
      const { point, out } = wallPoint(angel, wander(time, offset) * 2);
      const phase = (time / (CARVING_SECONDS * 1.25) + offset) % 1;
      const aside = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const raised = phase < 0.7 ? smoothstep(phase, 0, 0.7) : 1 - ((phase - 0.7) / 0.3) ** 2.4;
      placeTools(tools, this.group.localToWorld(point.clone()), out, aside, raised);
      halo.position
        .copy(point)
        .addScaledVector(out, 0.62)
        .add(new THREE.Vector3(0, 0.25 + Math.sin(time * 1.3 + offset * 9) * 0.06, 0));
      if (phase < (angel.phase ?? 0)) this.dust.sparks(point, 7, true);
      angel.phase = phase;
    }
    for (const lamp of this.lamps) {
      const { angle, radius, height, pace } = lamp.userData;
      const turn = angle + time * pace;
      lamp.position.set(Math.sin(turn) * radius, height + Math.sin(time * 0.6 + angle) * 0.6, Math.cos(turn) * radius);
    }
    this.lights.forEach((light, i) => {
      light.intensity = 30 + Math.sin(time * (3.1 + i)) * 2 + Math.sin(time * 7.3 + i * 2) * 1.5;
    });
  }

  dispose() {
    for (const gang of [this.women, this.youths, this.crew, this.pilgrims]) gang.dispose();
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** The chisel moves along the wall a little after every few blows. */
const wander = (time, offset) => ((Math.floor(time / CARVING_SECONDS / 5 + offset) * 0.37) % 1) * 0.24 - 0.12;

/** A point on the leaning wall of the church, and the direction out of the stone. */
function wallPoint({ yaw, out, aside, y }, shift = 0) {
  const share = narrowingAt(y);
  const [ahead, along] = [out * share, (aside + shift) * share];
  const outward = new THREE.Vector3(Math.sin(yaw), 0.18, Math.cos(yaw)).normalize();
  return {
    point: new THREE.Vector3(outward.x * ahead * 1.016 + Math.cos(yaw) * along, y, outward.z * ahead * 1.016 - Math.sin(yaw) * along),
    out: outward,
  };
}

/* ----------------------------------------------------- rock and country */

/** The edge of the pit: a square with worn corners. */
function edgeAt(angle) {
  const [s, c] = [Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle))];
  const square = PIT.half / (s ** 9 + c ** 9) ** (1 / 9);
  return square + (fbm(Math.sin(angle) * 3 + 8, Math.cos(angle) * 3 + 8) - 0.45) * 0.8;
}

function groundHeight(x, z) {
  const beyond = Math.max(0, Math.hypot(x, z) - PIT.half);
  const swell = (fbm(x * 0.09 + 3, z * 0.09) - 0.42) * Math.min(beyond * 0.22, 3.2);
  return PIT.depth + swell + (fbm(x * 0.6, z * 0.6) - 0.45) * 0.22 * Math.min(1, beyond) + hills(x, z, 34, 13);
}

const ROCK = new THREE.Color(0x826860);
const PALE_ROCK = new THREE.Color(0x97857a);
const GRASS = new THREE.Color(0x7a733c);
const GREEN = new THREE.Color(0x48562a);

function createCountry() {
  const colorAt = (color, x, z) => {
    const distance = Math.hypot(x, z);
    color.copy(ROCK).lerp(PALE_ROCK, smoothstep(fbm(x * 0.3, z * 0.3), 0.35, 0.6));
    const grass = smoothstep(fbm(x * 0.1 + 6, z * 0.1) + (distance - 24) * 0.02, 0.45, 0.62) * smoothstep(distance, 15, 24);
    color.lerp(GRASS, grass).lerp(GREEN, smoothstep(distance, 34, 60) * (0.4 + fbm(x * 0.2, z * 0.2)));
  };
  const material = weatheredStone({
    texture: 'rock',
    color: 0xffffff,
    streaks: 0.25,
    stain: 0x54443c,
    lichen: 0.25,
    lichenColor: 0x94682e,
    vertexColors: true,
  });
  return createLand({ innerRadius: edgeAt, heightAt: groundHeight, colorAt, material });
}

/** The four walls of the pit, still rough from the picks. */
function createWalls() {
  const SPOKES = 176;
  const ROWS = 40;
  const positions = [];
  const uvs = [];
  const corners = [];
  for (let row = 0; row <= ROWS; row++)
    for (let spoke = 0; spoke <= SPOKES; spoke++) {
      const angle = (spoke / SPOKES) * Math.PI * 2;
      const edge = edgeAt(angle);
      const deep = row / ROWS;
      const around = angle * PIT.half;
      const cut =
        (fbm(Math.sin(angle) * 6 + 20, Math.cos(angle) * 6 + deep * 7 + 20, 3) - 0.45) * 0.9 +
        (fbm(Math.sin(angle) * 28 + 40, Math.cos(angle) * 28 + deep * 26 + 40, 2) - 0.4) * 0.28;
      const radius = edge + (cut - deep * 0.25) * Math.min(1, row / 3);
      const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
      const top = groundHeight(Math.sin(angle) * edge, Math.cos(angle) * edge);
      positions.push(x, lerp(top, -0.05, deep), z);
      uvs.push(around / 3.2, (deep * PIT.depth) / 3.2);
      if (row === ROWS || spoke === SPOKES) continue;
      const here = row * (SPOKES + 1) + spoke;
      const under = here + SPOKES + 1;
      corners.push(here, here + 1, under, here + 1, under + 1, under);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(corners);
  geometry.computeVertexNormals();
  const rock = weatheredStone({
    texture: 'rock',
    color: 0x755850,
    streaks: 0.75,
    stain: 0x46342f,
    lichen: 0.4,
    lichenColor: 0x8f6024,
    lichenFrom: 6,
  });
  rock.side = THREE.DoubleSide;
  const walls = new THREE.Mesh(geometry, rock);
  walls.castShadow = walls.receiveShadow = true;

  /* the way in, and the hollows where hermits lived and the dead were laid */
  const mason = new Mason();
  const hollows = [
    [-3.4, 0, Math.PI / 2, 1.7, 2.6],
    [4.5, 1.1, Math.PI / 2, 1, 1.1],
    [7.2, 3.2, Math.PI / 2, 0.8, 0.8],
    [-6.4, 0.3, 0, 1.1, 1.5],
    [5.4, 1.8, 0, 0.9, 0.9],
    [8.2, 0.2, 0, 1, 1.4],
  ];
  for (const [aside, y, yaw, width, tall] of hollows) {
    const [x, z] = [-Math.sin(yaw) * (PIT.half - 0.45), -Math.cos(yaw) * (PIT.half - 0.45)];
    mason.face(x + Math.cos(yaw) * aside, z - Math.sin(yaw) * aside, yaw);
    const mouth = new THREE.Shape();
    mouth.moveTo(-width / 2, y);
    mouth.lineTo(-width * 0.46, y + tall * 0.6);
    mouth.quadraticCurveTo(-width * 0.4, y + tall, width * 0.05, y + tall * 0.97);
    mouth.quadraticCurveTo(width * 0.48, y + tall * 0.95, width * 0.5, y + tall * 0.5);
    mouth.lineTo(width * 0.46, y);
    mason.slab('dark', mouth, 0.5, -0.5);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(17.5, 48), weatheredStone({ texture: 'soil', color: 0x80645a, streaks: 0 }));
  floor.geometry.attributes.uv.array.forEach((value, i, all) => (all[i] = value * 12));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  const group = new THREE.Group();
  group.add(walls, floor, mason.build({ dark: new THREE.MeshStandardMaterial({ color: 0x140c0a, roughness: 1 }) }));
  return group;
}

/** The floor of the first picture, half way down, with the ramp and the broken stone. */
function createDiggings() {
  const rock = weatheredStone({ texture: 'rock', color: 0x80645b, streaks: 0.15 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(27, 27, 90, 90), rock);
  floor.geometry.rotateX(-Math.PI / 2);
  const { position, uv } = floor.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    position.setY(i, UNFINISHED_FLOOR - 0.02 + Math.max(0, fbm(x * 0.8, z * 0.8, 3) - 0.5) * -0.35);
    uv.setXY(i, x / 3, z / 3);
  }
  floor.geometry.computeVertexNormals();
  floor.castShadow = floor.receiveShadow = true;

  const mason = new Mason();
  const slope = new THREE.Shape();
  const top = groundHeight(RAMP.to + 1.2, RAMP.z) - 0.02;
  slope.moveTo(RAMP.from, UNFINISHED_FLOOR - 0.4);
  slope.lineTo(RAMP.from, UNFINISHED_FLOOR);
  slope.lineTo(RAMP.to, top);
  slope.lineTo(RAMP.to + 3, top);
  slope.lineTo(RAMP.to + 3, UNFINISHED_FLOOR - 0.4);
  slope.closePath();
  mason.face(0, 0, 0).slab('rock', slope, RAMP.width + 1.4, RAMP.z - RAMP.width / 2 - 1.4);
  const random = rng(19);
  for (let i = 0; i < 90; i++) {
    const [x, z] = [(random() - 0.5) * 22, (random() - 0.5) * 22];
    const inside = (Math.abs(x) < 6.8 && Math.abs(z) < 3.6) || (Math.abs(z) < 6.8 && Math.abs(x) < 3.6);
    if (inside || z < -8.6) continue;
    const size = 0.07 + random() ** 3 * 0.5;
    mason.add('rock', rubbleGeometry(size, i).translate(x, UNFINISHED_FLOOR + size * 0.35, z));
  }
  for (let i = 0; i < 60; i++) {
    const [angle, distance] = [random() * 6.28, random() * 2.6];
    const size = 0.16 + random() * 0.3;
    mason.add(
      'rock',
      rubbleGeometry(size, i + 200).translate(
        20 + Math.sin(angle) * distance,
        groundHeight(20, -9) + (2.6 - distance) * 0.5,
        -9 + Math.cos(angle) * distance,
      ),
    ); // the heap of spoil
  }
  const group = new THREE.Group();
  group.add(floor, mason.build({ rock }, { metresPerTile: 3 }));
  return group;
}

function treePlaces(count) {
  const random = rng(23);
  const places = [
    { kind: 'olive', x: -17.5, z: -15.5, size: 1.7 },
    { kind: 'olive', x: 3.5, z: -19, size: 1.35 },
    { kind: 'olive', x: -21, z: 4, size: 1.2 },
  ];
  while (places.length < count) {
    const angle = Math.PI + 0.75 + (random() - 0.5) * 4.6;
    const radius = 23 + random() ** 0.7 * 50;
    places.push({
      kind: random() < 0.65 ? 'olive' : 'juniper',
      x: Math.sin(angle) * radius,
      z: Math.cos(angle) * radius,
      size: 0.8 + random() * 0.7,
    });
  }
  return places.map((tree) => ({ ...tree, y: groundHeight(tree.x, tree.z) - 0.1 }));
}

/* -------------------------------------------------------------- people */

/** From the diggers up the ramp to the heap of spoil, and back on the other side of the ramp. */
function createRoute() {
  const lane = RAMP.width / 4;
  const top = groundHeight(RAMP.to + 1.2, RAMP.z);
  const outward = [
    [-8.2, UNFINISHED_FLOOR, -4],
    [RAMP.from - 0.4, UNFINISHED_FLOOR, RAMP.z + lane],
    [RAMP.from, UNFINISHED_FLOOR, RAMP.z + lane],
    [RAMP.to, top, RAMP.z + lane],
    [RAMP.to + 3, top, RAMP.z + lane],
    [17, groundHeight(17, -8.4), -8.4],
  ];
  const back = outward
    .map(([x, y, z], i) => (i === 0 ? [-6.9, y, z - 2] : i === 5 ? [17.2, groundHeight(17.2, -10.6), -10.6] : [x, y, z - lane * 2]))
    .reverse();
  const points = [...outward, ...back].map((point) => new THREE.Vector3(...point));
  const legs = points
    .map((from, i) => ({ from, to: points[(i + 1) % points.length] }))
    .map((leg) => ({ ...leg, length: leg.from.distanceTo(leg.to) }));
  const length = legs.reduce((sum, leg) => sum + leg.length, 0);
  const at = (walked) => {
    let left = walked % length;
    const leg = legs.find((candidate) => (left -= candidate.length) < 0) ?? legs[0];
    const { x, y, z } = leg.from.clone().lerp(leg.to, 1 + left / leg.length);
    return { x, y, z, yaw: Math.atan2(leg.to.x - leg.from.x, leg.to.z - leg.from.z) };
  };
  return { length, at };
}

/** On the morning when the church is finished, people stand all along the edge. */
function pilgrimPlaces(count) {
  const random = rng(64);
  return Array.from({ length: count }, (_, i) => {
    const angle = 1.9 + (i / count) * 3.6 + random() * 0.08;
    const radius = edgeAt(angle) + 0.9 + random() * 2.2;
    const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
    return { x, y: groundHeight(x, z), z, yaw: Math.atan2(-x, -z) + (random() - 0.5) * 0.5 };
  });
}
