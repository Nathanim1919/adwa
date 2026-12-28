import { effort } from './labour.js';

const STEP = 1 / 120;
const HEAVE_SECONDS = 1.85;

/*
 * Turning forces on the stone, each divided by the stone's own inertia. The few people we can show stand for the
 * hundreds who were there, so the pull is stronger than theirs would be; everything else follows the usual laws.
 */
const PULL = 0.46;
const WEIGHT = 0.5;
const FRICTION = 2.6;
const SOCKET_SPRING = 95;
const SOCKET_FRICTION = 3.4;
const KEPT_AT_LANDING = 0.55;

/** A great stone that turns about its foot. People can only raise it while they pull, and the packed earth keeps what they win. */
export class RaisingStone {
  constructor(leaning) {
    this.leaning = leaning;
    this.reset();
  }

  reset() {
    Object.assign(this, { angle: this.leaning, speed: 0, phase: 0, waiting: 0, landed: false, sinceLanding: 0 });
  }

  /** From 0 (it leans on the ramp) to 1 (it stands). */
  get raised() {
    return 1 - Math.max(0, this.angle) / this.leaning;
  }

  /** How hard the people pull now. */
  get pull() {
    return this.landed ? 0 : effort(this.phase);
  }

  /** Goes on to the last heaves, for a listener who is already at the end of the story. */
  hurry(angle) {
    if (!this.landed) this.angle = Math.min(this.angle, angle);
  }

  update(dt) {
    this.waiting = Math.min(this.waiting + dt, 0.1);
    for (; this.waiting >= STEP; this.waiting -= STEP) this.step();
  }

  step() {
    if (this.landed) {
      this.sinceLanding += STEP;
      this.phase = Math.min(1, this.phase + STEP / HEAVE_SECONDS);
      this.speed += (SOCKET_SPRING * this.angle - SOCKET_FRICTION * this.speed) * STEP;
      this.angle -= this.speed * STEP;
      return;
    }
    this.phase = (this.phase + STEP / HEAVE_SECONDS) % 1;
    const turning = PULL * this.pull * Math.cos(this.angle * 0.6) - WEIGHT * Math.sin(this.angle) - FRICTION * this.speed;
    this.speed = Math.max(0, this.speed + turning * STEP);
    this.angle -= this.speed * STEP;
    if (this.angle > 0) return;
    this.landed = true;
    this.speed *= KEPT_AT_LANDING;
  }
}
