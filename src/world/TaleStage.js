import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { fbm } from '../core/noise.js';
import { Character } from '../characters/Character.js';
import { gasha, spear } from '../characters/gear.js';
import { createTewodros } from '../characters/royals.js';
import { NOISE } from '../characters/materials.js';
import { SUN_DIR } from './Atmosphere.js';
import { Particles } from './Effects.js';
import { createMesob } from './Feast.js';
import { Aksum } from './tale/Aksum.js';
import { Lalibela } from './tale/Lalibela.js';
import { HOURS, glow, place, stone, stretch } from './tale/staging.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const SKY_RADIUS = 80;
const PLAYERS = ['fighter', 'guard', 'woman', 'elder', 'youth', 'fighter', 'woman', 'guard', 'warrior', 'youth', 'elder'];
const PLAYERS_ON_SMALL_COMPUTERS = 7;

/**
 * What the children see while the old man tells his story: six pictures under a night sky.
 * One troupe of people plays in all of them, as in a theatre.
 */
export class TaleStage {
  static async create({ crowded = true } = {}) {
    const kinds = crowded ? PLAYERS : PLAYERS.slice(0, PLAYERS_ON_SMALL_COMPUTERS);
    const [stool] = await Promise.all([Assets.model('stool'), document.fonts.load('200px "Noto Serif Ethiopic"', 'ሀ')]);
    const players = await Promise.all(kinds.map((kind, i) => Character.create(kind, { scale: 0.97 + (i % 4) * 0.02 })));
    const stage = new TaleStage(players, await createTewodros(), stool.scene);
    await stage.build(Aksum, 'aksum', crowded);
    await stage.build(Lalibela, 'lalibela', crowded);
    return stage;
  }

  constructor(players, tewodros, stool) {
    this.group = new THREE.Group();
    this.players = [...players, tewodros];
    this.time = 0;
    this.sky = createSky();
    this.floor = createFloor();
    this.group.add(this.sky, this.floor, ...this.players.map((player) => player.root));
    this.dust = new Particles(this.group, 500);
    /* always here, even when dark: a change in the number of lights makes the graphics card prepare everything again */
    this.lamps = [0, 1].map(() => new THREE.PointLight(0xffa24a, 0, 16, 1.6));
    this.group.add(...this.lamps);
    this.pictures = {
      letters: new Letters(),
      table: new SharedTable(players, stool),
      tewodros: new Tewodros(players, tewodros),
      defenders: new Defenders(players),
    };
    for (const picture of Object.values(this.pictures)) this.group.add(picture.group);
  }

  /** Adds a picture with a whole country and many people in it. */
  async build(Picture, name, crowded) {
    const picture = await Picture.create(this.players.slice(0, -1), this.dust, crowded, this.lamps);
    picture.onThud = () => this.onThud?.();
    this.pictures[name] = picture;
    this.group.add(picture.group);
  }

  /** The hour in this picture; those without one are told by firelight. */
  get light() {
    return this.current?.light ?? HOURS.fireside;
  }

  dispose() {
    for (const picture of Object.values(this.pictures)) picture.dispose?.();
  }

  /** Changes the picture. Everyone takes their new place at once. */
  show(name) {
    this.time = 0;
    this.current = this.pictures[name];
    for (const picture of Object.values(this.pictures)) picture.group.visible = picture === this.current;
    for (const player of this.players) player.root.visible = false;
    this.floor.visible = !this.current.hasGround;
    for (const lamp of this.lamps) lamp.intensity = 0;
    this.current.begin?.();
  }

  /** Tells the picture which line of its story begins. */
  turnTo(line) {
    this.current.turnTo?.(line);
    this.sky.material.uniforms.uNight.value = this.light.night;
  }

  at(x, y, z) {
    return this.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  update(dt) {
    this.time += dt;
    for (const player of this.players) if (player.root.visible) player.update(dt);
    this.current?.update?.(this.time, dt);
    this.dust.update(dt);
  }
}

/** By night: ember light along the horizon, and stars. By day: a high, warm sky with thin clouds. */
function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uNight: { value: 1 } },
    vertexShader:
      'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec3 vDir;
      uniform float uNight;
      ${NOISE}
      float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 color = mix(vec3(.62, .20, .045), vec3(.10, .045, .075), smoothstep(0., .22, h));
        color = mix(color, vec3(.010, .012, .035), smoothstep(.15, .6, h));
        vec3 cell = floor(d * 130.);
        float star = step(.9965, hash(cell)) * (1. - smoothstep(.1, .45, length(fract(d * 130.) - .5)));
        color += star * vec3(1.1, 1., .8) * smoothstep(.12, .4, h);
        float sun = max(dot(d, SUN), 0.);
        vec3 day = mix(vec3(.98, .80, .58), vec3(.34, .52, .74), smoothstep(-.02, .32, h));
        day = mix(day, vec3(.13, .28, .56), smoothstep(.25, .95, h));
        vec3 wisp = vec3(d.x * 2.2, d.y * 7., d.z * 2.2) / (.35 + h);
        float cloud = smoothstep(.5, .78, vn3(wisp) * .55 + vn3(wisp * 2.3 + 4.) * .3 + vn3(wisp * 5.1) * .15);
        day = mix(day, vec3(1.05, .94, .82), cloud * .75 * smoothstep(.02, .16, h));
        day += vec3(1., .72, .4) * (pow(sun, 600.) * 5. + pow(sun, 24.) * .22);
        gl_FragColor = vec4(mix(day, color, uNight), 1.);
      }`.replace('SUN', `vec3(${SUN_DIR.toArray().map((value) => value.toFixed(4))})`),
  });
  return new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 48, 24), material);
}

function createFloor() {
  const material = new THREE.MeshStandardMaterial({ ...Assets.pair('ground', 26), color: 0x8a6a4c, roughness: 1 });
  const floor = new THREE.Mesh(new THREE.RingGeometry(0.01, SKY_RADIUS, 72), material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'floor';
  return floor;
}

/* ------------------------------------------------------ letters in the ash */

const LETTERS = [...'ሀሁሂሃሄህሆ'];
const FIRST_LETTER_AT = 0.15;
const SECONDS_PER_LETTER = 0.6;

class Letters {
  constructor() {
    this.group = new THREE.Group();
    const ash = new THREE.Mesh(
      new THREE.CircleGeometry(9, 64),
      new THREE.MeshStandardMaterial({ ...Assets.pair('soil', 5), color: 0x57504b, roughness: 1 }),
    );
    ash.rotation.x = -Math.PI / 2;
    ash.position.y = 0.01;
    ash.receiveShadow = true;
    this.group.add(ash);

    this.letters = LETTERS.map((letter, i) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), emberMaterial(letter));
      const angle = (i - (LETTERS.length - 1) / 2) * 0.235;
      mesh.position.set(Math.sin(angle) * 4.2, 0.02, 3.2 - Math.cos(angle) * 4.2);
      mesh.rotation.set(-Math.PI / 2, 0, -angle);
      return mesh;
    });
    this.group.add(...this.letters);
  }

  /** Each letter flares as it is drawn, then settles to a steady glow. */
  update(time) {
    this.letters.forEach(({ material }, i) => {
      const age = time - FIRST_LETTER_AT - i * SECONDS_PER_LETTER;
      const flare = 1 + 1.6 * Math.exp(-Math.max(0, age) * 2.2);
      material.opacity = clamp(age * 2.5, 0, 1);
      material.color.setRGB(2.1, 0.85, 0.22).multiplyScalar(flare * (0.92 + 0.08 * Math.sin(time * 5 + i)));
    });
  }
}

function emberMaterial(letter) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.font = '600 190px "Noto Serif Ethiopic"';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.shadowColor = '#fff';
  pen.shadowBlur = 14;
  pen.fillStyle = '#fff';
  pen.fillText(letter, 128, 136);
  return new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
}

/* ---------------------------------------------------------- one table */

class SharedTable {
  constructor(players, stool) {
    this.players = players.slice(0, 8);
    this.group = new THREE.Group();
    this.stool = stool;

    this.group.add(createMesob());
    for (let i = 0; i < 9; i++) {
      // lamps around the circle
      const angle = (i / 9) * Math.PI * 2;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), glow());
      lamp.position.set(Math.sin(angle) * 3.4, 0.12, Math.cos(angle) * 3.4);
      this.group.add(lamp);
    }
    this.seats = this.players.map((_, i) => {
      const angle = (i / this.players.length) * Math.PI * 2 + Math.PI / this.players.length;
      const seat = sized(stool, 0.4);
      seat.position.set(Math.sin(angle) * 1.55, 0, Math.cos(angle) * 1.55);
      this.group.add(seat);
      return angle;
    });
    this.group.traverse((node) => {
      if (node.isMesh) node.castShadow = node.receiveShadow = true;
    });
  }

  begin() {
    this.players.forEach((player, i) => {
      const angle = this.seats[i];
      place(player, Math.sin(angle) * 1.5, 0, Math.cos(angle) * 1.5, angle + Math.PI, i % 3 ? 'sit' : 'sitTalk');
      player.setMood({ smile: 0.7 });
    });
  }
}

/** A copy of a model, standing on the floor at the given height. */
function sized(model, height) {
  const copy = model.clone();
  const box = new THREE.Box3().setFromObject(copy);
  const scale = height / (box.max.y - box.min.y);
  const centre = box.getCenter(new THREE.Vector3());
  copy.scale.multiplyScalar(scale);
  copy.position.set(-centre.x * scale, -box.min.y * scale, -centre.z * scale);
  const group = new THREE.Group();
  group.add(copy);
  return group;
}

/* ------------------------------ Tewodros and the great gun of Magdala */

const ROAD_SLOPE = 0.13; // radians
const WAGON_START = 3;
const HAULING_SPEED = 0.16; // metres a second: the journey took months
const WHEEL_RADIUS = 0.62;
const GUN_BRONZE = { color: 0x5a4a30, metalness: 0.75, roughness: 0.48 };

const ROAD_HEIGHT = 2; // lifts the lower end of the road clear of the floor

/* The lines of the story at which the king moves. */
const STONES_LINE = 2;
const SORROW_LINE = 4;
const MAGDALA_LINE = 5;
const CARRYING = { from: -2.4, to: 3.3, speed: 0.55 };

/** The mortar Sebastopol on its way up the mountain. The king clears stones from the road himself. */
class Tewodros {
  constructor(players, king) {
    this.players = players;
    this.king = king;
    this.group = new THREE.Group();
    this.road = new THREE.Group(); // everything on it shares the slope
    this.road.rotation.x = ROAD_SLOPE;
    this.road.position.y = ROAD_HEIGHT;
    this.wagon = createGunWagon();
    this.ropes = players.map(() => createRope());
    this.burden = createStone(0.2);
    this.road.add(createMountainRoad(), this.wagon, createClearedStones(), ...this.ropes);
    this.group.add(this.road, createAmbas(), this.burden);
  }

  begin() {
    this.haulers = this.players.map((player, i) => {
      const side = i % 2 ? 1 : -1;
      const start = { x: side * (0.62 + (i % 4 > 1 ? 0.18 : 0)), ahead: 3.4 + Math.floor(i / 2) * 1.35 };
      place(player, 0, 0, 0, Math.PI, 'push', 0.7);
      player.setMood({ browDown: 0.7 });
      return { player, side, start };
    });
    this.standAtTheEdge();
    this.update(0, 0);
  }

  /** The king plays his part as the old man reaches each line. */
  turnTo(line) {
    if (line === STONES_LINE) this.carryStone();
    if (line === SORROW_LINE) this.stopCarrying();
    if (line === MAGDALA_LINE) this.standAtTheEdge();
  }

  standAtTheEdge() {
    this.carrying = false;
    this.burden.visible = false;
    const { x, y, z } = this.onRoad(1.9, 5);
    place(this.king, x, y, z, 0.9, 'idle');
    this.king.setMood({ browDown: 0.4 });
  }

  carryStone() {
    this.carrying = true;
    this.burden.visible = true;
    const { x, y, z } = this.onRoad(-2, CARRYING.from);
    place(this.king, x, y, z, 0, 'carryWalk', 0.55);
    this.king.setMood({ browDown: 0.7 });
  }

  stopCarrying() {
    this.carrying = false;
    this.burden.visible = false;
    const { x, y, z } = this.onRoad(-2, CARRYING.to);
    place(this.king, x, y, z, 0.3, 'idle');
    this.king.setMood({ frown: 0.6 });
  }

  update(time, dt) {
    const travelled = time * HAULING_SPEED;
    this.wagon.position.z = WAGON_START - travelled;
    for (const wheel of this.wagon.userData.wheels) wheel.rotation.x = -travelled / WHEEL_RADIUS;
    this.haulers.forEach(({ player, side, start }, i) => {
      const z = this.wagon.position.z - start.ahead;
      player.root.position.copy(this.onRoad(start.x, z));
      const knot = new THREE.Vector3(side * 0.45, 0.75, this.wagon.position.z - 1.5);
      const shoulder = new THREE.Vector3(start.x - side * 0.14, player.height * 0.76, z);
      stretch(this.ropes[i], knot, shoulder);
    });
    if (this.carrying) this.moveBurden(dt);
  }

  moveBurden(dt) {
    const { root, bones } = this.king;
    const z = root.position.z / Math.cos(ROAD_SLOPE) + CARRYING.speed * dt;
    if (z >= CARRYING.to) return this.stopCarrying();
    root.position.copy(this.onRoad(-2, z));
    root.updateMatrixWorld(true);
    const [left, right] = [bones.hand_l, bones.hand_r].map((hand) => this.group.worldToLocal(hand.getWorldPosition(new THREE.Vector3())));
    this.burden.position.lerpVectors(left, right, 0.5);
    this.burden.position.y += 0.1;
    this.burden.position.z += 0.06;
  }

  /** A point of the sloping road, in the picture's own measures. */
  onRoad(x, z) {
    return new THREE.Vector3(x, ROAD_HEIGHT - Math.sin(ROAD_SLOPE) * z, Math.cos(ROAD_SLOPE) * z);
  }
}

function createRope() {
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0x7a5f3c, roughness: 1 }),
  );
  rope.castShadow = true;
  return rope;
}

/** A short, wide gun lying on a heavy wooden wagon. Its mouth looks back down the road. */
function createGunWagon() {
  const wagon = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ ...Assets.pair('planks', 1), color: 0x7a5a3c, roughness: 0.9 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.7, roughness: 0.6 });
  const beam = (width, height, depth, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wood);
    mesh.position.set(x, y, z);
    wagon.add(mesh);
  };
  for (const x of [-0.5, 0.5]) beam(0.2, 0.24, 3.1, x, 0.78, 0);
  for (const z of [-1.3, -0.45, 0.45, 1.3]) beam(1.3, 0.14, 0.24, 0, 0.94, z);

  const outline = [
    [0.001, -1.02],
    [0.34, -0.98],
    [0.5, -0.82],
    [0.52, -0.3],
    [0.57, -0.28],
    [0.57, -0.18],
    [0.62, -0.14],
    [0.62, 0.72],
    [0.69, 0.78],
    [0.69, 0.96],
    [0.62, 1],
    [0.45, 1],
    [0.42, 0.9],
    [0.42, 0.1],
    [0.001, 0.05],
  ].map(([radius, along]) => new THREE.Vector2(radius, along));
  const gun = new THREE.Mesh(
    new THREE.LatheGeometry(outline, 56),
    new THREE.MeshStandardMaterial({ ...GUN_BRONZE, side: THREE.DoubleSide }),
  );
  gun.rotation.x = Math.PI / 2 - 0.3;
  gun.position.set(0, 1.62, 0);
  const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.56, 20), new THREE.MeshStandardMaterial(GUN_BRONZE));
  trunnion.rotation.z = Math.PI / 2;
  trunnion.position.copy(gun.position);
  wagon.add(gun, trunnion);
  for (const x of [-0.7, 0.7]) beam(0.16, 0.75, 0.7, x, 1.25, 0);

  wagon.userData.wheels = [];
  for (const x of [-0.92, 0.92])
    for (const z of [-1.05, 1.05]) {
      const wheel = createWheel(wood, iron);
      wheel.position.set(x, WHEEL_RADIUS, z);
      wagon.userData.wheels.push(wheel);
      wagon.add(wheel);
    }
  wagon.traverse((node) => {
    node.castShadow = node.receiveShadow = true;
  });
  return wagon;
}

function createWheel(wood, iron) {
  const wheel = new THREE.Group();
  const across = (mesh) => {
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };
  wheel.add(across(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.09, 0.075, 10, 36), wood)));
  wheel.add(across(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.025, 0.03, 6, 36), iron)));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 16), wood);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  for (let i = 0; i < 5; i++) {
    const spokes = new THREE.Mesh(new THREE.BoxGeometry(0.07, (WHEEL_RADIUS - 0.1) * 2, 0.08), wood);
    spokes.rotation.x = (i / 5) * Math.PI;
    wheel.add(spokes);
  }
  return wheel;
}

function createMountainRoad() {
  const mountain = new THREE.Group();
  const slope = new THREE.Mesh(new THREE.PlaneGeometry(60, 90, 90, 120), stone(14, 0x8a6a50));
  const { position } = slope.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const beside = Math.max(0, Math.abs(x) - 3);
    const rough = (fbm(x * 0.16 + 7, y * 0.16) * 1.6 + fbm(x * 0.6, y * 0.6 + 3) * 0.5) * Math.min(beside, 4);
    const steep = x < 0 ? Math.min(beside, 7) * 0.85 + Math.max(0, beside - 7) * 0.3 : -beside * 0.6; // a wall on the left, a drop on the right, where the light comes from
    position.setZ(i, steep + rough);
  }
  slope.geometry.computeVertexNormals();
  slope.rotation.x = -Math.PI / 2;
  const track = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 90),
    new THREE.MeshStandardMaterial({ ...Assets.pair('ground', 2, 36), color: 0xa88460, roughness: 1 }),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0.015;
  mountain.add(slope, track);
  for (const mesh of mountain.children) mesh.receiveShadow = true;
  return mountain;
}

function createStone(size) {
  const geometry = new THREE.IcosahedronGeometry(size, 3);
  const { position } = geometry.attributes;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const { x, y, z } = point.clone().divideScalar(size);
    point.multiplyScalar(0.88 + 0.13 * Math.sin(x * 3.1 + y * 2.3) * Math.cos(z * 2.7 - y) + 0.05 * Math.sin(y * 7 + x * 5));
    position.setXYZ(i, point.x * 1.2, point.y * 0.8, point.z);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, stone(1, 0xb09a88));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** The pile beside the road, and a few stones still in the way. */
function createClearedStones() {
  const stones = new THREE.Group();
  const add = (x, y, z, size) => {
    const mesh = createStone(size);
    mesh.position.set(x, y, z);
    mesh.rotation.y = x * 9 + z * 5;
    stones.add(mesh);
  };
  for (let i = 0; i < 9; i++) add(-2.55 - (i % 3) * 0.34, 0.12 + Math.floor(i / 5) * 0.23, 4.3 - (i % 4) * 0.34, 0.19 + (i % 3) * 0.035);
  add(-1.35, 0.08, -1.2, 0.13);
  add(1.6, 0.1, -3, 0.15);
  return stones;
}

/** Flat-topped mountains far away, dark against the last light. */
function createAmbas() {
  const ambas = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0x2a1a18, roughness: 1 });
  for (const [x, z, width, height] of [
    [34, -46, 15, 19],
    [52, -20, 12, 14],
    [14, -62, 9, 24],
    [58, 12, 16, 10],
    [44, 34, 11, 17],
  ]) {
    const amba = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.72, width * 1.25, height, 11, 3), material);
    amba.position.set(x, height / 2 - 6, z);
    amba.rotation.y = x;
    ambas.add(amba);
  }
  return ambas;
}

/* ------------------------------------------------------- the defenders */

const RIDGE = { width: 34, height: 3.2, depth: 9 };
const ridgeHeight = (x) => RIDGE.height * Math.sqrt(Math.max(0, 1 - (x / RIDGE.width) ** 2)) - 0.06;

class Defenders {
  constructor(players) {
    this.players = players;
    this.group = new THREE.Group();
    const ridge = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 40), stone(14, 0x7a5a44));
    ridge.scale.set(RIDGE.width, RIDGE.height, RIDGE.depth);
    ridge.castShadow = ridge.receiveShadow = true;
    this.arms = players.map(() => {
      const shield = new THREE.Group();
      shield.add(gasha(0.31));
      return { spear: spear(), shield };
    });
    this.group.add(ridge, ...this.arms.flatMap((arms) => [arms.spear, arms.shield]));
  }

  begin() {
    this.players.forEach((player, i) => {
      const rank = i - (this.players.length - 1) / 2;
      const x = rank * 1.2;
      place(player, x, ridgeHeight(x), Math.abs(rank) * -0.12 + 0.1, rank * 0.04, 'idle');
      player.setMood({ browDown: 0.8 });
    });
  }

  /** Spears stand upright in the right hand, shields rest at the left hip. */
  update() {
    this.players.forEach((player, i) => {
      player.root.updateMatrixWorld(true);
      const { spear: shaft, shield } = this.arms[i];
      this.moveToHand(shaft, player.bones.hand_r, 0.08);
      this.moveToHand(shield, player.bones.hand_l, 0.14);
    });
  }

  moveToHand(object, hand, forward) {
    this.group.worldToLocal(hand.getWorldPosition(object.position));
    object.position.z += forward;
  }
}
