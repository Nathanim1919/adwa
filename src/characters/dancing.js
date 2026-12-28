import * as THREE from 'three';
import { ANKLE, UP, bendBack, laidOver, turnBone, viewOf } from './posing.js';
import { aimBone, reach, stepTo } from './RifleHold.js';

const { lerp, smoothstep } = THREE.MathUtils;
const FULL_CIRCLE = Math.PI * 2;
/** Beats in one phrase of the dance: up and proud, then down toward the ground with the shoulders shaking faster. */
export const PHRASE = 8;

const SIDES = [
  ['l', 1],
  ['r', -1],
];

/**
 * Eskista, the dance of the shoulders. `beat` counts the beats of the music and `energy` goes from 0 to 1.
 * The arms and legs stay quiet; shoulders, chest and neck do the talking.
 */
export const eskista = laidOver((person, beat, energy = 1) => {
  const inPhrase = ((beat % PHRASE) + PHRASE) % PHRASE;
  const low = smoothstep(inPhrase, 4, 5.5) * (1 - smoothstep(inPhrase, 7.2, 8)) * energy;
  const bounce = 0.5 + 0.5 * Math.cos(beat * FULL_CIRCLE); // lowest on the beat
  const shake = Math.sin(beat * FULL_CIRCLE * (low > 0.5 ? 2 : 1));

  person.model.position.set(0, -0.05 - 0.05 * bounce * energy - 0.2 * low, 0);
  const view = viewOf(person);
  for (const [side, left] of SIDES) {
    const lift = 0.05 * energy * Math.max(0, left * Math.sin(beat * Math.PI));
    stepTo(person, side, view.at(left * 0.15, ANKLE + lift, left * 0.06), view.along(left * 0.35, 0, 1));
  }
  bendBack(person, view, 0.06 + 0.42 * low - 0.1 * bounce * energy);
  turnBone(person, 'spine_03', UP, 0.16 * shake * energy);
  turnBone(person, 'spine_03', view.along(0, 0, 1), 0.07 * shake * energy);
  for (const [side, left] of SIDES) {
    turnBone(person, `clavicle_${side}`, view.along(0, 0, 1), left * (0.1 + 0.34 * energy * Math.max(0, left * shake)));
    turnBone(person, `clavicle_${side}`, UP, 0.3 * shake * energy);
    reach(person, side, view.at(left * 0.2, person.height * 0.56 - 0.12 * low, 0.07 + 0.12 * low), view.along(left, 0.1, -0.45));
    aimBone(person, `hand_${side}`, `middle_01_${side}`, view.along(-left * 0.5, -0.5, 0.35));
  }
  aimBone(person, 'neck_01', 'Head', view.along(0.2 * Math.sin(beat * Math.PI) * energy, 1, 0.08 - 0.1 * low));
});

/** Clapping on every beat and swaying from foot to foot, once to each side in two beats. */
export const clap = laidOver((person, beat) => {
  const open = Math.sin(((beat % 1) + 1) * Math.PI) ** 2;
  const sway = Math.sin(beat * Math.PI);
  person.model.position.set(0.035 * sway, -0.03 - 0.03 * (1 - open), 0);
  const view = viewOf(person);
  for (const [side, left] of SIDES) stepTo(person, side, view.at(left * 0.12, ANKLE, 0.01), view.along(left * 0.2, 0, 1));
  bendBack(person, view, 0.05 + 0.05 * (1 - open));
  for (const [side, left] of SIDES) {
    reach(person, side, view.at(left * (0.035 + 0.17 * open), person.height * 0.7, 0.33), view.along(left, -0.8, -0.1));
    aimBone(person, `hand_${side}`, `middle_01_${side}`, view.along(-left * 0.12, 0.75, 0.6));
  }
  aimBone(person, 'neck_01', 'Head', view.along(0.08 * sway, 1, 0.1));
});

export const DRUM_AT = { height: 0.98, ahead: 0.3, halfLength: 0.27 };

/** A kebero player: the left hand strikes on the beat, the right hand between two beats. */
export const playDrum = laidOver((person, beat) => {
  const view = viewOf(person);
  bendBack(person, view, 0.12);
  for (const [side, left] of SIDES) {
    const lifted = Math.sin(((((beat + (left > 0 ? 0 : 0.5)) % 1) + 1) % 1) * Math.PI) ** 0.8;
    const palm = view.at(left * (DRUM_AT.halfLength + 0.03 + 0.16 * lifted), DRUM_AT.height + 0.05 + 0.1 * lifted, DRUM_AT.ahead - 0.02);
    reach(person, side, palm, view.along(left, -0.5, -0.5));
    aimBone(person, `hand_${side}`, `middle_01_${side}`, view.along(-left * 0.5, -0.45, 0.6));
  }
  aimBone(person, 'neck_01', 'Head', view.along(0.12 * Math.sin(beat * Math.PI), 1, 0.12));
});

/** Where the masinko is held, as seen by its player: from the belly up past the left shoulder. */
export const MASINKO_AT = { foot: [0.02, 0.86, 0.2], head: [0.3, 1.5, 0.34] };

/** A masinko player: the left hand on the neck, the right hand drawing the bow to and fro. */
export const playMasinko = laidOver((person, beat, bow) => {
  const view = viewOf(person);
  const drawn = Math.sin(beat * Math.PI) * 0.13;
  const [foot, head] = [view.at(...MASINKO_AT.foot), view.at(...MASINKO_AT.head)];
  reach(person, 'l', foot.clone().lerp(head, 0.72), view.along(1, -0.8, 0));
  const hand = view.at(-0.2 + drawn, 0.98, 0.42);
  reach(person, 'r', hand, view.along(-1, -0.5, -0.2));
  aimBone(person, 'neck_01', 'Head', view.along(lerp(0.05, 0.16, 0.5 + drawn * 3), 1, 0.1));
  bow.position.copy(bow.parent.worldToLocal(hand));
});
