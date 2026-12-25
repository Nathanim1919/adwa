import * as THREE from 'three';

/**
 * The light of each hour. sun, sky and haze are colours; `surroundings` is light from the whole sky,
 * `night` darkens the sky and shows the stars, `warm` tints the finished picture.
 */
const HOURS = {
  night: { sun: 0x7fa6ff, power: 1.35, sky: 0.42, surroundings: 0.16, haze: 0x121c2e, density: 0.0016, night: 1, warm: 0 },
  dawn: { sun: 0xffb27a, power: 2.9, sky: 0.7, surroundings: 0.4, haze: 0xb8988a, density: 0.0017, night: 0.22, warm: 0.25 },
  noon: { sun: 0xffdcae, power: 4.3, sky: 0.95, surroundings: 0.55, haze: 0xb9ab95, density: 0.0012, night: 0, warm: 0.2 },
  evening: { sun: 0xff9c58, power: 3, sky: 0.65, surroundings: 0.4, haze: 0xb98f78, density: 0.0011, night: 0.1, warm: 0.3 },
};
const NUMBERS = ['power', 'sky', 'surroundings', 'density', 'night', 'warm'];

/** Takes the world through one day. The sun keeps its place, for the shaders and shadows know only one; its light changes. */
export class Hours {
  constructor(game, hour) {
    this.g = game;
    this.now = read(HOURS[hour]);
    this.goal = this.now;
    this.speed = 0;
    this.apply();
  }

  /** Moves toward another hour, there after about `seconds`. Without seconds, at once. */
  turn(hour, seconds = 0) {
    this.goal = read(HOURS[hour]);
    this.speed = seconds ? 4 / seconds : Infinity;
  }

  update(dt) {
    const step = Math.min(1, dt * this.speed);
    if (step > 0) {
      const { now, goal } = this;
      now.sun.lerp(goal.sun, step);
      now.haze.lerp(goal.haze, step);
      for (const key of NUMBERS) now[key] += (goal[key] - now[key]) * step;
    }
    this.apply();
  }

  apply() {
    const { atmo, scene, renderer, smoke = 0 } = this.g;
    const { sun, power, sky, surroundings, haze, density, night, warm } = this.now;
    atmo.sun.color.copy(sun);
    atmo.sun.intensity = power;
    atmo.bounce.intensity = sky;
    atmo.sky.material.uniforms.uNight.value = night;
    scene.environmentIntensity = surroundings;
    scene.fog.color.copy(haze);
    scene.fog.density = density + smoke;
    renderer.u.uWarm.value = warm;
  }
}

const read = ({ sun, haze, ...numbers }) => ({ ...numbers, sun: new THREE.Color(sun), haze: new THREE.Color(haze) });
