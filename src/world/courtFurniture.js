import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { Embroidery } from '../characters/Embroidery.js';
import { goldenLionHead } from './Lion.js';

const GOLD = '#c8922c';
const PALE_GOLD = '#e3b955';
const DARK_GOLD = '#8f6218';

export const gildedMaterial = () => new THREE.MeshStandardMaterial({ color: 0xc9953a, metalness: 0.88, roughness: 0.36 });

export function velvetMaterial(color, repeat = 6) {
  const { normalMap } = Assets.pair('linen', repeat);
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.85,
    normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    sheen: 0.35,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(color),
    side: THREE.DoubleSide,
  });
}

/** A turned post: `profile` is a list of [radius, height]. */
const turned = (profile, material) =>
  new THREE.Mesh(
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      28,
    ),
    material,
  );

function box(width, height, depth, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** A cross with widening arms, as on Ethiopian processional crosses. */
export function processionalCross(size, material) {
  const outline = [0, 1, 2, 3].flatMap((arm) => {
    const angle = (arm * Math.PI) / 2;
    return [
      [0.16, -0.12],
      [0.42, -0.24],
      [0.5, 0],
      [0.42, 0.24],
      [0.16, 0.12],
    ].map(
      ([reach, side]) =>
        new THREE.Vector2(Math.sin(angle) * reach + Math.cos(angle) * side, Math.cos(angle) * reach - Math.sin(angle) * side),
    );
  });
  const shape = new THREE.Shape(outline);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.07, 0, Math.PI * 2);
  shape.holes.push(hole);
  const cross = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }),
    material,
  );
  cross.scale.setScalar(size);
  return cross;
}

/**
 * A gilded throne with a high velvet back and golden lions on its arms.
 * The top of the cushion is at `seat` metres.
 */
export async function createThrone({ seat, back = 1.75, width = 1.06, velvet }) {
  const throne = new THREE.Group();
  const gold = gildedMaterial();
  const half = width / 2;
  const cushion = velvetMaterial(velvet);

  const pad = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, width - 0.2, 6, 14), cushion);
  pad.rotation.z = Math.PI / 2;
  pad.scale.z = 4.4;
  pad.position.set(0, seat - 0.05, -0.07);
  throne.add(pad, box(width, 0.1, 0.5, gold, 0, seat - 0.13, -0.06));
  for (const x of [-1, 1]) {
    for (const z of [-0.26, 0.14]) {
      const leg = turned(
        [
          [0.02, 0],
          [0.05, 0.02],
          [0.055, 0.06],
          [0.03, 0.1],
          [0.045, 0.18],
          [0.03, seat - 0.24],
          [0.055, seat - 0.2],
          [0.055, seat - 0.1],
        ],
        gold,
      );
      leg.position.set(x * (half - 0.05), 0, z);
      throne.add(leg);
    }
  }

  throne.add(createBack({ seat, back, width, velvet, gold }));

  for (const side of [-1, 1]) {
    const post = turned(
      [
        [0.045, 0],
        [0.05, 0.03],
        [0.028, 0.07],
        [0.04, 0.13],
        [0.03, 0.19],
        [0.05, 0.23],
        [0.05, 0.26],
      ],
      gold,
    );
    post.position.set(side * (half + 0.02), seat - 0.1, 0.27);
    const rest = box(0.085, 0.045, 0.56, gold, side * (half + 0.02), seat + 0.18, 0.02);
    const padding = box(0.07, 0.03, 0.4, cushion, side * (half + 0.02), seat + 0.213, -0.02);
    const lion = await goldenLionHead(gold, 0.23);
    lion.position.set(side * (half + 0.02), seat + 0.17, 0.33);
    throne.add(post, rest, padding, lion);
  }
  throne.traverse((node) => {
    node.castShadow = node.receiveShadow = true;
  });
  return throne;
}

/** The outline of the back: straight sides, shoulders, then a pointed arch. */
function backOutline(half, height) {
  const outline = new THREE.Shape();
  outline.moveTo(-half, 0);
  outline.lineTo(-half, height * 0.72);
  outline.quadraticCurveTo(-half * 0.98, height * 0.86, -half * 0.55, height * 0.87);
  outline.quadraticCurveTo(-half * 0.15, height * 0.89, 0, height);
  outline.quadraticCurveTo(half * 0.15, height * 0.89, half * 0.55, height * 0.87);
  outline.quadraticCurveTo(half * 0.98, height * 0.86, half, height * 0.72);
  outline.lineTo(half, 0);
  outline.closePath();
  return outline;
}

function createBack({ seat, back, width, velvet, gold }) {
  const group = new THREE.Group();
  const half = width / 2 + 0.03;
  const height = back - seat;

  const frame = backOutline(half, height);
  frame.holes.push(
    new THREE.Path(
      backOutline(half - 0.075, height - 0.12)
        .getPoints(20)
        .map((point) => point.add(new THREE.Vector2(0, 0.05))),
    ),
  );
  const carved = new THREE.Mesh(
    new THREE.ExtrudeGeometry(frame, { depth: 0.05, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 20 }),
    gold,
  );

  const inner = new THREE.ShapeGeometry(backOutline(half - 0.05, height - 0.07), 20);
  const { position, uv } = inner.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / (half * 2), position.getY(i) / height);
  const panel = new THREE.Mesh(inner, paintThroneBack(half * 2, height, velvet));
  panel.position.set(0, 0.02, 0.022);
  group.add(carved, panel);

  for (let i = 0; i < 26; i++) {
    // beads along the arch
    const point = backOutline(half - 0.035, height - 0.055).getPointAt(0.13 + (i / 25) * 0.52);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), gold);
    bead.position.set(point.x, point.y + 0.018, 0.064);
    group.add(bead);
  }
  for (const side of [-1, 1]) {
    const finial = turned(
      [
        [0, 0.2],
        [0.018, 0.17],
        [0.034, 0.13],
        [0.018, 0.09],
        [0.04, 0.05],
        [0.04, 0],
      ],
      gold,
    );
    finial.position.set(side * (half - 0.04), height * 0.79, 0.025);
    group.add(finial);
  }
  const cross = processionalCross(0.24, gold);
  cross.position.set(0, height + 0.12, 0.02);
  group.add(cross);
  group.position.set(0, seat - 0.02, -0.34);
  group.rotation.x = -0.05;
  return group;
}

function paintThroneBack(width, height, velvet) {
  const cloth = `#${new THREE.Color(velvet).getHexString()}`;
  const art = new Embroidery(width, height, cloth, 900);
  for (let row = 0; row < height / 0.11; row++) {
    for (let column = -4; column <= 4; column++) {
      const x = (column + (row % 2) / 2) * 0.115;
      art.star(x, row * 0.11, 0.017, 0.006, 4, GOLD, { metal: true });
      art.ring(x, row * 0.11, 0.028, 0.003, DARK_GOLD);
    }
  }
  const y = height * 0.36; // the sun behind the head
  art.circle(0, y, 0.2, cloth);
  art.star(0, y, 0.21, 0.13, 28, GOLD, { metal: true, height: 0.7 });
  art.ring(0, y, 0.125, 0.012, PALE_GOLD);
  return art.material();
}

/** The fringed umbrella of a sovereign. It stands at its grip, one metre above the floor. */
export function createUmbrella(color, trim) {
  const umbrella = new THREE.Group();
  const gold = gildedMaterial();
  const cloth = velvetMaterial(color, 4);
  const radius = 0.78;
  const top = 1.62; // metres from the grip to the crown of the umbrella

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, top + 1.0, 12), gold);
  pole.position.y = top / 2 - 0.5;
  umbrella.add(pole);

  const canopy = new THREE.Group();
  const dome = [
    [0.01, 0],
    [0.2, -0.035],
    [0.42, -0.1],
    [0.62, -0.2],
    [radius, -0.33],
  ];
  canopy.add(ribbed(dome, cloth));
  canopy.add(
    ribbed(
      [
        [0.42, -0.095],
        [0.47, -0.118],
      ],
      gold,
    ),
    ribbed(
      [
        [0.7, -0.262],
        [radius, -0.325],
      ],
      velvetMaterial(trim, 4),
    ),
  );
  canopy.add(
    ribbed(
      [
        [radius, -0.325],
        [radius + 0.012, -0.36],
      ],
      gold,
    ),
  );
  canopy.add(createFringe(radius + 0.012, 0.13));

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), gold);
  const cross = processionalCross(0.16, gold);
  cross.position.y = 0.12;
  canopy.add(orb, cross);
  canopy.position.y = top;
  umbrella.add(canopy);
  umbrella.traverse((node) => {
    node.castShadow = node.receiveShadow = true;
  });
  return umbrella;
}

const RIBS = 12;

/** Cloth stretched over ribs, sagging a little between them. */
function ribbed(profile, material) {
  const geometry = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    RIBS * 6,
  );
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const sag = Math.abs(Math.sin((Math.atan2(z, x) * RIBS) / 2)) * 0.035 * Math.hypot(x, z);
    position.setXYZ(i, x * (1 - sag), position.getY(i) + sag * 0.9, z * (1 - sag));
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** Gold cords hanging from a ring. */
export function createFringe(radius, length, spacing = 0.017, arc = Math.PI * 2, from = 0) {
  const count = Math.round((radius * arc) / spacing);
  const cords = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0035, 0.0055, length, 5), gildedMaterial(), count);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const angle = from + (i / count) * arc;
    matrix.makeTranslation(Math.sin(angle) * radius, -0.36 - length / 2 + (i % 2) * 0.008, Math.cos(angle) * radius);
    cords.setMatrixAt(i, matrix);
  }
  return cords;
}

/** A carpet with woven borders of diamonds and crosses. */
export function createCarpet(width, depth, { field = '#6d1118', border = '#1f4a38' } = {}) {
  const art = new Embroidery(width, depth, border, 380);
  const inset = (margin, color) => art.rect(-width / 2 + margin, margin, width - margin * 2, depth - margin * 2, color);
  inset(0.03, GOLD);
  inset(0.05, border);
  inset(0.25, GOLD);
  inset(0.27, field);
  const diamond = (x, y, size, color) => art.star(x, y, size, size * 0.55, 4, color);
  for (let x = -width / 2 + 0.15; x < width / 2 - 0.1; x += 0.17)
    for (const y of [0.15, depth - 0.15]) {
      diamond(x, y, 0.07, GOLD);
      diamond(x, y, 0.035, '#8c1a1c');
    }
  for (let y = 0.32; y < depth - 0.25; y += 0.17)
    for (const x of [-width / 2 + 0.15, width / 2 - 0.15]) {
      diamond(x, y, 0.07, GOLD);
      diamond(x, y, 0.035, '#8c1a1c');
    }
  for (let y = 0.5; y < depth - 0.35; y += 0.34)
    for (let x = -Math.floor((width - 0.9) / 0.68) * 0.34; x < width / 2 - 0.4; x += 0.34) {
      diamond(x, y, 0.075, '#a8782a');
      diamond(x, y, 0.04, field);
    }
  const material = art.material();
  material.metalness = 0;
  material.roughness = 1;
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  carpet.rotation.x = -Math.PI / 2;
  carpet.receiveShadow = true;
  return carpet;
}

/** The negarit, the royal kettledrum beaten before a proclamation. */
export function createDrum() {
  const drum = new THREE.Group();
  const bowl = turned(
    [
      [0.05, 0],
      [0.2, 0.06],
      [0.31, 0.22],
      [0.36, 0.42],
      [0.37, 0.56],
    ],
    new THREE.MeshStandardMaterial({ color: 0x9a6a35, metalness: 0.8, roughness: 0.42, side: THREE.DoubleSide }),
  );
  const skin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.375, 0.375, 0.03, 40),
    new THREE.MeshStandardMaterial({ color: 0xc9b68c, roughness: 0.8 }),
  );
  skin.position.y = 0.565;
  const cloth = turned(
    [
      [0.385, 0.58],
      [0.39, 0.5],
      [0.4, 0.4],
    ],
    velvetMaterial(0x7a1218),
  );
  drum.add(bowl, skin, cloth);
  const fringe = createFringe(0.4, 0.07, 0.016);
  fringe.position.y = 0.77;
  drum.add(fringe);
  drum.traverse((node) => {
    node.castShadow = node.receiveShadow = true;
  });
  return drum;
}
