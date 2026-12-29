import * as THREE from 'three';

const DROPS = 900;
const AREA = { width: 44, height: 22 };
const FALLING = 21; // metres a second
const STREAK = 0.62;
const SLANT = 0.16;

/** Rain in short bright streaks around the stage. `strength` goes from 0 to 1. */
export class Rain {
  constructor(random) {
    this.drops = Array.from({ length: DROPS }, () => [
      (random() - 0.5) * AREA.width,
      random() * AREA.height,
      (random() - 0.5) * AREA.width,
      0.8 + random() * 0.5,
    ]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.LineBasicMaterial({ color: 0xb9c6d2, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.lines = new THREE.LineSegments(geometry, this.material);
    this.lines.frustumCulled = false;
  }

  update(dt, strength) {
    this.lines.visible = strength > 0.01;
    this.material.opacity = 0.34 * strength;
    if (!this.lines.visible) return;
    const { position } = this.lines.geometry.attributes;
    this.drops.forEach((drop, i) => {
      drop[1] -= FALLING * drop[3] * dt;
      if (drop[1] < -2) drop[1] += AREA.height;
      const [x, y, z] = drop;
      position.setXYZ(i * 2, x, y, z);
      position.setXYZ(i * 2 + 1, x + SLANT * STREAK, y + STREAK, z);
    });
    position.needsUpdate = true;
  }
}

const BIRDS = 16;

/** Birds that a shot drives up from the cliff. */
export class Birds {
  constructor(random) {
    this.group = new THREE.Group();
    this.random = random;
    const wing = new THREE.BufferGeometry();
    wing.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.14, 0.62, 0.02, -0.05, 0, 0, -0.12, 0.62, 0.02, -0.05, 0.3, 0, -0.17], 3),
    );
    wing.computeVertexNormals();
    const black = new THREE.MeshBasicMaterial({ color: 0x15110f, side: THREE.DoubleSide, fog: false });
    this.birds = Array.from({ length: BIRDS }, () => {
      const bird = new THREE.Group();
      const wings = [1, -1].map((side) => {
        const mesh = new THREE.Mesh(wing, black);
        mesh.scale.x = side;
        bird.add(mesh);
        return mesh;
      });
      bird.add(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 5).rotateX(Math.PI / 2), black));
      this.group.add(bird);
      return { bird, wings };
    });
    this.group.visible = false;
  }

  /** They rise from `origin` and fly away toward `direction`. */
  fly(origin, direction) {
    this.time = 0;
    this.group.visible = true;
    for (const each of this.birds) {
      const spread = () => (this.random() - 0.5) * 5;
      each.from = origin.clone().add(new THREE.Vector3(spread(), spread() * 0.4, spread()));
      each.speed = direction
        .clone()
        .multiplyScalar(4 + this.random() * 2)
        .add(new THREE.Vector3(spread() * 0.5, 2.2 + this.random() * 1.6, spread() * 0.5));
      each.beat = 11 + this.random() * 4;
      each.bird.rotation.y = Math.atan2(each.speed.x, each.speed.z);
    }
  }

  update(dt) {
    if (!this.group.visible) return;
    this.time += dt;
    for (const { bird, wings, from, speed, beat } of this.birds) {
      bird.position.copy(from).addScaledVector(speed, this.time);
      wings.forEach((wing, i) => {
        wing.rotation.z = (i ? -1 : 1) * Math.sin(this.time * beat) * 0.7;
      });
    }
    if (this.time > 14) this.group.visible = false;
  }
}
