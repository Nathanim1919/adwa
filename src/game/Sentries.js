import * as THREE from 'three';
import { covered } from './Riflemen.js';

const LIGHT_REACH = 9; // metres of ground a lantern lights up
const HALF_ANGLE = 0.62; // radians to each side of where the sentry looks
const CROUCHED = 0.55; // someone crouching is seen only this much of the way
const EARSHOT = 6; // running is heard from every side
const SECONDS_TO_NOTICE = 0.7;
const REST_SECONDS = 2;
const ROWS = 5;
const COLUMNS = 14;
const EYE_HEIGHT = 1.5;

/** Men with lanterns who walk to and fro. Whoever stays in their light too long is seen. */
export class Sentries {
  /** `posts` are [sentry, from, to], with places as [x, z]. */
  constructor(game, posts) {
    this.g = game;
    this.on = true;
    this.notice = 0;
    this.posts = posts.map(([sentry, from, to]) => ({ sentry, beam: this.createBeam(), from, to }));
    for (const post of this.posts) this.patrol(post);
  }

  async patrol({ sentry, from, to }) {
    while (this.on) {
      for (const [x, z] of [to, from]) {
        await sentry.walkTo(x, z);
        await this.g.wait(REST_SECONDS);
        if (!this.on) return;
      }
    }
  }

  createBeam() {
    const geometry = new THREE.PlaneGeometry(1, 1, COLUMNS, ROWS);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length / 3; i++) {
      const row = Math.floor(i / (COLUMNS + 1)) / ROWS;
      const column = Math.abs(((i % (COLUMNS + 1)) / COLUMNS) * 2 - 1);
      const light = (1 - row) * (1 - column ** 3) * 0.5;
      colors.set([light, light * 0.72, light * 0.34], i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beam = new THREE.Mesh(geometry, material);
    beam.frustumCulled = false;
    this.g.scene.add(beam);
    return beam;
  }

  update(dt) {
    if (!this.on) return;
    let seen = false;
    for (const { sentry, beam } of this.posts) {
      this.layBeam(sentry, beam);
      seen ||= this.sees(sentry);
    }
    const { player } = this.g;
    if (player.control && seen) this.notice += dt / SECONDS_TO_NOTICE;
    else this.notice = Math.max(0, this.notice - dt);
    if (this.notice < 1) return;
    this.notice = 0;
    this.onSeen?.();
  }

  /** The lit patch of ground in front of a sentry, following every rise and fall. */
  layBeam({ pos, yaw }, beam) {
    const { position } = beam.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const reach = 0.5 + (Math.floor(i / (COLUMNS + 1)) / ROWS) * LIGHT_REACH;
      const angle = yaw + (((i % (COLUMNS + 1)) / COLUMNS) * 2 - 1) * HALF_ANGLE;
      const x = pos.x + Math.sin(angle) * reach;
      const z = pos.z + Math.cos(angle) * reach;
      position.setXYZ(i, x, this.g.terrain.height(x, z) + 0.1, z);
    }
    position.needsUpdate = true;
  }

  sees(sentry) {
    const { player } = this.g;
    const distance = sentry.distTo(player);
    if (distance < EARSHOT && player.speed > 4.5) return true;
    if (distance > LIGHT_REACH * (player.crouch ? CROUCHED : 1)) return false;
    const direction = Math.atan2(player.pos.x - sentry.pos.x, player.pos.z - sentry.pos.z);
    if (Math.cos(direction - sentry.yaw) < Math.cos(HALF_ANGLE)) return false;
    const eye = sentry.pos.clone().setY(sentry.pos.y + EYE_HEIGHT);
    const target = player.pos.clone().setY(player.pos.y + (player.crouch ? 0.7 : 1.2));
    return !covered(this.g, eye, target);
  }

  dismiss() {
    this.on = false;
    for (const { sentry, beam } of this.posts) {
      sentry.dest = null;
      beam.removeFromParent();
      beam.geometry.dispose();
      beam.material.dispose();
    }
  }
}
