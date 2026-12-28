import * as THREE from 'three';

const GRAVITY = 9.81;
const AIR = 0.985; // share of its speed that a point of the rope keeps in each step
const STEP = 1 / 90;
const STIFFNESS = 14; // times per step that the rope is pulled back to its length
const SIDES = 6;

/** A heavy rope: it hangs, tightens, swings and falls to the ground by its own weight. */
export class Rope {
  constructor({ free = 20, held = 8, radius = 0.025 } = {}) {
    this.points = Array.from({ length: free }, () => new THREE.Vector3());
    this.before = this.points.map((point) => point.clone());
    this.held = Array.from({ length: held }, () => new THREE.Vector3());
    this.radius = radius;
    this.waiting = 0;
    this.mesh = createTube(free + held);
  }

  /** Lays the rope straight between two points. */
  lay(from, to) {
    this.points.forEach((point, i) => point.lerpVectors(from, to, i / (this.points.length - 1)));
    this.points.forEach((point, i) => this.before[i].copy(point));
  }

  /** The rope runs from the knot to the first hand, `length` metres long; `held` is its course after that. */
  update(dt, knot, hand, length) {
    this.waiting = Math.min(this.waiting + dt, 0.1);
    for (; this.waiting >= STEP; this.waiting -= STEP) this.step(knot, hand, length / (this.points.length - 1));
    this.draw();
  }

  step(knot, hand, link) {
    const last = this.points.length - 1;
    const move = new THREE.Vector3();
    this.points.forEach((point, i) => {
      move.subVectors(point, this.before[i]).multiplyScalar(AIR);
      this.before[i].copy(point);
      point.add(move);
      point.y -= GRAVITY * STEP * STEP;
    });
    for (let round = 0; round < STIFFNESS; round++) {
      this.points[0].copy(knot);
      this.points[last].copy(hand);
      for (let i = 0; i < last; i++) {
        const [a, b] = [this.points[i], this.points[i + 1]];
        move.subVectors(b, a);
        const stretched = move.length();
        if (stretched <= link) continue; // a rope pulls, but it never pushes
        move.multiplyScalar(((stretched - link) / stretched) * 0.5);
        a.add(move);
        b.sub(move);
      }
      for (const point of this.points) point.y = Math.max(point.y, this.radius);
    }
    this.points[0].copy(knot);
    this.points[last].copy(hand);
  }

  draw() {
    const course = [...this.points, ...this.held];
    const { position, normal } = this.mesh.geometry.attributes;
    const [ahead, across, up, out] = [0, 0, 0, 0].map(() => new THREE.Vector3());
    course.forEach((point, i) => {
      ahead.subVectors(course[Math.min(i + 1, course.length - 1)], course[Math.max(i - 1, 0)]).normalize();
      across.set(0, 1, 0).cross(ahead).normalize();
      up.crossVectors(ahead, across);
      for (let side = 0; side <= SIDES; side++) {
        const angle = (side / SIDES) * Math.PI * 2;
        out.copy(across).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
        const at = i * (SIDES + 1) + side;
        normal.setXYZ(at, out.x, out.y, out.z);
        position.setXYZ(at, point.x + out.x * this.radius, point.y + out.y * this.radius, point.z + out.z * this.radius);
      }
    });
    position.needsUpdate = normal.needsUpdate = true;
  }
}

function createTube(length) {
  const geometry = new THREE.BufferGeometry();
  const count = length * (SIDES + 1);
  for (const name of ['position', 'normal'])
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const corners = [];
  for (let i = 0; i < length - 1; i++)
    for (let side = 0; side < SIDES; side++) {
      const here = i * (SIDES + 1) + side;
      const next = here + SIDES + 1;
      corners.push(here, here + 1, next, here + 1, next + 1, next);
    }
  geometry.setIndex(corners);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x7d6442, roughness: 1 }));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  return mesh;
}
