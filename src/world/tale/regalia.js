import * as THREE from 'three';

const gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.36 });
const wood = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.55 });
const steel = new THREE.MeshStandardMaterial({ color: 0x55585c, metalness: 0.9, roughness: 0.35 });

const RIBS = 12;
const UMBRELLA = { radius: 1.05, rise: 0.5, pole: 2.75, fringe: 0.2 };

function group(...parts) {
  const all = new THREE.Group();
  for (const [geometry, material, x = 0, y = 0, z = 0] of parts) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    all.add(mesh);
  }
  return all;
}

/** The debab, the fringed umbrella held over kings and holy things. It stands on its pole at the origin. */
export function createUmbrella(color = 0x8e1420) {
  const { radius, rise, pole, fringe } = UMBRELLA;
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
  const canopy = new THREE.ConeGeometry(radius, rise, RIBS * 4, 6, true);
  const { position } = canopy.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const out = Math.hypot(x, z) / radius;
    const sag = Math.abs(Math.sin(Math.atan2(x, z) * (RIBS / 2))) * 0.05 * out; // the cloth sinks between the ribs
    position.setY(i, y + Math.sin(out * Math.PI) * 0.1 - 0.05 + sag);
  }
  canopy.computeVertexNormals();
  const umbrella = group(
    [canopy, cloth, 0, pole, 0],
    [new THREE.CylinderGeometry(radius, radius * 1.01, fringe, RIBS * 4, 1, true), cloth, 0, pole - rise / 2 - fringe / 2, 0],
    [new THREE.TorusGeometry(radius, 0.018, 8, 60).rotateX(Math.PI / 2), gold, 0, pole - rise / 2, 0],
    [new THREE.TorusGeometry(radius * 1.01, 0.022, 8, 60).rotateX(Math.PI / 2), gold, 0, pole - rise / 2 - fringe, 0],
    [new THREE.CylinderGeometry(0.018, 0.022, pole + 0.2, 10), wood, 0, pole / 2, 0],
    [new THREE.SphereGeometry(0.06, 16, 12), gold, 0, pole + rise / 2 + 0.08, 0],
  );
  for (let i = 0; i < RIBS * 2; i++) {
    const angle = (i / RIBS) * Math.PI;
    const tassel = group([new THREE.ConeGeometry(0.025, 0.09, 6), gold]);
    tassel.position.set(Math.sin(angle) * radius, pole - rise / 2 - fringe - 0.05, Math.cos(angle) * radius);
    umbrella.add(tassel);
  }
  return umbrella;
}

/** A percussion pistol for the fist of `hold`: the barrel runs along +Z, the grip along -Y. */
export function createPistol() {
  const grip = new THREE.CylinderGeometry(0.014, 0.021, 0.12, 10).rotateX(0.35);
  return group(
    [grip, wood, 0, -0.005, -0.02],
    [new THREE.BoxGeometry(0.026, 0.034, 0.17), wood, 0, 0.052, 0.07],
    [new THREE.CylinderGeometry(0.0105, 0.013, 0.24, 12).rotateX(Math.PI / 2), steel, 0, 0.07, 0.13],
    [new THREE.BoxGeometry(0.008, 0.035, 0.014).rotateX(-0.5), steel, 0.012, 0.088, 0],
    [new THREE.TorusGeometry(0.018, 0.0028, 6, 14).rotateY(Math.PI / 2), gold, 0, 0.022, 0.03],
    [new THREE.SphereGeometry(0.022, 12, 8), gold, 0, -0.066, -0.042],
  );
}

/** A white cotton cloth with a red border, laid over someone who lies along Z with the head toward -Z. */
export function createShroud() {
  const [width, length] = [1.5, 2.25];
  const geometry = new THREE.PlaneGeometry(width, length, 60, 90).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const shade = new THREE.Color();
  const mound = (x, z, atX, atZ, wide, long, high) => high * Math.exp(-(((x - atX) / wide) ** 2) - ((z - atZ) / long) ** 2);
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const body = Math.max(
      mound(x, z, 0, -0.82, 0.13, 0.16, 0.23),
      mound(x, z, 0, -0.42, 0.25, 0.3, 0.24),
      mound(x, z, 0, 0.02, 0.2, 0.32, 0.2),
      mound(x, z, 0.09, 0.5, 0.1, 0.45, 0.15),
      mound(x, z, -0.09, 0.5, 0.1, 0.45, 0.15),
      mound(x, z, 0, 0.88, 0.14, 0.09, 0.22),
    );
    const fold = 0.012 * Math.sin(x * 34 + Math.sin(z * 5) * 2.4) + 0.008 * Math.sin(z * 21 + x * 9);
    position.setY(i, 0.025 + body + fold);
    const edge = Math.min(width / 2 - Math.abs(x), length / 2 - Math.abs(z));
    shade.set(edge > 0.05 && edge < 0.14 ? 0x8f1719 : 0xeae2d0);
    colors.set([shade.r, shade.g, shade.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return group([geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })]);
}
