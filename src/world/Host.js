import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { PLACES, WORLD } from './layout.js';
import { Flag } from './Flag.js';
import { crowdMaterial } from './crowdMesh.js';
import { MARCHERS } from './marchers.js';

const COTTON_TONES = [0xffffff, 0xf2e2c2, 0xe0c9a0, 0xcbb188, 0xb79a74, 0xd8d2c4, 0xa98d6c]; // undyed, earth-stained and smoke-stained
/** Bay, chestnut, dark, grey and dun, as multiples of the bay coat. */
const HORSE_COATS = [
  [1, 1, 1],
  [1.7, 1.15, 0.8],
  [0.42, 0.46, 0.52],
  [3.4, 5.2, 7.4],
  [2.2, 2.3, 1.9],
];

/* The road: the army walks in long files that wind like a river and begin again out of sight. */
const ROAD_LENGTH = 190;
const FILE_GAP = 10;
const FOOT_FILES = 4;
const RIDER_FILES = [-0.7, 0.5, 2.5, 3.7]; // between and beside the files of those on foot
const PROVISIONS_FILE = 1.5;
const RIDING_PACE = 1.2;

const FLAGS = 9;
const NEAR = 34; // metres; closer people are drawn with more detail
const NEAR_LIMIT = { foot: 60, mounted: 20 };
const UP = new THREE.Vector3(0, 1, 0);

/* reused for every person, so that a frame leaves no garbage behind */
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const lean = new THREE.Euler(0, 0, 0, 'YXZ');
const size = new THREE.Vector3();
const place = new THREE.Vector3();
const view = new THREE.Frustum();
const bounds = new THREE.Sphere(new THREE.Vector3(), 2.2);

/** The marching army: hundreds of people on foot and on horseback, women with bread and water, dust and flags. */
export class Host {
  constructor(scene, terrain, fx, strength) {
    Object.assign(this, { scene, terrain, fx, strength, on: false, time: 0, groups: [] });
    /* the crowned Lion of Judah over every regiment: one simulated cloth, many bearers */
    this.banner = new Flag(scene, terrain, PLACES.ridge.x, PLACES.ridge.z - 60, { carried: true, length: 2.1, drop: 1.4, W: 18, H: 12 });
    this.flags = Array.from({ length: FLAGS }, (_, i) => {
      const flag = this.banner.copy(scene, 4.1);
      flag.visible = false;
      flag.userData = {
        along: 8 + i * 21.3,
        across: ((i % 3) - 1) * 0.7,
        file: i % FOOT_FILES,
        side: i % 2 ? 1 : -1,
        pace: 1.2,
        stride: i / FLAGS,
      };
      return flag;
    });
  }

  async load() {
    const random = rng(8);
    const climbing = WORLD === 'alagi';
    for (const marcher of MARCHERS) {
      const count = Math.round(this.strength * (climbing ? marcher.climbing : marcher.share));
      if (!count) continue;
      const { stride, build, pose } = await marcher.create(climbing);
      const people = Array.from({ length: count }, (_, i) => createPerson(marcher, i, count, random));
      const nearLimit = marcher.mounted ? NEAR_LIMIT.mounted : NEAR_LIMIT.foot;
      const near = this.createMesh(build(false), pose, Math.min(count, nearLimit));
      const far = this.createMesh(build(true), pose, count);
      if (!this.groups.length) this.giveFlags(people);
      this.groups.push({ people, stride, mounted: marcher.mounted, near, far });
      await new Promise((done) => setTimeout(done)); // lets the loading screen move
    }
  }

  /** The first people of the first group walk under the flags. */
  giveFlags(people) {
    this.flags.forEach(({ userData: { along, across, file, side, pace } }, i) => {
      if (people[i]) Object.assign(people[i], { along: along - 0.28, across, file, side, pace });
    });
  }

  createMesh(crowd, pose, limit) {
    const geometry = new THREE.BufferGeometry();
    const perPoint = (name, values, count) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, count));
    perPoint('position', crowd.position, 3);
    perPoint('normal', crowd.normal, 3);
    perPoint('color', crowd.color, 3);
    perPoint('aTint', crowd.tint, 1);
    perPoint('aPoint', [...crowd.tint.keys()], 1);
    geometry.setIndex(crowd.index);
    const perPerson = (name, count) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(limit * count), count);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    };
    const stride = perPerson('aStride', 2);
    const tone = perPerson('aTone', 3);
    const coat = perPerson('aCoat', 3);

    const mesh = new THREE.InstancedMesh(geometry, crowdMaterial(crowd.bake(pose)), limit);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);
    return { mesh, limit, stride, tone, coat };
  }

  start() {
    this.on = true;
    this.onStart?.();
    for (const { near, far } of this.groups) near.mesh.visible = far.mesh.visible = true;
    for (const flag of this.flags) flag.visible = true;
  }

  update(dt, eye, camera) {
    if (!this.on) return;
    this.time += dt;
    if (WORLD === 'home' && eye.z > -40) return; // the hills hide the road
    const climbing = WORLD === 'alagi';
    const move = (walker) => (climbing ? this.climb(walker, dt) : this.march(walker));
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    for (const group of this.groups) {
      group.near.mesh.count = group.far.mesh.count = 0;
      for (const person of group.people) this.draw(person, group, move(person), eye);
      for (const { mesh, stride, tone, coat } of [group.near, group.far])
        mesh.instanceMatrix.needsUpdate = stride.needsUpdate = tone.needsUpdate = coat.needsUpdate = true;
    }

    this.banner.tick(dt);
    for (const flag of this.flags) {
      const { along } = flag.userData;
      const { x, z } = move(flag.userData);
      const step = climbing ? 0 : Math.abs(Math.sin(this.time * 3.6 + along)) * 0.04;
      flag.position.set(x, this.terrain.height(x, z) + step, z);
      flag.rotation.set(climbing ? -0.1 : Math.sin(this.time * 1.8 + along) * 0.03, 0, Math.sin(this.time * 1.3 + along) * 0.03);
    }
    if (!climbing && Math.random() < dt * 9) this.raiseDust();
  }

  draw(person, { near, far, mounted, stride }, { x, z, yaw, distance }, eye) {
    place.set(x, this.terrain.height(x, z), z);
    bounds.center.copy(place);
    bounds.center.y += 1;
    if (!view.intersectsSphere(bounds)) return;
    const level = place.distanceTo(eye) < NEAR && near.mesh.count < near.limit ? near : far;
    const i = level.mesh.count++;
    if (mounted) rotation.setFromEuler(lean.set(this.slope(x, z, yaw), yaw, 0));
    else rotation.setFromAxisAngle(UP, yaw);
    level.mesh.setMatrixAt(i, matrix.compose(place, rotation, size.setScalar(person.scale)));
    level.stride.setXY(i, person.stride + distance / stride, person.skin);
    level.tone.setXYZ(i, ...person.tone);
    level.coat.setXYZ(i, ...person.coat);
  }

  /** How far a horse tips forward or back on a hillside. */
  slope(x, z, yaw) {
    const forwardX = Math.sin(yaw) * 0.7;
    const forwardZ = Math.cos(yaw) * 0.7;
    const rise = this.terrain.height(x + forwardX, z + forwardZ) - this.terrain.height(x - forwardX, z - forwardZ);
    return -Math.atan2(rise, 1.4);
  }

  /** Where the road runs, for a file and a distance along it. */
  road({ file, across }, along) {
    const { ridge } = PLACES;
    const bend = Math.sin(along * 0.025 + file * 0.4) * 7;
    return { x: ridge.x + ROAD_LENGTH / 2 - along, z: ridge.z - 42 - file * FILE_GAP + across * 2.6 + bend };
  }

  march(person) {
    const distance = this.time * person.pace;
    const along = (person.along + distance) % ROAD_LENGTH;
    const here = this.road(person, along);
    const ahead = this.road(person, along + 0.5);
    return { x: here.x, z: here.z, yaw: Math.atan2(ahead.x - here.x, ahead.z - here.z), distance };
  }

  /** At Amba Alagi the regiments climb both flanks toward `front`, then hold the ground they have won. */
  climb(person, dt) {
    const { front = 120 } = this;
    person.post ??= climbingPost(person);
    const { post, stride } = person;
    const goal = Math.max(front, front + post.behind - 8);
    const left = post.z - goal;
    if (left > 0.3) {
      const step = Math.min(3.1 * (person.scale ?? 1), 0.6 + left) * dt;
      post.z -= step;
      post.distance += step;
    }
    const x = post.x + Math.sin(post.z * 0.05 + stride * 6) * 2.4;
    return { x, z: post.z, yaw: Math.PI + Math.sin(stride * 40) * 0.25, distance: post.distance };
  }

  raiseDust() {
    const { x, z } = this.road({ across: 0, file: Math.floor(Math.random() * FOOT_FILES) }, Math.random() * ROAD_LENGTH);
    const y = this.terrain.height(x, z) + 0.4;
    this.fx.emit({ x, y, z, vx: 0.5, vy: 0.35, life: 5, s0: 1, s1: 5, a: 0.13, r: 0.8, gr: 0.62, b: 0.42 });
  }
}

function createPerson(marcher, i, count, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const cotton = new THREE.Color(pick(COTTON_TONES)).multiplyScalar(0.82 + random() * 0.3);
  return {
    ...placeOnRoad(marcher, i, count, random),
    side: i % 2 ? 1 : -1,
    mounted: marcher.mounted,
    stride: random(),
    scale: 0.94 + random() * 0.11,
    tone: cotton.toArray(),
    skin: 0.78 + random() * 0.5,
    coat: marcher.mounted ? pick(HORSE_COATS) : HORSE_COATS[0],
  };
}

/** People on foot walk in loose crowds. Riders and women with loads keep an even distance and one pace, so that nobody walks into another. */
function placeOnRoad({ mounted, provisions }, i, count, random) {
  if (mounted) {
    const files = RIDER_FILES.length;
    const gap = ROAD_LENGTH / Math.ceil(count / files);
    const along = (Math.floor(i / files) + (i % files) / files + random() * 0.15) * gap;
    return { along, across: (random() - 0.5) * 0.4, file: RIDER_FILES[i % files], pace: RIDING_PACE };
  }
  if (provisions) {
    const along = ((i + random() * 0.6) * ROAD_LENGTH) / count;
    return { along, across: provisions * 0.3 + (random() - 0.5) * 0.3, file: PROVISIONS_FILE, pace: RIDING_PACE };
  }
  const along = random() * ROAD_LENGTH;
  const pace = 1.14 + random() * 0.12;
  return { along, across: random() + random() + random() - 1.5, file: Math.floor(random() * FOOT_FILES), pace };
}

function climbingPost({ side, along, across, file, stride, mounted }) {
  const progress = along / ROAD_LENGTH;
  const lane = mounted ? 36 : 24 + (file > 1 ? 15 : 0) + Math.abs(across) * 7;
  return { x: side * lane + stride * 5, behind: (1 - progress) * 78, z: 176 - progress * 50, distance: 0 };
}
