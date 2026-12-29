import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { Character } from '../characters/Character.js';
import { gasha, spear } from '../characters/gear.js';
import { createTewodros } from '../characters/royals.js';
import { NOISE } from '../characters/materials.js';
import { SUN_DIR } from './Atmosphere.js';
import { Particles } from './Effects.js';
import { createMesob } from './Feast.js';
import { Aksum } from './tale/Aksum.js';
import { BurningGondar, Gondar } from './tale/Gondar.js';
import { Lalibela } from './tale/Lalibela.js';
import { Maqdala } from './tale/Maqdala.js';
import { Sebastopol } from './tale/Sebastopol.js';
import { HOURS, glow, place, stone } from './tale/staging.js';

const { clamp } = THREE.MathUtils;
const SKY_RADIUS = 80;
const PLAYERS = ['fighter', 'guard', 'woman', 'elder', 'youth', 'fighter', 'woman', 'guard', 'warrior', 'youth', 'elder'];
const PLAYERS_ON_SMALL_COMPUTERS = 7;

/**
 * What the children see while the old man tells his story: nine pictures, by day, by night and in a storm.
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
    await stage.build(Gondar, 'gondar', crowded);
    await stage.build(Sebastopol, 'sebastopol', crowded);
    await stage.build(BurningGondar, 'burningGondar', crowded, stage.pictures.gondar);
    await stage.build(Maqdala, 'maqdala', crowded);
    return stage;
  }

  constructor(players, king, stool) {
    this.group = new THREE.Group();
    this.king = king;
    this.players = [...players, king];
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
      defenders: new Defenders(players),
    };
    for (const picture of Object.values(this.pictures)) this.group.add(picture.group);
  }

  /** Adds a picture with a whole country and many people in it. */
  async build(Picture, name, crowded, earlier) {
    const picture = await Picture.create(this.players.slice(0, -1), this.dust, crowded, this.lamps, this.king, earlier);
    picture.onThud = () => this.onThud?.();
    picture.onSound = (sound) => this.onSound?.(sound);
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
    const { uNight, uStorm } = this.sky.material.uniforms;
    uNight.value = this.light.night;
    uStorm.value = this.light.storm ?? 0;
  }

  at(x, y, z) {
    return this.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  update(dt) {
    this.time += dt;
    for (const player of this.players) if (player.root.visible) player.update(dt);
    this.current?.update?.(this.time, dt);
    this.dust.update(dt);
    this.sky.material.uniforms.uFlash.value = this.current?.flash ?? 0;
  }
}

/** By night: ember light along the horizon, and stars. By day: a high, warm sky with thin clouds. In a storm: dark clouds over a strip of gold. */
function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uNight: { value: 1 }, uStorm: { value: 0 }, uFlash: { value: 0 } },
    vertexShader:
      'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec3 vDir;
      uniform float uNight, uStorm, uFlash;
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
        vec3 roll = vec3(d.x * 1.7, d.y * 4.2, d.z * 1.7) / (.28 + h) + 40.; // the noise is mirrored around zero
        float mass = vn3(roll) * .55 + vn3(roll * 2.1 + 7.) * .3 + vn3(roll * 4.6 + 2.) * .15;
        vec3 storm = mix(vec3(.045, .052, .07), vec3(.27, .27, .30), smoothstep(.3, .75, mass));
        vec3 opening = mix(vec3(.72, .33, .14), vec3(1.75, 1.0, .42), pow(sun, 4.)) * (.72 + .5 * vn3(vec3(d.x * 3., d.y * 26., d.z * 3.)));
        float gap = (1. - smoothstep(.0, .06 + .3 * mass * mass, h)) * smoothstep(-.35, .75, dot(normalize(d.xz + 1e-4), normalize(SUN.xz)));
        storm = mix(storm, opening, gap) + vec3(.75, .85, 1.15) * uFlash * smoothstep(.35, .8, mass) * .9;
        day = mix(day, storm, smoothstep(0., .9, uStorm));
        gl_FragColor = vec4(mix(day, color, uNight), 1.);
      }`.replaceAll('SUN', `vec3(${SUN_DIR.toArray().map((value) => value.toFixed(4))})`),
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
