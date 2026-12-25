// Hair as many thin cards. Each card is a curved strip on which the game paints a tuft of fine strands (src/characters/strands.js).
import * as THREE from 'three';

let seed = 11;
export const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const spread = (amount) => (random() - 0.5) * 2 * amount;

export class Strands {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = []; // across the card, root to tip
    this.tint = []; // from dark (0) to light (1), and a number that makes each card different
    this.index = [];
  }

  /** `outward` is the direction away from the skin; `droop` bends the card down, `curl` sways it from side to side. */
  grow({ root, direction, outward, length, width, shade, droop = 0.3, curl = 0, steps = 5 }) {
    const heading = direction.clone().normalize();
    const across = new THREE.Vector3().crossVectors(heading, outward).normalize();
    const point = root.clone();
    const first = this.position.length / 3;
    const variety = random();
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const facing = new THREE.Vector3().crossVectors(across, heading).normalize();
      const half = (width / 2) * (1 - 0.45 * t * t);
      for (const side of [-1, 1]) {
        this.position.push(...point.clone().addScaledVector(across, side * half));
        this.normal.push(
          ...facing
            .clone()
            .addScaledVector(across, side * 0.5)
            .normalize(),
        );
        this.uv.push((side + 1) / 2, t);
        this.tint.push(THREE.MathUtils.clamp(shade, 0, 1), variety);
      }
      if (step < steps) {
        const a = first + step * 2;
        this.index.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
      point.addScaledVector(heading, length / steps);
      point.y = Math.max(point.y, 0.02);
      heading.addScaledVector(across, curl * Math.sin((t + variety) * 6.3));
      heading.y -= droop / steps;
      heading.normalize();
    }
  }
}

/** Picks points evenly over a surface. Returns a function that gives { point, normal, corners, weights }. */
export function surfaceSampler({ position, normal, index }) {
  const corner = (array, i) => new THREE.Vector3().fromArray(array, i * 3);
  const areas = [];
  let total = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(position, index[i + k]));
    total += b.sub(a).cross(c.sub(a)).length();
    areas.push(total);
  }
  return () => {
    const target = random() * total;
    let low = 0;
    let high = areas.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (areas[middle] < target) low = middle + 1;
      else high = middle;
    }
    const corners = [0, 1, 2].map((k) => index[low * 3 + k]);
    const u = Math.sqrt(random());
    const v = random();
    const weights = [1 - u, u * (1 - v), u * v];
    const blend = (array) => corners.reduce((sum, i, k) => sum.addScaledVector(corner(array, i), weights[k]), new THREE.Vector3());
    return { point: blend(position), normal: blend(normal).normalize(), corners, weights };
  };
}
