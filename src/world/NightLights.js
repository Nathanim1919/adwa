import * as THREE from 'three';
import { rng } from '../core/noise.js';

const CAMP_FIRES = 90;
const LANTERNS = 44;
const LANTERN_GAP = 1.9; // metres between two lanterns of the column
const COLUMN_PACE = 1.1;
const LOST_GROUPS = 3; // the other brigades, far apart
const LOST_LANTERNS = 16;

/** The army's fires around the camp, and the lanterns of the Italian column. Points of light only: nothing here lights the ground. */
export class NightLights {
  /** `route` is the road of the column, and `lost` the places of the other brigades: lists of [x, z]. */
  constructor(scene, terrain, { camp, route, lost }) {
    this.terrain = terrain;
    this.time = 0;
    this.route = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    this.routeLength = this.route.getLength();
    this.walked = 0;
    this.marching = false;
    this.fires = createLights(scene, CAMP_FIRES, 1.5, 0xff8a3a);
    this.lanterns = createLights(scene, LANTERNS, 2.1, 0xffd28a);
    this.lost = createLights(scene, LOST_GROUPS * LOST_LANTERNS, 2.6, 0xffd28a);
    this.lanterns.visible = this.lost.visible = false;
    this.placeFires(camp);
    this.placeLost(lost);
  }

  placeFires({ x, z }) {
    const random = rng(23);
    const { position } = this.fires.geometry.attributes;
    for (let i = 0; i < CAMP_FIRES; i++) {
      const angle = random() * Math.PI * 2;
      const distance = 24 + random() * 85;
      const fireX = x + Math.cos(angle) * distance;
      const fireZ = Math.max(98, z + Math.sin(angle) * distance * 0.7);
      position.setXYZ(i, fireX, this.terrain.height(fireX, fireZ) + 0.5, fireZ);
    }
  }

  placeLost(places) {
    const { position } = this.lost.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, z] = places[Math.floor(i / LOST_LANTERNS)];
      const step = i % LOST_LANTERNS;
      const lanternX = x + step * 1.7;
      const lanternZ = z + Math.sin(step * 0.8) * 2.5;
      position.setXYZ(i, lanternX, this.terrain.height(lanternX, lanternZ) + 1.3, lanternZ);
    }
  }

  /** `ahead` is how many metres of its road the column has already walked. */
  showColumn(ahead) {
    this.walked = ahead;
    this.lanterns.visible = this.lost.visible = this.marching = true;
  }

  /** Daylight: nobody sees a lantern any more. */
  putOut() {
    this.fires.visible = this.lanterns.visible = this.lost.visible = this.marching = false;
  }

  update(dt) {
    if (!this.fires.visible) return;
    this.time += dt;
    this.fires.material.opacity = 0.8 + 0.2 * Math.sin(this.time * 7) * Math.sin(this.time * 3.1);
    if (this.marching) this.marchColumn(dt);
  }

  /** The first lantern reaches the end of the road and stops; the others close up behind it. */
  marchColumn(dt) {
    this.walked = Math.min(this.routeLength, this.walked + COLUMN_PACE * dt);
    const { position } = this.lanterns.geometry.attributes;
    for (let i = 0; i < LANTERNS; i++) {
      const along = Math.max(0, this.walked - i * LANTERN_GAP);
      const { x, z } = this.route.getPointAt(along / this.routeLength);
      const swing = Math.sin(this.time * 5 + i * 2) * 0.07;
      const aside = (i % 3) - 1;
      position.setXYZ(i, x + aside, this.terrain.height(x + aside, z) + 1.1 + swing, z);
    }
    position.needsUpdate = true;
  }
}

function createLights(scene, count, size, color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const material = new THREE.PointsMaterial({
    size,
    map: glowTexture(),
    color: new THREE.Color(color).multiplyScalar(2.4),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const lights = new THREE.Points(geometry, material);
  lights.frustumCulled = false;
  scene.add(lights);
  return lights;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  const glow = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.18, 'rgba(255,255,255,.75)');
  glow.addColorStop(0.5, 'rgba(255,255,255,.14)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
