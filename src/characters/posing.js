import * as THREE from 'three';

export const UP = new THREE.Vector3(0, 1, 0);
/** Height of the ankle over the ground, in metres. */
export const ANKLE = 0.09;

/** Directions as seen by one person: `at(left, up, ahead)` is a point in the world, `along(...)` a direction. */
export function viewOf({ root }) {
  root.updateMatrixWorld(true);
  const origin = root.getWorldPosition(new THREE.Vector3());
  const turn = root.getWorldQuaternion(new THREE.Quaternion());
  const along = (left, up, ahead) => new THREE.Vector3(left, up, ahead).applyQuaternion(turn);
  return { along, at: (left, up, ahead) => along(left, up, ahead).add(origin) };
}

/**
 * Work is laid over an animation. The animation does not write a bone again while its own value stays the same,
 * so the last work must be taken off first; otherwise a bent back would bend further in every frame.
 */
export function laidOver(work) {
  return (person, ...details) => {
    const bones = Object.values(person.bones);
    for (const { quaternion, userData } of bones) {
      if (userData.worked?.equals(quaternion)) quaternion.copy(userData.rested);
      (userData.rested ??= new THREE.Quaternion()).copy(quaternion);
    }
    work(person, ...details);
    for (const { quaternion, userData } of bones) (userData.worked ??= new THREE.Quaternion()).copy(quaternion);
  };
}

/** Turns a bone, and everything it carries, around a direction in the world. */
export function turnBone({ bones }, name, axis, angle) {
  const bone = bones[name];
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const turn = new THREE.Quaternion().setFromAxisAngle(axis.clone().applyQuaternion(parent.invert()), angle);
  bone.quaternion.premultiply(turn);
  bone.updateMatrixWorld(true);
}

/** Bends the back forward; a negative angle leans back. */
export function bendBack(person, view, angle) {
  for (const bone of ['spine_01', 'spine_02', 'spine_03']) turnBone(person, bone, view.along(1, 0, 0), angle / 3);
}
