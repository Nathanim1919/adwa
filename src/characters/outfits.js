import * as THREE from 'three';
import { clothMaterial } from './materials.js';

/** Desta's sash. After Desta's death, Belay wears it. */
export const DESTA_SASH = 0x2f7a45;

const TIBEB_ROYAL = [0x9a2018, 0xd0a030, 0x1f5a34];
const TIBEB_GREEN = [0x1f5a34, 0xc99a2e, 0x1f5a34];
const TIBEB_WORN = [0x7a2a22, 0xa98540, 0x3a5a3c];

/** What Belay wears as the story moves on. Level One keeps the clean clothes of the model itself. */
const OUTFITS = {
  /** Weeks on the road: dust on everything, and the white netela gone the colour of the track. */
  traveller: {
    tunic: { color: 0xcdb98f, dirt: 0.85 },
    trousers: { color: 0xb9a478, dirt: 1 },
    sash: { color: 0x6b2c1e, scale: 14 },
    netela: { color: 0xd6c39a, border: TIBEB_WORN, borderWidth: 0.03, dirt: 0.75 },
  },
  /** After Adwa: a clean white cape with a broad woven border. */
  hero: {
    tunic: { color: 0xe6dcc4, dirt: 0.45 },
    netela: { color: 0xf8f2e4, border: TIBEB_ROYAL, borderWidth: 0.055, dirt: 0.08 },
  },
  /** Belay's grandson in 1936: clean village clothes in another family colour. */
  grandson: {
    tunic: { color: 0xddd6c4, dirt: 0.35 },
    trousers: { color: 0x8f8468, dirt: 0.5 },
    sash: { color: 0x2c4a6b, scale: 14 },
    netela: { color: 0xf1ead9, border: TIBEB_GREEN, borderWidth: 0.034, dirt: 0.15 },
  },
};

const CARTRIDGES = 26;
const BELT_CLEARANCE = 0.008; // metres between the cloth and the belt

export function wearOutfit(player, name) {
  for (const [part, cloth] of Object.entries(OUTFITS[name])) dressPart(player, part, cloth);
}

export function wearSash(player, color) {
  dressPart(player, 'sash', { color, scale: 14 });
}

function dressPart(player, part, cloth) {
  const material = clothMaterial(cloth);
  player.ch.model.traverse((node) => {
    if (node.name === part) node.material = material;
  });
  if (part === 'netela' && player.tail) player.tail.mesh.material = material; // its loose end behind the shoulder
}

/** A leather belt of brass cartridges, fitted around the sash of whoever wears it. */
export function wearCartridgeBelt(ch) {
  const belt = new THREE.Group();
  ch.attach('pelvis', belt);

  const ring = measureWaist(ch, belt);
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.9, roughness: 0.35 });
  const strapPath = new THREE.CatmullRomCurve3(ring, true);

  const strap = new THREE.Mesh(new THREE.TubeGeometry(strapPath, 48, 0.011, 6, true), leather);
  strap.castShadow = true;
  belt.add(strap);

  const cartridge = new THREE.CylinderGeometry(0.0055, 0.0065, 0.05, 6);
  for (let i = 0; i < CARTRIDGES; i++) {
    const round = new THREE.Mesh(cartridge, brass);
    round.position.copy(strapPath.getPointAt(i / CARTRIDGES));
    const outward = new THREE.Vector3(round.position.x, 0, round.position.z).normalize();
    round.position.addScaledVector(outward, 0.009);
    belt.add(round);
  }
  return belt;
}

/** Points around the body just outside the sash, in the space of `belt`. */
function measureWaist(ch, belt, steps = 20) {
  ch.root.updateMatrixWorld(true);
  const toBelt = belt.matrixWorld.clone().invert();
  const points = [];
  ch.model.traverse((node) => {
    if (node.name !== 'sash') return;
    const count = node.geometry.attributes.position.count;
    for (let i = 0; i < count; i++) {
      points.push(node.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(node.matrixWorld).applyMatrix4(toBelt));
    }
  });

  const box = new THREE.Box3().setFromPoints(points);
  const centre = box.getCenter(new THREE.Vector3());
  const halfBand = (box.max.y - box.min.y) * 0.3;
  const band = points.filter((point) => Math.abs(point.y - centre.y) < halfBand);

  return Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    // the furthest cloth in this direction decides how wide the belt must be here
    const radius = Math.max(...band.map((point) => (point.x - centre.x) * direction.x + (point.z - centre.z) * direction.z));
    return direction.multiplyScalar(radius + BELT_CLEARANCE).add(centre);
  });
}

/** Moves the lion mane from one person's shoulders to another's. Both have the same bones, so it moves with its new owner. */
export function giveLionMane(from, to) {
  let mane = null;
  from.model.traverse((node) => {
    if (node.name === 'fur') mane = node;
  });
  let body = null;
  to.model.traverse((node) => {
    if (node.name === 'tunic') body = node;
  });
  const worn = new THREE.SkinnedMesh(mane.geometry, mane.material);
  worn.name = 'fur';
  worn.castShadow = worn.receiveShadow = true;
  worn.frustumCulled = false;
  body.parent.add(worn);
  const bones = mane.skeleton.bones.map(({ name }) => to.bones[name]);
  worn.bind(new THREE.Skeleton(bones, mane.skeleton.boneInverses), mane.bindMatrix);
  mane.visible = false;
}
