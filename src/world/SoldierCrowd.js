import * as THREE from 'three';
import { castCrowdShadow, createCrowd } from './crowdMesh.js';

const NEAR = 20; // metres; closer soldiers are drawn with more detail
const NEAR_LIMIT = 70; // for each kind
const BLEND_SECONDS = 0.14; // from one move into the next

/* reused for every soldier, so that a frame leaves no garbage behind */
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const lean = new THREE.Euler(0, 0, 0, 'YXZ');
const size = new THREE.Vector3();
const view = new THREE.Frustum();
const bounds = new THREE.Sphere(new THREE.Vector3(), 2.2);

/** Draws all soldiers of one kind. A soldier's `motion` says which move is shown, and how far into it. */
export class SoldierCrowd {
  static async create(scene, kind, limit) {
    const body = await kind.create();
    return new SoldierCrowd(scene, body, limit);
  }

  constructor(scene, { height, moves, pose, build }, limit) {
    this.height = height;
    this.moves = {};
    let row = 0;
    for (const [name, move] of Object.entries(moves)) {
      this.moves[name] = { ...move, firstRow: row };
      row += move.frames;
    }
    this.near = createCrowd(scene, build(false), pose, Math.min(limit, NEAR_LIMIT), row);
    this.far = createCrowd(scene, build(true), pose, limit, row);
    castCrowdShadow(this.near);
  }

  static nearDistance = NEAR;

  static look(camera) {
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  begin() {
    this.near.mesh.count = this.far.mesh.count = 0;
  }

  /** `distance` is measured from the eye, `slope` tips a horse on a hillside. */
  draw(soldier, distance, slope = 0) {
    bounds.center.copy(soldier.pos);
    bounds.center.y += 1;
    if (!view.intersectsSphere(bounds)) return;
    const level = distance < SoldierCrowd.nearDistance && this.near.mesh.count < this.near.limit ? this.near : this.far;
    const i = level.mesh.count++;
    rotation.setFromEuler(lean.set(slope, soldier.yaw, 0));
    level.mesh.setMatrixAt(i, matrix.compose(soldier.pos, rotation, size.setScalar(soldier.scale)));
    this.setMoment(level.moment, i, soldier);
    level.tone.setXYZ(i, ...soldier.tone);
    level.coat.setXYZ(i, ...soldier.coat);
  }

  setMoment(moment, i, { motion, skin }) {
    const { firstRow, frames, loops } = this.moves[motion.name];
    const share = loops ? motion.share - Math.floor(motion.share) : Math.min(1, motion.share);
    const frame = share * (loops ? frames : frames - 1);
    const from = Math.min(frames - 1, Math.floor(frame));
    const to = loops ? (from + 1) % frames : Math.min(frames - 1, from + 1);
    motion.row = firstRow + (frame - from > 0.5 ? to : from);
    if (motion.age < BLEND_SECONDS) moment.setXYZW(i, motion.rowBefore, motion.row, motion.age / BLEND_SECONDS, skin);
    else moment.setXYZW(i, firstRow + from, firstRow + to, frame - from, skin);
  }

  finish() {
    for (const { mesh, moment, tone, coat } of [this.near, this.far]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = moment.needsUpdate = tone.needsUpdate = coat.needsUpdate = true;
    }
  }

  hide() {
    this.near.mesh.visible = this.far.mesh.visible = false;
  }
}

/** What a soldier's body is doing. Moves that cover ground advance with the metres walked, others with time. */
export class Motion {
  constructor(name) {
    Object.assign(this, { name, share: Math.random(), age: 1, row: 0, rowBefore: 0 });
  }

  play(name, restart = false) {
    if (this.name === name && !restart) return;
    const bothWalk = ['walk', 'run', 'charge'];
    const keepsStep = bothWalk.includes(name) && bothWalk.includes(this.name);
    if (!keepsStep) this.share = 0;
    this.rowBefore = this.row;
    this.age = 0;
    this.name = name;
  }

  advance({ moves }, dt, metres) {
    const { reach, seconds, loops } = moves[this.name];
    this.age += dt;
    this.share += reach ? metres / reach : dt / seconds;
    if (!loops) this.share = Math.min(1, this.share);
  }

  get isOver() {
    return this.share >= 1;
  }
}
