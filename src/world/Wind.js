import * as THREE from 'three';

/**
 * One wind for the whole world. Gust fronts travel downwind, so grass bows, trees sway and the flag snaps
 * as the same front passes. `gustAt` and the GLSL below are the same function; keep them in step.
 */
export const wind = {
  uT: { value: 0 },
  uWho: { value: new THREE.Vector3() },
  uFar: { value: 58 },
  uDir: { value: new THREE.Vector2(0.88, -0.48) },
  uFlow: { value: 0 },
};
export const WIND_GLSL = `
  float gustAt(vec2 p, vec2 d, float flow) { float a = dot(p, d) - flow, c = dot(p, vec2(-d.y, d.x));
    float g = .5 + .5*(.52*sin(a*.105 + .8*sin(c*.06)) + .30*sin(a*.243 + c*.10 + 1.3) + .18*sin(a*.57 - c*.21 + 4.)); return g*g*(3.-2.*g); }`;
export function gustAt(x, z) {
  const d = wind.uDir.value,
    a = x * d.x + z * d.y - wind.uFlow.value,
    c = -x * d.y + z * d.x,
    g =
      0.5 +
      0.5 *
        (0.52 * Math.sin(a * 0.105 + 0.8 * Math.sin(c * 0.06)) +
          0.3 * Math.sin(a * 0.243 + c * 0.1 + 1.3) +
          0.18 * Math.sin(a * 0.57 - c * 0.21 + 4));
  return g * g * (3 - 2 * g);
}
/** Wind speed in metres per second a few metres above ground: a light breeze that freshens in gusts. */
export const speedAt = (x, z) => 2.4 + 6.4 * gustAt(x, z);
export function stepWind(dt) {
  wind.uT.value += dt;
  wind.uFlow.value += dt * 6.5;
  const t = wind.uT.value,
    yaw = -0.5 + 0.1 * Math.sin(t * 0.11) + 0.05 * Math.sin(t * 0.31 + 2); // the direction only wanders slowly, or distant fronts would jump
  wind.uDir.value.set(Math.cos(yaw), Math.sin(yaw));
}
