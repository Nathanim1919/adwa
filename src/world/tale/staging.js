import * as THREE from 'three';
import { Assets } from '../../core/Assets.js';

/** Puts a player on the stage. */
export function place(player, x, y, z, yaw, pose, speed = 1) {
  player.root.position.set(x, y, z);
  player.root.rotation.y = yaw;
  player.model.position.set(0, 0, 0); // work may have moved the hips
  player.look = null;
  player.root.visible = true;
  player.root.traverse((node) => {
    node.frustumCulled = false;
  });
  player.play(pose, 0, speed);
  player.mixer.update(Math.random() * 2);
}

/** Light of a flame or a lamp; brighter than white, so that it glows. */
export const glow = (strength = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6).multiplyScalar(strength), fog: false });

export function stone(repeat, color) {
  return new THREE.MeshStandardMaterial({ ...Assets.pair('rock', repeat), color, roughness: 0.95 });
}

/** The light of each hour: share of sunlight, share of light from the sky, and how much of the sky is night or storm. */
export const HOURS = {
  fireside: { sun: 0.7, surroundings: 0.6, night: 1 },
  golden: { sun: 1, surroundings: 1, night: 0 },
  night: { sun: 0.07, surroundings: 0.2, night: 1 },
  fire: { sun: 0.05, surroundings: 0.17, night: 1 },
  storm: { sun: 0.3, surroundings: 0.55, night: 0, storm: 1 },
  clearing: { sun: 0.85, surroundings: 0.7, night: 0, storm: 0.6 },
};

/** Lays a rod of length one between two points. */
export function stretch(rod, from, to) {
  const along = to.clone().sub(from);
  rod.position.copy(from).addScaledVector(along, 0.5);
  rod.scale.y = along.length();
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
}
