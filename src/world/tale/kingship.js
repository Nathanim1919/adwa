import * as THREE from 'three';
import { bendBack, laidOver, viewOf } from '../../characters/posing.js';
import { aimBone, reach } from '../../characters/RifleHold.js';
import { spear } from '../../characters/gear.js';

const SPEAR_FOOT = 0.8; // from the grip of the spear down to its end
const { lerp } = THREE.MathUtils;

export const createSpear = spear;

/**
 * The king leans on his spear, as those who were there described him.
 * `raised`, from 0 to 1, lifts the open left hand: at that sign thousands fell silent.
 */
export const leanOnSpear = laidOver((king, shaft, raised = 0) => {
  const view = viewOf(king);
  const foot = view.at(-0.4, 0, 0.32);
  const grip = view.at(-0.36, 1.18, 0.28);
  reach(king, 'r', grip, view.along(-0.8, -1, -0.2));
  aimBone(king, 'hand_r', 'middle_01_r', view.along(0.5, 0.1, 0.7));
  setUpright(shaft, foot, grip);
  if (raised <= 0) return;
  const hand = view.at(lerp(0.28, 0.4, raised), lerp(0.95, 1.86, raised), lerp(0.1, 0.3, raised));
  reach(king, 'l', hand, view.along(1, -0.4, 0.1));
  aimBone(king, 'hand_l', 'middle_01_l', view.along(0, 1, 0.12), raised);
});

/** Slowly he lifts the pistol, no higher than his heart. The picture looks away before the rest. */
export const liftPistol = laidOver((king, lifted) => {
  const view = viewOf(king);
  bendBack(king, view, -0.08 * lifted);
  reach(king, 'r', view.at(lerp(-0.3, -0.2, lifted), lerp(0.86, 1.24, lifted), lerp(0.12, 0.34, lifted)), view.along(-1, -0.7, -0.2));
  aimBone(king, 'neck_01', 'Head', view.along(0, 1, lerp(0.1, -0.16, lifted)), 0.8);
});

function setUpright(shaft, foot, grip) {
  const up = grip.clone().sub(foot).normalize();
  shaft.position.copy(shaft.parent.worldToLocal(foot.addScaledVector(up, SPEAR_FOOT)));
  shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
}
