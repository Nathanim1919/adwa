import * as THREE from 'three';

/**
 * What an Italian foot soldier of 1896 carries, so that nobody takes him for an Ethiopian, even from far away:
 * a rolled grey blanket across the body, a pack, a white bread bag, black cartridge pouches,
 * and on the pale sun helmet a cockade in green, white and red. Bersaglieri also wear dark feathers.
 */

const BLANKET = 0x5d6b7a;
const PACK = 0x4b3a2a;
const BREAD_BAG = 0xe9e4d6;
const LEATHER = 0x17120f;
const FEATHER = 0x0c1512;
const COCKADE = [
  [0.02, 0xb3261e],
  [0.0135, 0xf4f1e8],
  [0.0072, 0x1f7a3d],
];

const part = (geometry, color, [x, y, z] = [0, 0, 0]) => {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
};
const group = (...parts) => new THREE.Group().add(...parts);

/** A blanket rolled into a ring, from the left shoulder to the right hip. Measured from the upper spine. */
function blanketRoll(h, sides) {
  const [across, up] = [0.098 * h, 0.135 * h];
  const depth = 0.108 * h;
  const points = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    const along = Math.cos(angle);
    return new THREE.Vector3(along * across, along * up - 0.012 * h, 0.022 * h + Math.sin(angle) * depth);
  });
  const ring = new THREE.CatmullRomCurve3(points, true);
  return part(new THREE.TubeGeometry(ring, sides * 3, 0.021 * h, sides, true), BLANKET);
}

function pack(h) {
  return group(
    part(new THREE.BoxGeometry(0.175 * h, 0.17 * h, 0.07 * h), PACK, [0, 0.01 * h, -0.115 * h]),
    part(new THREE.CylinderGeometry(0.026 * h, 0.026 * h, 0.19 * h, 8).rotateZ(Math.PI / 2), BREAD_BAG, [0, 0.112 * h, -0.112 * h]),
  );
}

const pouches = (h) =>
  group(
    ...[-1, 1].map((side) => part(new THREE.BoxGeometry(0.052 * h, 0.042 * h, 0.026 * h), LEATHER, [side * 0.045 * h, 0, 0.1 * h])),
    part(new THREE.BoxGeometry(0.04 * h, 0.095 * h, 0.09 * h), BREAD_BAG, [0.125 * h, -0.075 * h, 0.01 * h]),
  );

function cockade(h) {
  const rings = COCKADE.map(([radius, color], i) =>
    part(new THREE.CylinderGeometry(radius * h, radius * h, 0.003 * h, 12).rotateX(Math.PI / 2), color, [0, 0, i * 0.0016 * h]),
  );
  const badge = group(...rings);
  badge.position.set(0, 0.112 * h, 0.082 * h);
  badge.rotation.x = -0.25;
  return badge;
}

/** Cock feathers that fall over the right side of the helmet. */
function feathers(h) {
  const plume = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const feather = part(new THREE.ConeGeometry(0.013 * h, 0.11 * h, 4), FEATHER);
    feather.geometry.translate(0, -0.055 * h, 0);
    feather.rotation.set((i - 4) * 0.23, 0, -0.35 - (i % 3) * 0.16);
    feather.position.set(-0.052 * h, 0.15 * h, (i - 4) * 0.007 * h);
    plume.add(feather);
  }
  return plume;
}

/** Dresses `person` and returns the new things. `sides` is how round the blanket is. */
export function wearItalianKit(person, { bersagliere = false, sides = 8 } = {}) {
  const h = person.height;
  const onHelmet = bersagliere ? group(cockade(h), feathers(h)) : group(cockade(h));
  return [
    person.attach('spine_03', group(blanketRoll(h, sides), pack(h))),
    person.attach('spine_01', pouches(h)),
    person.attach('Head', onHelmet),
  ];
}
