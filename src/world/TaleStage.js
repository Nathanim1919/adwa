import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { Character } from '../characters/Character.js';
import { Embroidery } from '../characters/Embroidery.js';
import { gasha, spear } from '../characters/gear.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const SKY_RADIUS = 80;
const PLAYERS = ['fighter', 'guard', 'woman', 'elder', 'youth', 'fighter', 'woman', 'guard', 'warrior', 'youth', 'elder'];
const PLAYERS_ON_SMALL_COMPUTERS = 7;

/**
 * What the children see while the old man tells his story: five pictures under a night sky.
 * One troupe of people plays in all of them, as in a theatre.
 */
export class TaleStage {
  static async create({ crowded = true } = {}) {
    const kinds = crowded ? PLAYERS : PLAYERS.slice(0, PLAYERS_ON_SMALL_COMPUTERS);
    const [basket, stool] = await Promise.all([
      Assets.model('basket'),
      Assets.model('stool'),
      document.fonts.load('200px "Noto Serif Ethiopic"', 'ሀ'),
    ]);
    const players = await Promise.all(kinds.map((kind, i) => Character.create(kind, { scale: 0.97 + (i % 4) * 0.02 })));
    return new TaleStage(players, basket.scene, stool.scene);
  }

  constructor(players, basket, stool) {
    this.group = new THREE.Group();
    this.players = players;
    this.time = 0;
    this.group.add(createSky(), createFloor(), ...players.map((player) => player.root));
    this.pictures = {
      aksum: new Aksum(players),
      lalibela: new Lalibela(players),
      letters: new Letters(),
      table: new SharedTable(players, basket, stool),
      defenders: new Defenders(players),
    };
    for (const picture of Object.values(this.pictures)) this.group.add(picture.group);
  }

  /** Changes the picture. Everyone takes their new place at once. */
  show(name) {
    this.time = 0;
    this.current = this.pictures[name];
    for (const picture of Object.values(this.pictures)) picture.group.visible = picture === this.current;
    for (const player of this.players) player.root.visible = false;
    this.current.begin?.();
  }

  at(x, y, z) {
    return this.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  update(dt) {
    this.time += dt;
    for (const player of this.players) if (player.root.visible) player.update(dt);
    this.current?.update?.(this.time, dt);
  }
}

function place(player, x, y, z, yaw, pose, speed = 1) {
  player.root.position.set(x, y, z);
  player.root.rotation.y = yaw;
  player.root.visible = true;
  player.root.traverse((node) => {
    node.frustumCulled = false;
  });
  player.play(pose, 0, speed);
  player.mixer.update(Math.random() * 2);
}

/** Light of a flame or a lamp; brighter than white, so that it glows. */
const glow = (strength = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6).multiplyScalar(strength), fog: false });

function stone(repeat, color) {
  return new THREE.MeshStandardMaterial({ ...Assets.pair('rock', repeat), color, roughness: 0.95 });
}

/** Night above, ember light along the horizon, and stars. */
function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec3 vDir;
      float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 color = mix(vec3(.62, .20, .045), vec3(.10, .045, .075), smoothstep(0., .22, h));
        color = mix(color, vec3(.010, .012, .035), smoothstep(.15, .6, h));
        vec3 cell = floor(d * 130.);
        float star = step(.9965, hash(cell)) * (1. - smoothstep(.1, .45, length(fract(d * 130.) - .5)));
        color += star * vec3(1.1, 1., .8) * smoothstep(.12, .4, h);
        gl_FragColor = vec4(color, 1.);
      }`,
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

/* ------------------------------------------------- Aksum of the tall stones */

const GREAT_STELE = 24; // metres, as the tallest one standing today
const RAISING_SECONDS = 17;

class Aksum {
  constructor(players) {
    this.players = players;
    this.group = new THREE.Group();
    this.stele = createStele(GREAT_STELE);
    const small = createStele(13);
    small.position.set(-11, 0, -9);
    const smaller = createStele(8);
    smaller.position.set(9.5, 0, -6);
    this.ropes = players.map(() => {
      const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1, 6),
        new THREE.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 1 }),
      );
      rope.castShadow = true;
      return rope;
    });
    this.group.add(this.stele, small, smaller, ...this.ropes);
  }

  begin() {
    this.haulers = this.players.map((player, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      const start = { x: side * (1.5 + row * 0.28), z: 8.5 + row * 1.5 };
      place(player, start.x, 0, start.z, side * 0.05, 'push', 0.8);
      return { player, side, start };
    });
    this.update(0);
  }

  update(time) {
    const raised = smoothstep(time, 0, RAISING_SECONDS);
    this.stele.rotation.x = lerp(-0.85, 0, raised);
    this.stele.updateMatrixWorld(true);
    this.haulers.forEach(({ player, side, start }, i) => {
      player.root.position.z = start.z + raised * 4;
      const knot = this.group.worldToLocal(this.stele.localToWorld(new THREE.Vector3(side * 1.1, GREAT_STELE * 0.7, 0.7)));
      const shoulder = player.root.position.clone().add(new THREE.Vector3(-side * 0.12, player.height * 0.78, 0));
      stretch(this.ropes[i], knot, shoulder);
    });
  }
}

/** Lays a rod of length one between two points. */
function stretch(rod, from, to) {
  const along = to.clone().sub(from);
  rod.position.copy(from).addScaledVector(along, 0.5);
  rod.scale.y = along.length();
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
}

/** A carved stele: a tower of many storeys in one stone, with a false door below and a rounded head. */
function createStele(height) {
  const width = height * 0.125;
  const depth = width * 0.55;
  const facade = paintStele(width, height).material();
  const side = stone(2, 0x9a8f86);
  const shaft = new THREE.BoxGeometry(width, height * 0.93, depth, 1, 12, 1);
  const { position } = shaft.attributes;
  const narrowing = (y) => 1 - 0.28 * (y / height);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) + height * 0.465;
    position.setXYZ(i, position.getX(i) * narrowing(y), y, position.getZ(i) * narrowing(y));
  }
  shaft.computeVertexNormals();
  const top = narrowing(height * 0.93);
  const head = new THREE.CylinderGeometry((width * top) / 2, (width * top) / 2, depth * top, 40, 1, false, -Math.PI / 2, Math.PI);
  head.rotateX(-Math.PI / 2);
  const stele = new THREE.Group();
  const crown = new THREE.Mesh(head, side);
  crown.position.y = height * 0.93;
  stele.add(new THREE.Mesh(shaft, [side, side, side, side, facade, facade]), crown);
  stele.traverse((node) => {
    node.castShadow = node.receiveShadow = true;
  });
  return stele;
}

function paintStele(width, height) {
  const art = new Embroidery(width, height * 0.93, '#8a8078', 1700 / height);
  const storeys = 10;
  const storey = (height * 0.93) / storeys;
  const carve = (x, y, w, h, color, relief) => art.rect(x, y, w, h, color, { height: relief });
  for (let i = 0; i < storeys; i++) {
    const y = i * storey;
    carve(-width / 2, y + storey * 0.02, width, storey * 0.08, '#a0958b', 0.9);
    for (let beam = -4; beam <= 4; beam++) art.circle(beam * width * 0.108, y + storey * 0.17, width * 0.032, '#a89c91', { height: 1 }); // the ends of wooden beams, in stone
    if (i === storeys - 1) break;
    for (const x of [-0.28, 0.28]) {
      const w = width * 0.24;
      carve(width * x - w / 2, y + storey * 0.34, w, storey * 0.46, '#6a615b', 0.05);
      carve(width * x - w * 0.36, y + storey * 0.42, w * 0.72, storey * 0.3, '#3a3431', 0);
      carve(width * x - w * 0.05, y + storey * 0.42, w * 0.1, storey * 0.3, '#8a8078', 0.4);
      carve(width * x - w * 0.36, y + storey * 0.55, w * 0.72, storey * 0.05, '#8a8078', 0.4);
    }
    carve(-width * 0.05, y + storey * 0.26, width * 0.1, storey * 0.7, '#776d66', 0.1);
  }
  const door = (storeys - 1) * storey;
  carve(-width * 0.2, door + storey * 0.26, width * 0.4, storey * 0.7, '#a0958b', 0.8);
  carve(-width * 0.14, door + storey * 0.34, width * 0.28, storey * 0.62, '#4a423d', 0);
  art.ring(0, door + storey * 0.66, width * 0.03, width * 0.012, '#a0958b', { metal: false });
  return art;
}

/* ----------------------------------------- Lalibela, who built downward */

const PIT = { half: 10.5, depth: 11 };
const CHURCH = { reach: 5.6, arm: 2.45 };

class Lalibela {
  constructor(players) {
    this.players = players;
    this.group = new THREE.Group();
    this.group.add(...createPit(), createChurch());
    this.lamps = Array.from({ length: 16 }, (_, i) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow(1.2));
      lamp.userData = { angle: i * 2.4, radius: 7 + (i % 3) * 0.9, height: (i * 1.7) % 9, pace: 0.05 + (i % 4) * 0.02 };
      return lamp;
    });
    this.group.add(...this.lamps);
  }

  begin() {
    const rim = PIT.half + 0.9;
    const places = [
      [-3.2, -rim, 0.1],
      [-1.9, -rim - 0.3, -0.1],
      [4.6, -rim, -0.3],
      [-rim, 2.2, 1.5],
      [-rim - 0.3, 3.7, 1.7],
      [rim, -3.4, -1.5],
    ];
    this.players.slice(0, places.length).forEach((player, i) => place(player, places[i][0], PIT.depth, places[i][1], places[i][2], 'idle'));
  }

  /** The lamps of those who, the old ones say, worked on through the night. */
  update(time) {
    for (const lamp of this.lamps) {
      const { angle, radius, height, pace } = lamp.userData;
      const turn = angle + time * pace;
      lamp.position.set(Math.sin(turn) * radius, 1 + height + Math.sin(time * 0.6 + angle) * 0.7, Math.cos(turn) * radius);
    }
  }
}

function createPit() {
  const { half, depth } = PIT;
  const rock = stone(0.12, 0xd0a080);
  const ground = new THREE.Shape(
    [
      [-60, -60],
      [60, -60],
      [60, 60],
      [-60, 60],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  ground.holes.push(
    new THREE.Path(
      [
        [-half, -half],
        [-half, half],
        [half, half],
        [half, -half],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    ),
  );
  const surface = new THREE.Mesh(new THREE.ShapeGeometry(ground), rock);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = depth;

  const wallRock = stone(3, 0xc08a6c);
  const walls = [0, 1, 2, 3].map((side) => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, depth, 60, 24), wallRock);
    const { position } = wall.geometry.attributes;
    for (let i = 0; i < position.count; i++)
      position.setZ(
        i,
        Math.sin(position.getX(i) * 1.7 + position.getY(i)) * 0.1 + Math.sin(position.getY(i) * 5.3 + position.getX(i) * 0.6) * 0.05,
      );
    wall.geometry.computeVertexNormals();
    wall.rotation.y = (side * Math.PI) / 2;
    wall.position.set(-Math.sin(wall.rotation.y) * half, depth / 2, -Math.cos(wall.rotation.y) * half);
    return wall;
  });
  for (const mesh of [surface, ...walls]) mesh.castShadow = mesh.receiveShadow = true;
  return [surface, ...walls];
}

/** The outline of a cross with four equal arms. */
function crossShape(reach, arm) {
  return new THREE.Shape(
    [
      [-arm, -reach],
      [arm, -reach],
      [arm, -arm],
      [reach, -arm],
      [reach, arm],
      [arm, arm],
      [arm, reach],
      [-arm, reach],
      [-arm, arm],
      [-reach, arm],
      [-reach, -arm],
      [-arm, -arm],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
}

/** The church of Saint George: one block of living rock in the shape of a cross. */
function createChurch() {
  const { reach, arm } = CHURCH;
  const rock = stone(0.16, 0xd8a684);
  const church = new THREE.Group();
  const paleRock = stone(0.16, 0xffe2c0); // the crosses on the roof catch the light
  const layer = (outer, inner, from, height, hollow = 0) => {
    const shape = crossShape(outer, inner);
    if (hollow)
      shape.holes.push(
        new THREE.Path(
          crossShape(outer - hollow, inner - hollow)
            .getPoints()
            .reverse(),
        ),
      );
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }), hollow ? paleRock : rock);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = from;
    church.add(mesh);
  };
  const top = PIT.depth - 0.4;
  for (const [i, extra] of [0.75, 0.5, 0.25].entries()) layer(reach + extra, arm + extra, i * 0.35, 0.35); // steps at the foot
  layer(reach, arm, 1, top - 1);
  for (const y of [3.4, 5.9, 8.4]) layer(reach + 0.1, arm + 0.1, y, 0.22);
  for (const [i, share] of [1, 0.72, 0.44].entries()) layer(reach * share, arm * share, top, 0.34 - i * 0.05, 0.42 * share + 0.08); // crosses within a cross on the roof

  const window = createWindow();
  for (let side = 0; side < 4; side++) {
    const wing = new THREE.Group();
    wing.rotation.y = (side * Math.PI) / 2;
    for (const y of [4.3, 6.8]) {
      for (const x of [-1.1, 1.1])
        wing.add(
          window
            .clone()
            .translateX(x)
            .translateY(y)
            .translateZ(reach + 0.02),
        );
    }
    church.add(wing);
  }
  church.traverse((node) => {
    if (node.isMesh) node.castShadow = node.receiveShadow = true;
  });
  return church;
}

/** A small window with a pointed head, lit from inside. */
function createWindow() {
  const outline = (w, h) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w, 0);
    shape.lineTo(-w, h * 0.6);
    shape.quadraticCurveTo(-w, h * 0.85, 0, h);
    shape.quadraticCurveTo(w, h * 0.85, w, h * 0.6);
    shape.lineTo(w, 0);
    return shape;
  };
  const window = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outline(0.46, 1.35), { depth: 0.08, bevelEnabled: false }), stone(1, 0xa86a50));
  const light = new THREE.Mesh(new THREE.ShapeGeometry(outline(0.3, 1.1)), glow(0.6));
  light.position.set(0, 0.1, 0.085);
  window.add(frame, light);
  return window;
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
  constructor(players, basket, stool) {
    this.players = players.slice(0, 8);
    this.group = new THREE.Group();
    this.stool = stool;

    const mesob = sized(basket, 0.62);
    const bread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.03, 48),
      new THREE.MeshStandardMaterial({ ...Assets.pair('plaster', 2), color: 0xb79a78, roughness: 1 }),
    );
    bread.position.y = 0.64;
    this.group.add(mesob, bread);
    for (let i = 0; i < 6; i++) {
      // the stews
      const stew = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 16, 8),
        new THREE.MeshStandardMaterial({ color: [0x8a2a14, 0xc08a2a, 0x4a5a24][i % 3], roughness: 0.5 }),
      );
      stew.scale.y = 0.25;
      stew.position.set(Math.sin(i * 1.05) * 0.3, 0.66, Math.cos(i * 1.05) * 0.3);
      this.group.add(stew);
    }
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
