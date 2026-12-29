import * as THREE from 'three';
import { Assets } from '../../core/Assets.js';

export const WHEEL_RADIUS = 0.62;
const GUN_BRONZE = { color: 0x7a5f34, metalness: 0.8, roughness: 0.42 };

/** The mortar Sebastopol: a short, wide gun on a heavy wooden wagon. Its mouth looks back down the road. */
export function createGunWagon() {
  const wagon = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ ...Assets.pair('planks', 1), color: 0x9a7248, roughness: 0.9 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2624, metalness: 0.7, roughness: 0.6 });
  const beam = (width, height, depth, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wood);
    mesh.position.set(x, y, z);
    wagon.add(mesh);
  };
  for (const x of [-0.5, 0.5]) beam(0.2, 0.24, 3.1, x, 0.78, 0);
  for (const z of [-1.3, -0.45, 0.45, 1.3]) beam(1.3, 0.14, 0.24, 0, 0.94, z);
  for (const x of [-0.7, 0.7]) beam(0.16, 0.75, 0.7, x, 1.25, 0);

  const gun = createMortar();
  gun.rotation.x = Math.PI / 2 - 0.3;
  gun.position.set(0, 1.62, 0);
  const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.56, 20), new THREE.MeshStandardMaterial(GUN_BRONZE));
  trunnion.rotation.z = Math.PI / 2;
  trunnion.position.copy(gun.position);
  wagon.add(gun, trunnion);

  wagon.userData.wheels = [];
  for (const x of [-0.92, 0.92])
    for (const z of [-1.05, 1.05]) {
      const wheel = createWheel(wood, iron);
      wheel.position.set(x, WHEEL_RADIUS, z);
      wagon.userData.wheels.push(wheel);
      wagon.add(wheel);
    }
  wagon.traverse((node) => {
    node.castShadow = node.receiveShadow = true;
  });
  return wagon;
}

function createMortar() {
  const outline = [
    [0.001, -1.02],
    [0.34, -0.98],
    [0.5, -0.82],
    [0.52, -0.3],
    [0.57, -0.28],
    [0.57, -0.18],
    [0.62, -0.14],
    [0.62, 0.2],
    [0.65, 0.23],
    [0.65, 0.3],
    [0.62, 0.33],
    [0.62, 0.72],
    [0.69, 0.78],
    [0.69, 0.96],
    [0.62, 1],
    [0.45, 1],
    [0.42, 0.9],
    [0.42, 0.1],
    [0.001, 0.05],
  ].map(([radius, along]) => new THREE.Vector2(radius, along));
  return new THREE.Mesh(new THREE.LatheGeometry(outline, 56), new THREE.MeshStandardMaterial({ ...GUN_BRONZE, side: THREE.DoubleSide }));
}

function createWheel(wood, iron) {
  const wheel = new THREE.Group();
  const across = (mesh) => {
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };
  wheel.add(across(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.09, 0.075, 10, 36), wood)));
  wheel.add(across(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.025, 0.03, 6, 36), iron)));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 16), wood);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  for (let i = 0; i < 5; i++) {
    const spokes = new THREE.Mesh(new THREE.BoxGeometry(0.07, (WHEEL_RADIUS - 0.1) * 2, 0.08), wood);
    spokes.rotation.x = (i / 5) * Math.PI;
    wheel.add(spokes);
  }
  return wheel;
}
