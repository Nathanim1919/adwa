import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { Character } from '../characters/Character.js';
import { Embroidery } from '../characters/Embroidery.js';
import { gasha, hold, spear } from '../characters/gear.js';
import { createMenelik, createNoble, createTaytu, seatedHeight } from '../characters/royals.js';
import {
  createCarpet,
  createDrum,
  createThrone,
  createUmbrella,
  gildedMaterial,
  processionalCross,
  velvetMaterial,
} from './courtFurniture.js';
import { Lion } from './Lion.js';

const HALL = { radius: 5.4, height: 5.2, posts: 9 };
const DAIS = 0.42; // height of the platform the thrones stand on
const THRONE_X = 0.86;
const UMBRELLA_LEAN = 0.35; // radians toward the throne
const UNSEEN_FAR_AWAY = ['teeth', 'lashes'];

/**
 * The Emperor's audience hall: Menelik II and Taytu on their thrones, with umbrella bearers, lions, guards and nobles.
 * Everything stands in `group`; `at` turns a point of the hall into a point of the world.
 */
export class Court {
  /** `crowded` adds the people only strong computers can afford. */
  static async create({ crowded = true } = {}) {
    const court = new Court();
    await court.enthrone();
    await Promise.all([
      court.placeBearers(),
      court.placeLions(),
      court.placeGuards(),
      court.placeDrummer(),
      crowded && court.placeNobles(),
    ]);
    return court;
  }

  constructor() {
    this.group = new THREE.Group();
    this.people = [];
    this.lions = [];
    this.umbrellas = [];
    this.group.add(...createHall(), ...createDais());
  }

  async enthrone() {
    [this.emperor, this.empress] = await Promise.all([createMenelik(), createTaytu()]);
    for (const [ch, side, velvet] of [
      [this.emperor, -1, 0x6d1016],
      [this.empress, 1, 0x1d4a3a],
    ]) {
      const throne = await createThrone({ seat: seatedHeight(ch, 'pelvis') - 0.08, back: side < 0 ? 1.86 : 1.72, velvet });
      throne.position.set(side * THRONE_X, DAIS, -0.35);
      throne.rotation.y = -side * 0.12;
      this.group.add(throne);
      this.add(ch, side * THRONE_X, -0.17, -side * 0.12, 'sit', DAIS);
    }
  }

  /** People in the background, drawn without the details nobody can see from the camera. */
  addExtra(ch, ...place) {
    ch.model.traverse((node) => {
      if (UNSEEN_FAR_AWAY.includes(node.name)) node.visible = false;
      if (node.name === 'fur') node.castShadow = false;
    });
    return this.add(ch, ...place);
  }

  add(ch, x, z, yaw, pose, y = 0) {
    ch.root.position.set(x, y, z);
    ch.root.rotation.y = yaw;
    ch.root.traverse((node) => {
      node.frustumCulled = false;
    });
    ch.play(pose, 0);
    ch.mixer.update(Math.random() * 3); // so that nobody moves in step
    this.group.add(ch.root);
    this.people.push(ch);
    return ch;
  }

  async placeBearers() {
    for (const [side, cloth, trim] of [
      [-1, 0x7d1117, 0x1d5238],
      [1, 0x1d5238, 0x7d1117],
    ]) {
      const tint = { sash: 0x8a6a22, netela: 0xf4edde, tunic: 0xeee5d0, trousers: 0xe9e2d2 };
      const bearer = this.addExtra(
        await Character.create(side < 0 ? 'guard' : 'youth', { tint }),
        side * (THRONE_X + 1.0),
        -0.72,
        -side * 0.35,
        'torch',
        DAIS,
      );
      const umbrella = createUmbrella(cloth, trim);
      this.group.add(umbrella);
      this.umbrellas.push({ umbrella, hand: bearer.bones.hand_l, side });
    }
  }

  async placeLions() {
    for (const side of [-1, 1]) {
      const lion = await Lion.create();
      lion.group.position.set(side * 2.15, 0.005, 0.95);
      lion.group.rotation.y = -side * 0.42;
      this.group.add(lion.group);
      this.lions.push(lion);
    }
  }

  /** Veterans in the lion-mane headdress, with spear and shield. */
  async placeGuards() {
    for (const side of [-1, 1]) {
      const guard = this.addExtra(await Character.create('warrior', { scale: 1.02 }), side * 3.25, 0.15, -side * 0.55, 'torch');
      const weapon = spear();
      hold(guard, weapon);
      const shield = new THREE.Group();
      shield.add(gasha(0.33));
      shield.position.set(0, 0, 0.02);
      hold(guard, shield, 'l');
    }
  }

  async placeDrummer() {
    const drum = createDrum();
    drum.position.set(-3.55, 0, 1.75);
    this.group.add(drum);
    this.drummer = this.addExtra(await createNoble('fighter', '#23402f'), -4.1, 1.55, 1.25, 'idle');
  }

  async placeNobles() {
    const places = [
      ['elder', '#1f3f5a', 3.75, 1.5, -1.05],
      ['fighter', '#5a1a3a', 4.05, 2.35, -1.3],
      ['elder', '#6a4a14', -4.05, 2.75, 1.35],
    ];
    for (const [kind, cloth, x, z, yaw] of places) this.addExtra(await createNoble(kind, cloth), x, z, yaw, 'idle');
  }

  at(x, y, z) {
    return this.group.localToWorld(new THREE.Vector3(x, y, z));
  }

  /** The drummer strikes, bending over the drum. */
  strikeDrum() {
    this.drummer.once('interact', { speed: 1.7, start: 0.1, end: 0.6, fade: 0.1, out: 0.25 });
  }

  update(dt) {
    for (const ch of this.people) ch.update(dt);
    for (const lion of this.lions) lion.update(dt);
    this.group.updateMatrixWorld(true);
    for (const { umbrella, hand, side } of this.umbrellas) {
      const grip = this.group.worldToLocal(hand.getWorldPosition(new THREE.Vector3()));
      umbrella.position.copy(grip);
      umbrella.rotation.set(0.05, 0, side * UMBRELLA_LEAN);
    }
  }
}

/* ------------------------------------------------------------ the building */

function createHall() {
  const posts = Array.from({ length: HALL.posts }, (_, i) => Math.PI / 2 + (i / (HALL.posts - 1)) * Math.PI); // from right to left, behind the thrones
  return [createCurtain(), createCanopy(), createFrieze(), ...posts.flatMap(createPost), ...createSwags(posts), ...createBanners()];
}

/** Blue velvet all around, in deep folds, as behind the Emperor in his portrait. */
function createCurtain() {
  const geometry = new THREE.CylinderGeometry(HALL.radius, HALL.radius, HALL.height, 360, 1, true);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const angle = Math.atan2(position.getX(i), position.getZ(i));
    const fold = 1 + 0.018 * Math.sin(angle * 70) + 0.01 * Math.sin(angle * 29 + 1);
    position.setX(i, position.getX(i) * fold);
    position.setZ(i, position.getZ(i) * fold);
  }
  geometry.computeVertexNormals();
  const curtain = new THREE.Mesh(geometry, velvetMaterial(0x24505f, 14));
  curtain.position.y = HALL.height / 2 - 0.05;
  curtain.receiveShadow = true;
  return curtain;
}

/** The tent roof: stripes of the flag's colours rising to a point. */
function createCanopy() {
  const stripes = document.createElement('canvas');
  stripes.width = 768;
  stripes.height = 4;
  const pen = stripes.getContext('2d');
  const colors = ['#1d5238', '#b98a2a', '#7a1218', '#b98a2a'];
  for (let i = 0; i < 48; i++) {
    pen.fillStyle = colors[i % 4];
    pen.fillRect(i * 16, 0, 16, 4);
  }
  const map = new THREE.CanvasTexture(stripes);
  map.colorSpace = THREE.SRGBColorSpace;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(HALL.radius * 1.04, 1.9, 96, 1, true),
    new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.BackSide }),
  );
  roof.position.y = HALL.height + 0.85;
  return roof;
}

/** A painted band under the roof, in the pattern of a tibeb border. */
function createFrieze() {
  const length = HALL.radius * Math.PI * 2;
  const height = 0.42;
  const tile = 0.6;
  const art = new Embroidery(tile, height, '#6d1118', 420);
  art.rect(-tile / 2, 0, tile, 0.05, '#c8922c', { metal: true });
  art.rect(-tile / 2, height - 0.05, tile, 0.05, '#c8922c', { metal: true });
  for (const x of [-0.15, 0.15]) {
    art.star(x, height / 2, 0.13, 0.075, 4, '#c8922c', { metal: true });
    art.star(x, height / 2, 0.085, 0.045, 4, '#1d5238');
    art.star(x, height / 2, 0.035, 0.018, 4, '#e3b955', { metal: true });
  }
  const material = art.material();
  for (const texture of [material.map, material.bumpMap]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.repeat.x = Math.round(length / tile);
  }
  const frieze = new THREE.Mesh(new THREE.CylinderGeometry(HALL.radius - 0.16, HALL.radius - 0.16, height, 96, 1, true), material);
  frieze.position.y = 3.95;
  return frieze;
}

function createPost(angle) {
  const gold = gildedMaterial();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a1418, roughness: 0.55 });
  const post = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 3.8, 20), wood);
  shaft.position.y = 1.9;
  post.add(shaft);
  for (const y of [0.08, 0.3, 1.25, 1.32, 2.5, 2.57, 3.45, 3.7]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.045, 20), gold);
    ring.position.y = y;
    post.add(ring);
  }
  const cross = processionalCross(0.42, gold);
  cross.position.set(0, 3.0, 0.1);
  post.add(cross);
  const radius = HALL.radius - 0.24;
  post.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
  post.rotation.y = angle + Math.PI;
  post.traverse((node) => {
    node.receiveShadow = true;
  });
  return [post];
}

/** Crimson cloth hanging in curves from post to post, edged with gold cords. */
function createSwags(posts) {
  const velvet = velvetMaterial(0x7a1218, 5);
  const gold = gildedMaterial();
  const radius = HALL.radius - 0.2;
  return posts.slice(1).flatMap((to, n) => {
    const from = posts[n];
    const geometry = new THREE.PlaneGeometry(1, 1, 40, 12);
    const { position } = geometry.attributes;
    const edge = [];
    for (let i = 0; i < position.count; i++) {
      const across = position.getX(i) + 0.5;
      const down = 0.5 - position.getY(i);
      const sag = Math.sin(across * Math.PI);
      const angle = THREE.MathUtils.lerp(from, to, across);
      const depth = radius - 0.05 - Math.sin(down * 22) * 0.03 * sag;
      const y = 3.78 - down * (0.16 + 0.5 * sag) - 0.12 * sag;
      position.setXYZ(i, Math.sin(angle) * depth, y, Math.cos(angle) * depth);
      if (down > 0.999) edge.push(new THREE.Vector3(Math.sin(angle) * (depth - 0.02), y, Math.cos(angle) * (depth - 0.02)));
    }
    geometry.computeVertexNormals();
    const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 40, 0.018, 6), gold);
    return [new THREE.Mesh(geometry, velvet), cord];
  });
}

/** Green, yellow and red pennants on gilded lances beside the thrones. */
function createBanners() {
  const gold = gildedMaterial();
  return [-1, 1].map((side) => {
    const banner = new THREE.Group();
    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 3.5, 10), gold);
    lance.position.y = 1.75;
    const cross = processionalCross(0.28, gold);
    cross.position.y = 3.62;
    banner.add(lance, cross);
    [0x1f6a3a, 0xc99a2e, 0x8c1219].forEach((color, i) => {
      const geometry = new THREE.PlaneGeometry(0.24, 1.9, 6, 24);
      const { position } = geometry.attributes;
      for (let v = 0; v < position.count; v++) position.setZ(v, Math.sin(position.getX(v) * 16 + position.getY(v) * 2.2 + i * 1.5) * 0.045);
      geometry.computeVertexNormals();
      const strip = new THREE.Mesh(geometry, velvetMaterial(color, 3));
      strip.position.set(side * (0.13 + i * 0.235), 2.42, 0);
      strip.castShadow = strip.receiveShadow = true;
      banner.add(strip);
    });
    banner.position.set(side * 2.35, 0, -2.35);
    return banner;
  });
}

function createDais() {
  const gold = gildedMaterial();
  const step = (width, depth, height, z) => {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({ ...Assets.pair('linen', 8), color: 0x5a1015, roughness: 0.95 }),
    );
    block.position.set(0, height / 2, z);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, 0.035, 0.03), gold);
    lip.position.set(0, height - 0.02, z + depth / 2 + 0.005);
    block.castShadow = block.receiveShadow = true;
    return [block, lip];
  };
  const ground = new THREE.Mesh(
    new THREE.CylinderGeometry(HALL.radius + 0.4, HALL.radius + 0.4, 2, 64),
    new THREE.MeshStandardMaterial({ ...Assets.pair('linen', 12), color: 0x4a2d1c, roughness: 1 }),
  );
  ground.position.y = -1.012;
  ground.receiveShadow = true;
  const carpet = createCarpet(7.4, 6.4);
  carpet.position.set(0, 0.002, 1.7);
  const runner = createCarpet(1.5, 4.6, { field: '#1f4a38', border: '#6d1118' });
  runner.position.set(0, 0.006, 2.9);
  const top = createCarpet(4.3, 1.9);
  top.position.set(0, DAIS + 0.004, -0.55);
  return [
    ground,
    carpet,
    runner,
    top,
    ...step(4.6, 2.2, DAIS, -0.55),
    ...step(4.0, 0.36, DAIS * 0.66, 0.72),
    ...step(3.4, 0.36, DAIS * 0.33, 1.06),
  ];
}
