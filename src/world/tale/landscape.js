import * as THREE from 'three';
import { fbm } from '../../core/noise.js';
import { weatheredStone } from './masonry.js';

const EDGE = 79; // metres: just inside the painted sky

/**
 * Open country around the stage. It begins at `innerRadius(angle)`, so that a pit can be left open in the middle,
 * and takes its form from `heightAt(x, z)` and its colour from `colorAt(x, z, height)`.
 */
export function createLand({ innerRadius = () => 0.01, heightAt, colorAt, rings = 64, spokes = 176, material }) {
  const positions = [];
  const colors = [];
  const uvs = [];
  const corners = [];
  const shade = new THREE.Color();
  for (let ring = 0; ring <= rings; ring++)
    for (let spoke = 0; spoke <= spokes; spoke++) {
      const angle = (spoke / spokes) * Math.PI * 2;
      const from = innerRadius(angle);
      const radius = from + (EDGE - from) * (ring / rings) ** 1.7; // finer near the middle
      const x = Math.sin(angle) * radius;
      const z = Math.cos(angle) * radius;
      const y = heightAt(x, z);
      positions.push(x, y, z);
      uvs.push(x / 3, z / 3);
      colorAt(shade, x, z, y);
      colors.push(shade.r, shade.g, shade.b);
      if (ring === rings || spoke === spokes) continue;
      const here = ring * (spokes + 1) + spoke;
      const beyond = here + spokes + 1;
      corners.push(here, beyond, here + 1, here + 1, beyond, beyond + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(corners);
  geometry.computeVertexNormals();
  const land = new THREE.Mesh(geometry, material ?? weatheredStone({ texture: 'soil', color: 0xffffff, streaks: 0, vertexColors: true }));
  land.material.shadowSide = THREE.DoubleSide; // the ground is a skin without a back
  land.castShadow = land.receiveShadow = true;
  return land;
}

/** Rolling hills that begin `from` metres away and close the horizon. */
export function hills(x, z, from, height) {
  const distance = Math.hypot(x, z);
  const rise = THREE.MathUtils.smoothstep(distance, from, EDGE - 4);
  return rise * height * (0.35 + fbm(x * 0.035 + 5, z * 0.035 + 2) * 1.25);
}

/** A rough block, broken from the rock. */
export function rubbleGeometry(size, seed) {
  const geometry = new THREE.IcosahedronGeometry(size, 1);
  const { position } = geometry.attributes;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const { x, y, z } = point;
    const dent = 0.78 + 0.42 * fbm((x / size) * 1.3 + seed * 3.1, ((y + z * 0.6) / size) * 1.3 + seed, 2);
    position.setXYZ(i, x * dent * 1.15, y * dent * 0.75, z * dent);
  }
  return geometry;
}
