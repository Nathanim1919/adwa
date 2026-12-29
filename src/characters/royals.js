import * as THREE from 'three';
import { Character } from './Character.js';
import { Embroidery } from './Embroidery.js';
import { COVERS, wearRobe } from './robe.js';

const GOLD = '#c8922c';
const PALE_GOLD = '#e3b955';
const DARK_GOLD = '#8f6218';
const CRIMSON = '#6d0d14';
const MAROON = '#541016';
const BROWN = '#6b3423';
const GREEN = '#4f7a34';
const WHITE = '#ece6d8';

const WHITE_CLOTH = 0xe4dfd3;

const SEATED = ['sit', 'sitTalk']; // the only poses their robes are cut for
const COLLAR = 0.03; // metres above the neck joint
const MANTLE_LENGTH = 0.38;
const WAIST = 0.09; // metres above the hip joint, where the gown starts

const goldMetal = () => new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.85, roughness: 0.34 });
const silverMetal = () => new THREE.MeshStandardMaterial({ color: 0xb9b9b4, metalness: 0.85, roughness: 0.4 });

/** A noble of the court, standing, in a mantle of coloured velvet with gold borders. */
export async function createNoble(kind, cloth) {
  const ch = await Character.create(kind);
  hideParts(ch, ['netela', 'belt']);
  const top = jointHeight(ch, 'neck_01', 'idle') + COLLAR;
  wearRobe(ch, {
    poses: ['idle'],
    top,
    bottom: top - 0.72,
    covers: COVERS.shoulders,
    bone: 'spine_03',
    flare: 0.05,
    paint: noblePainter(cloth),
  });
  return ch;
}

function noblePainter(cloth) {
  return (width, height) => {
    const art = new Embroidery(width, height, cloth, 700);
    art.line(
      [
        [0, 0],
        [0, height],
      ],
      0.05,
      GOLD,
    );
    for (const s of [-1, 1]) {
      for (let y = 0.14; y < height - 0.1; y += 0.12)
        for (const x of [0.13, 0.27, 0.41]) art.star(s * x, y, 0.016, 0.006, 6, PALE_GOLD, { metal: true });
    }
    collar(art);
    hemFringe(art, width, height);
    return art.material();
  };
}

/** Emperor Menelik II: gold crown over a white cloth, crimson robe, stars and medals. After a painted portrait. */
export async function createMenelik() {
  const ch = await Character.create('menelik', { scale: 1.03 });
  hideParts(ch, ['belt', 'netela']);
  dressSeated(ch, { paintMantle: paintMenelikRobe, paintGown: gownPainter(CRIMSON, GOLD) });
  wearCrown(ch);
  return ch;
}

/** Empress Taytu Betul: braids, bead necklaces and a dark red robe with a silver clasp. After a tinted photograph. */
export async function createTaytu() {
  const ch = await Character.create('taytu', { scale: 1.0 });
  hideParts(ch, ['turban', 'netela']);
  const mantle = dressSeated(ch, { paintMantle: paintTaytuRobe, paintGown: gownPainter(MAROON, GREEN) });
  wearClasp(ch, mantle, seatedHeight(ch, 'neck_01') + COLLAR - NECKLINE);
  wearBraids(ch);
  wearDiadem(ch);
  return ch;
}

/**
 * Emperor Tewodros II: braided hair, and the same white shamma as his soldiers but for its border of silk.
 * `ch.dress(outfit)` changes his clothes: 'soldier', 'crowned', or 'golden' for the rich robe he rode in on his last day.
 */
export async function createTewodros() {
  const ch = await Character.create('tewodros', { scale: 1.04 });
  hideParts(ch, ['netela']);
  const drape = (length, flare, paint) => {
    const top = jointHeight(ch, 'neck_01', 'idle') + COLLAR;
    return wearRobe(ch, {
      poses: ['idle'],
      top,
      bottom: top - length,
      covers: COVERS.arms,
      bone: 'spine_03',
      flare,
      paint,
    });
  };
  const shamma = drape(0.96, 0.05, paintShamma);
  const golden = drape(1.02, 0.07, paintGoldenRobe);
  const braids = wearBraids(ch, WARRIOR_BRAIDS);
  const crown = wearCrown(ch);
  ch.dress = (outfit) => {
    shamma.visible = outfit === 'soldier';
    golden.visible = !shamma.visible;
    crown.visible = outfit === 'crowned';
    braids.visible = !crown.visible;
  };
  ch.dress('soldier');
  return ch;
}

const COTTON = '#efe8d8';
const COTTON_SHADE = '#d9cfb9';
const SILK_RED = '#9c1a1c';

/** White cotton in soft folds, with a broad band of red silk between two threads of gold. */
function paintShamma(width, height, side) {
  const art = new Embroidery(width, height, COTTON, 700);
  for (let x = -width / 2; x < width / 2; x += 0.021)
    art.line(
      [
        [x, 0],
        [x + 0.012 * Math.sin(x * 40), height],
      ],
      0.004,
      COTTON_SHADE,
      { metal: false, height: 0.05 },
    );
  art.rect(-width / 2, height - 0.15, width, 0.1, SILK_RED, { height: 0.35 });
  for (const y of [height - 0.158, height - 0.043]) art.rect(-width / 2, y, width, 0.008, GOLD, { metal: true, height: 0.6 });
  if (side === 'front') wrappedEdge(art, width, height);
  return art.material();
}

/** The end of the cloth, thrown over the left shoulder. */
function wrappedEdge(art, width, height) {
  const edge = Array.from({ length: 24 }, (_, i) => {
    const down = i / 23;
    return [-0.13 + (width * 0.36 + 0.13) * down ** 1.4, height * 0.82 * down];
  });
  const beside = (offset) => edge.map(([x, y]) => [x + offset, y]);
  art.line(beside(0.012), 0.012, COTTON_SHADE, { metal: false, height: 0 });
  art.line(edge, 0.05, SILK_RED, { metal: false, height: 0.7 });
  for (const offset of [-0.029, 0.029]) art.line(beside(offset), 0.006, GOLD);
}

/** Dark red velvet, worked all over with gold. */
function paintGoldenRobe(width, height, side) {
  const art = new Embroidery(width, height, MAROON, 800);
  for (const s of [-1, 1])
    for (let y = 0.1; y < height - 0.12; y += 0.13)
      for (let x = 0.12; x < width / 2; x += 0.13) goldLeafSpray(art, s * (x + (Math.round(y / 0.13) % 2) * 0.05), y, 0.03, s);
  if (side === 'front') goldFront(art, height);
  collar(art);
  hemFringe(art, width, height);
  return art.material();
}

/** A mantle over the shoulders that leaves the forearms free, and a long gown over the knees. */
function dressSeated(ch, { paintMantle, paintGown }) {
  const top = seatedHeight(ch, 'neck_01') + COLLAR;
  const waist = seatedHeight(ch, 'pelvis') + WAIST;
  wearRobe(ch, {
    poses: SEATED,
    top: waist,
    bottom: 0.008,
    covers: COVERS.legs,
    bone: 'pelvis',
    clearance: 0.022,
    flare: 0.08,
    paint: paintGown,
  });
  return wearRobe(ch, {
    poses: SEATED,
    top,
    bottom: top - MANTLE_LENGTH,
    covers: COVERS.shoulders,
    bone: 'spine_03',
    flare: 0.03,
    paint: paintMantle,
  });
}

export const seatedHeight = (ch, bone) => jointHeight(ch, bone, SEATED[0]);

/** Height of a joint above the floor in a pose. */
function jointHeight(ch, bone, pose) {
  ch.play(pose, 0);
  ch.mixer.update(0.01);
  ch.root.updateMatrixWorld(true);
  return ch.root.worldToLocal(ch.bones[bone].getWorldPosition(new THREE.Vector3())).y;
}

function gownPainter(cloth, middle) {
  return (width, length) => {
    const art = new Embroidery(width, length, cloth);
    art.rect(-0.05, 0, 0.1, length, middle, { metal: middle === GOLD, height: 0.4 });
    for (const s of [-1, 1]) {
      art.line(
        [
          [s * 0.062, 0],
          [s * 0.062, length],
        ],
        0.014,
        GOLD,
      );
      for (let y = 0.03; y < length; y += 0.04) art.scroll(s * 0.092, y, 0.016, s, 0, 0.005, PALE_GOLD);
      for (let y = 0.08; y < length - 0.12; y += 0.13) art.star(s * 0.21, y, 0.02, 0.008, 6, PALE_GOLD, { metal: true });
      for (let y = 0.145; y < length - 0.12; y += 0.13) art.star(s * 0.32, y, 0.014, 0.006, 6, GOLD, { metal: true });
    }
    for (let y = 0.02; y < length; y += 0.04) art.star(0, y, 0.014, 0.006, 4, PALE_GOLD, { metal: true, height: 1 });
    hemFringe(art, width, length);
    return art.material();
  };
}

function hideParts(ch, names) {
  ch.model.traverse((node) => {
    if (names.includes(node.name)) node.visible = false;
  });
}

/** Where the eyes are, measured from the head bone with the person upright. */
function eyeHeight(ch) {
  return new THREE.Vector3().fromArray(ch.meta.eye).applyQuaternion(new THREE.Quaternion().fromArray(ch.meta.bind.Head)).y;
}

/* ------------------------------------------------------------------ Menelik */

function paintMenelikRobe(width, height, side) {
  const art = new Embroidery(width, height, CRIMSON);
  for (const s of [-1, 1]) {
    for (const [x, y, size] of [
      [0.17, 0.05, 0.03],
      [0.24, 0.1, 0.034],
      [0.33, 0.17, 0.036],
      [0.4, 0.28, 0.034],
      [0.36, 0.4, 0.036],
      [0.42, 0.5, 0.032],
    ]) {
      goldLeafSpray(art, s * x, y, size, s);
    }
    for (const [x, y] of [
      [0.12, 0.13],
      [0.28, 0.24],
      [0.2, 0.3],
      [0.44, 0.38],
      [0.3, 0.5],
    ])
      art.star(s * x, y, 0.014, 0.006, 6, PALE_GOLD, { metal: true });
  }
  if (side === 'front') {
    goldFront(art, height);
    medals(art);
  }
  collar(art);
  hemFringe(art, width, height);
  return art.material();
}

function goldLeafSpray(art, x, y, size, turn) {
  art.scroll(x, y, size, turn, 0.4, 0.006, GOLD);
  art.scroll(x + turn * size, y + size * 0.6, size * 0.7, -turn, 2.2, 0.005, PALE_GOLD);
  for (let i = 0; i < 4; i++) {
    const angle = 0.6 + i * 0.7;
    art.circle(x + turn * Math.cos(angle) * size * 1.35, y - Math.sin(angle) * size * 1.2, 0.006, GOLD, { metal: true });
  }
}

/** The broad lace band down the opening of the robe. */
function goldFront(art, height) {
  art.rect(-0.058, 0, 0.116, height, GOLD, { metal: true, height: 0.55 });
  for (let y = 0.02; y < height; y += 0.034) {
    for (const s of [-1, 1]) {
      art.scroll(s * 0.034, y, 0.013, s, 0, 0.004, PALE_GOLD);
      art.circle(s * 0.058, y + 0.008, 0.012, GOLD, { metal: true, height: 0.7 });
      art.circle(s * 0.012, y + 0.016, 0.004, CRIMSON, { height: 0.1 });
    }
    art.circle(0, y, 0.0065, PALE_GOLD, { metal: true, height: 1 });
  }
  art.line(
    [
      [0, 0],
      [0, height],
    ],
    0.0025,
    DARK_GOLD,
    { height: 0.1 },
  );
}

function medals(art) {
  for (const [x, y] of [
    [-0.225, 0.17],
    [-0.13, 0.17],
    [0.27, 0.27],
  ])
    sunburst(art, x, y, 0.046);
  for (const [x, y, centre] of [
    [0.115, 0.13, '#3e6f9c'],
    [0.21, 0.18, '#a3271f'],
    [0.115, 0.24, '#a3271f'],
    [0.125, 0.36, '#3e6f9c'],
  ])
    framedStar(art, x, y, 0.05, centre);
  for (const [x, y] of [
    [-0.19, 0.28],
    [-0.115, 0.26],
    [-0.23, 0.38],
    [-0.13, 0.36],
  ]) {
    art.star(x, y, 0.044, 0.022, 8, WHITE, { height: 0.9 });
    art.circle(x, y, 0.015, GOLD, { metal: true, height: 1 });
  }
  maltaCross(art, 0.23, 0.37, 0.036);
}

function sunburst(art, x, y, radius) {
  art.star(x, y, radius, radius * 0.55, 18, PALE_GOLD, { metal: true, height: 0.8 });
  art.circle(x, y, radius * 0.4, DARK_GOLD, { metal: true });
  art.star(x, y, radius * 0.36, radius * 0.16, 8, PALE_GOLD, { metal: true, height: 1 });
}

function framedStar(art, x, y, radius, centre) {
  art.ring(x, y, radius, 0.008, GOLD);
  art.star(x, y, radius * 0.86, radius * 0.6, 16, WHITE, { height: 0.9 });
  art.circle(x, y, radius * 0.36, GOLD, { metal: true, height: 1 });
  art.circle(x, y, radius * 0.24, centre, { height: 1 });
}

function maltaCross(art, x, y, size) {
  art.ring(x, y, size * 1.3, 0.008, GOLD);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const corner = (offset) => [x + Math.sin(angle + offset) * size, y - Math.cos(angle + offset) * size];
    art.polygon([[x, y], corner(-0.38), corner(0.38)], WHITE, { height: 0.9 });
  }
}

function collar(art) {
  for (const [radius, width, color] of [
    [0.125, 0.034, GOLD],
    [0.125, 0.008, PALE_GOLD],
    [0.098, 0.006, DARK_GOLD],
  ]) {
    art.line(arc(0, -0.035, radius), width, color);
  }
  for (const [x, y] of arc(0, -0.035, 0.148, 17)) art.circle(x, y, 0.009, GOLD, { metal: true });
}

const arc = (x, y, radius, count = 40) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / (count - 1)) * Math.PI;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

function hemFringe(art, width, height) {
  art.rect(-width / 2, height - 0.07, width, 0.07, GOLD, { metal: true, height: 0.4 });
  for (let x = -width / 2; x < width / 2; x += 0.05) art.circle(x + 0.025, height - 0.07, 0.024, GOLD, { metal: true, height: 0.5 });
  for (let x = -width / 2; x < width / 2; x += 0.007)
    art.line(
      [
        [x, height - 0.048],
        [x + 0.002, height],
      ],
      0.0022,
      DARK_GOLD,
      { height: 0.1 },
    );
  for (let x = -width / 2; x < width / 2; x += 0.05) art.scroll(x + 0.025, height - 0.072, 0.012, 1, 0, 0.004, PALE_GOLD);
}

/** Gold crown with rows of beads, Saint George in front and three crosses on top, over a white head cloth. */
function wearCrown(ch) {
  const size = ch.meta.headScale;
  const crown = new THREE.Group();
  const gold = goldMetal();

  const side = new THREE.Mesh(new THREE.CylinderGeometry(0.119, 0.11, 0.15, 64, 1, true), paintCrown());
  side.position.y = 0.075;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.119, 48, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  lid.scale.y = 0.24;
  lid.position.y = 0.15;
  crown.add(side, lid);
  crown.scale.set(0.98, 1, 1.2); // heads are longer than they are wide

  const top = new THREE.Group();
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.021, 20, 14), gold);
  top.add(orb, crossOrnament(0, 0.034, 1), crossOrnament(-0.032, 0.006, 0.8), crossOrnament(0.032, 0.006, 0.8));
  top.position.y = 0.19;

  const hat = new THREE.Group();
  hat.add(crown, top, headCloth(), browCloth());
  hat.position.set(0, eyeHeight(ch) + 0.032 * size, 0.016 * size);
  hat.rotation.x = -0.1;
  hat.scale.setScalar(size);
  hat.traverse((node) => {
    node.castShadow = true;
  });
  return ch.attach('Head', hat);
}

/** White cloth that frames the face, from the crown down past the ears and around the back. */
function headCloth() {
  const opening = 1.0; // radians left free on each side of the face
  const length = 0.13;
  const geometry = new THREE.CylinderGeometry(1, 1, length, 64, 10, true, opening, Math.PI * 2 - opening * 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const down = 0.5 - position.getY(i) / length;
    const crease = 1 + 0.018 * Math.sin(position.getY(i) * 210 + position.getZ(i) * 4);
    position.setX(i, position.getX(i) * THREE.MathUtils.lerp(0.101, 0.095, down) * crease);
    position.setZ(i, position.getZ(i) * THREE.MathUtils.lerp(0.119, 0.124, down) * crease - 0.004);
  }
  geometry.computeVertexNormals();
  const cloth = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: WHITE_CLOTH, roughness: 0.95, side: THREE.DoubleSide }));
  cloth.position.y = -length / 2 + 0.02;
  return cloth;
}

/** The fold of the same cloth that shows on the forehead, under the rim of the crown. */
function browCloth() {
  const fold = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.011, 12, 72),
    new THREE.MeshStandardMaterial({ color: WHITE_CLOTH, roughness: 0.95 }),
  );
  fold.rotation.x = Math.PI / 2;
  fold.scale.set(0.98, 1.18, 1.3);
  return fold;
}

function crossOrnament(x, y, size) {
  const cross = new THREE.Group();
  const silver = silverMetal();
  const upright = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.034, 0.0045), silver);
  const arms = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0045, 0.0045), silver);
  cross.add(upright, arms);
  for (const [bx, by] of [
    [0, 0.018],
    [-0.014, 0],
    [0.014, 0],
  ]) {
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 10, 8), silver);
    pearl.position.set(bx, by, 0);
    cross.add(pearl);
  }
  cross.position.set(x, y, 0);
  cross.scale.setScalar(size);
  return cross;
}

function paintCrown() {
  const width = 0.67; // the way around the crown, in metres
  const height = 0.15;
  const art = new Embroidery(width, height, GOLD, 2600);
  art.rect(-width / 2, 0, width, height, GOLD, { metal: true, height: 0.45 });
  for (const y of [0.028, 0.07, 0.112]) {
    art.rect(-width / 2, y - 0.004, width, 0.012, DARK_GOLD, { metal: true, height: 0.1 });
    for (let x = -width / 2; x < width / 2; x += 0.0074)
      art.line(
        [
          [x, y - 0.003],
          [x, y + 0.006],
        ],
        0.004,
        PALE_GOLD,
        { height: 1 },
      );
  }
  for (const y of [0.013, 0.05, 0.092, 0.132]) {
    for (let x = -width / 2; x < width / 2; x += 0.028) {
      art.scroll(x, y, 0.008, 1, 0, 0.0024, PALE_GOLD);
      art.circle(x + 0.014, y, 0.0028, '#7a1a14', { height: 0.9 });
    }
  }
  for (const y of [0.003, 0.147])
    art.line(
      [
        [-width / 2, y],
        [width / 2, y],
      ],
      0.005,
      PALE_GOLD,
    );
  saintGeorge(art, 0, 0.082);

  const material = art.material();
  for (const texture of [material.map, material.bumpMap]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.offset.x = 0.5; // a cylinder starts its picture at the front
  }
  return material;
}

/** A small white rider on a white horse above green ground. */
function saintGeorge(art, x, y) {
  const white = { height: 1 };
  const at = (points) => points.map(([px, py]) => [x + px, y + py]);
  art.circle(x, y + 0.001, 0.029, DARK_GOLD, { metal: true, height: 0.2 });
  art.polygon(
    at([
      [-0.026, 0.02],
      [0.026, 0.02],
      [0.019, 0.028],
      [-0.019, 0.028],
    ]),
    GREEN,
  );
  art.polygon(
    at([
      [-0.015, -0.001],
      [0.01, -0.002],
      [0.018, -0.014],
      [0.026, -0.009],
      [0.018, -0.002],
      [0.013, 0.009],
      [-0.014, 0.009],
    ]),
    WHITE,
    white,
  );
  for (const [from, to] of [
    [-0.013, -0.019],
    [-0.009, -0.007],
    [0.009, 0.018],
    [0.011, 0.011],
  ])
    art.line(
      at([
        [from, 0.006],
        [to, 0.02],
      ]),
      0.003,
      WHITE,
      { metal: false },
    );
  art.line(
    at([
      [-0.014, 0],
      [-0.024, 0.009],
    ]),
    0.003,
    WHITE,
    { metal: false },
  );
  art.line(
    at([
      [-0.002, -0.002],
      [-0.001, -0.014],
    ]),
    0.007,
    WHITE,
    { metal: false },
  );
  art.circle(x - 0.001, y - 0.021, 0.0042, WHITE, white);
  art.line(
    at([
      [-0.014, -0.02],
      [0.02, 0.018],
    ]),
    0.0016,
    PALE_GOLD,
  );
}

/* -------------------------------------------------------------------- Taytu */

const NECKLINE = 0.27; // metres from the shoulder down to where the opening closes
const necklineX = (y) => 0.105 * Math.max(0, 1 - y / NECKLINE);

function paintTaytuRobe(width, height, side) {
  const art = new Embroidery(width, height, MAROON);
  for (const y of [0.13, 0.23, height - 0.045]) tasselRow(art, y, 0.21, width / 2);
  const edge = side === 'front' ? necklineX : () => 0;
  for (const s of [-1, 1]) embroideredEdge(art, s, edge, height);
  if (side === 'front') neckOpening(art);
  tasselRow(art, height - 0.045, 0, width / 2);
  return art.material();
}

/** Bands that follow the opening down to the hem: green, a gold chain, then brown with gold leaves. */
function embroideredEdge(art, s, edge, height) {
  const follow = (offset) =>
    Array.from({ length: 30 }, (_, i) => {
      const y = (i / 29) * height;
      return [s * (edge(y) + offset), y];
    });
  art.line(follow(0.085), 0.075, BROWN, { metal: false, height: 0.35 });
  art.line(follow(0.012), 0.022, GREEN, { metal: false, height: 0.4 });
  art.line(follow(0.027), 0.007, BROWN, { metal: false, height: 0.5 });
  art.line(follow(0.122), 0.003, GOLD);
  for (let y = 0.008; y < height; y += 0.017) {
    art.circle(s * (edge(y) + 0.042), y, 0.0082, GOLD, { metal: true, height: 0.9 });
    art.circle(s * (edge(y) + 0.042), y, 0.003, BROWN);
  }
  for (let y = 0.012; y < height; y += 0.026) {
    const x = edge(y);
    art.polygon(
      [
        [s * (x + 0.06), y - 0.007],
        [s * (x + 0.06), y + 0.007],
        [s * (x + 0.112), y],
      ],
      GOLD,
      { metal: true, height: 0.8 },
    );
    art.polygon(
      [
        [s * (x + 0.126), y - 0.008],
        [s * (x + 0.126), y + 0.008],
        [s * (x + 0.168), y + 0.004],
      ],
      PALE_GOLD,
      { metal: true, height: 0.8 },
    );
  }
}

/** Gold cords ending in little metal drops, on a narrow brown band. */
function tasselRow(art, y, from, to) {
  for (const s of [-1, 1]) {
    art.line(
      [
        [s * from, y],
        [s * to, y],
      ],
      0.016,
      BROWN,
      { metal: false, height: 0.4 },
    );
    art.line(
      [
        [s * from, y - 0.009],
        [s * to, y - 0.009],
      ],
      0.004,
      GOLD,
    );
    art.line(
      [
        [s * from, y + 0.008],
        [s * to, y + 0.008],
      ],
      0.004,
      GOLD,
    );
    for (let x = from + 0.01; x < to; x += 0.019) {
      art.line(
        [
          [s * x, y + 0.008],
          [s * x, y + 0.03],
        ],
        0.0026,
        GOLD,
      );
      art.polygon(
        [
          [s * x, y + 0.022],
          [s * x - 0.0045, y + 0.042],
          [s * x + 0.0045, y + 0.042],
        ],
        PALE_GOLD,
        { metal: true, height: 1 },
      );
    }
  }
}

/** The pale dress in the opening, with strings of beads over it. */
function neckOpening(art) {
  art.polygon(
    [
      [-necklineX(0), 0],
      [necklineX(0), 0],
      [0, NECKLINE],
    ],
    '#b9ad8a',
    { height: 0.1 },
  );
  for (const [depth, size, color, metal] of [
    [0.02, 0.0045, '#5a1c16', false],
    [0.036, 0.006, PALE_GOLD, true],
    [0.056, 0.0075, '#a8552a', false],
    [0.075, 0.0065, PALE_GOLD, true],
  ]) {
    for (let i = 0; i <= 22; i++) {
      const across = (i / 22) * 2 - 1;
      art.circle(across * 0.098, depth * (1 - across * across) + 0.004, size, color, { metal, height: 1 });
    }
  }
  for (let i = -3; i <= 3; i++)
    art.line(
      [
        [i * 0.003, 0.082],
        [i * 0.005, 0.15],
      ],
      0.003,
      '#7b2c1d',
      { metal: false },
    );
}

/** Square silver clasp with three points on each side and gold beads below. */
function wearClasp(ch, robe, y) {
  const clasp = new THREE.Group();
  const silver = silverMetal();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.085, 0.008), silver);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.058, 0.006), silver);
  inner.position.z = 0.005;
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.014, 18, 12), silver);
  boss.scale.z = 0.5;
  boss.position.z = 0.009;
  clasp.add(plate, inner, boss);

  const point = new THREE.ConeGeometry(0.014, 0.034, 4);
  const bead = new THREE.SphereGeometry(0.0032, 8, 6);
  const gold = goldMetal();
  for (const s of [-1, 1]) {
    for (const row of [-1, 0, 1]) {
      const spike = new THREE.Mesh(point, silver);
      spike.scale.z = 0.35;
      spike.rotation.z = (-s * Math.PI) / 2;
      spike.position.set(s * 0.066, row * 0.028, 0);
      clasp.add(spike);
    }
  }
  for (let strand = -4; strand <= 4; strand++) {
    for (let i = 0; i < 9 - Math.abs(strand); i++) {
      const drop = new THREE.Mesh(bead, gold);
      drop.position.set(strand * 0.009, -0.048 - i * 0.0068, 0.003);
      clasp.add(drop);
    }
  }

  const surface = frontOf(robe, y);
  clasp.position.copy(surface.point).addScaledVector(surface.normal, 0.008);
  clasp.lookAt(clasp.position.clone().add(surface.normal));
  ch.root.add(clasp);
  ch.root.updateMatrixWorld(true);
  ch.bones.spine_03.attach(clasp);
}

/** The point on the front of `object` at height `y`, seen from straight ahead. */
function frontOf(object, y) {
  const ray = new THREE.Raycaster(new THREE.Vector3(0, y, 2), new THREE.Vector3(0, 0, -1));
  const [hit] = ray.intersectObject(object, true);
  return { point: hit.point, normal: hit.normal.clone().transformDirection(hit.object.matrixWorld) };
}

/** Rows over the head, braids that hang behind, and the thickness of one plait in metres. */
const FINE_BRAIDS = { rows: 13, knotsPerRow: 43, hanging: 9, hangingKnots: 26, thickness: 0.0062 };
const WARRIOR_BRAIDS = { rows: 9, knotsPerRow: 44, hanging: 7, hangingKnots: 26, thickness: 0.0092 };
const SCALP_POINTS = 10; // measured on the head for each row; the knots between them follow a smooth curve
const BRAID_COLOR = 0x120d0b;

/** Braids laid back over the head in rows, then falling behind the shoulders. */
function wearBraids(ch, style = FINE_BRAIDS) {
  const { rows, knotsPerRow, hanging, hangingKnots, thickness } = style;
  const size = ch.meta.headScale;
  const knots = [];
  const centre = new THREE.Vector3(0, eyeHeight(ch) + 0.035 * size, 0.012 * size);
  const scalp = headSurface(ch, centre);

  const forehead = new THREE.Vector3(0, 0.45, 1).normalize();
  const crown = new THREE.Vector3(0, 1, -0.45).normalize();
  const side = new THREE.Vector3(1, 0, 0);
  for (let row = 0; row < rows; row++) {
    const tilt = ((row / (rows - 1)) * 2 - 1) * 1.42;
    const over = crown.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt));
    const start = 0.42 + 0.3 * Math.abs(Math.sin(tilt)); // the hairline sits further back at the temples
    const measured = Array.from({ length: SCALP_POINTS }, (_, i) => {
      const angle = THREE.MathUtils.lerp(start, 2.75, i / (SCALP_POINTS - 1));
      const direction = forehead.clone().multiplyScalar(Math.cos(angle)).addScaledVector(over, Math.sin(angle));
      return scalp(direction).addScaledVector(direction, 0.003);
    });
    knots.push(...new THREE.CatmullRomCurve3(measured).getSpacedPoints(knotsPerRow - 1));
  }

  const nape = scalp(new THREE.Vector3(0, -0.45, -1).normalize());
  for (let braid = 0; braid < hanging; braid++) {
    const x = ((braid / (hanging - 1)) * 2 - 1) * 0.062 * size;
    for (let i = 0; i < hangingKnots; i++)
      knots.push(new THREE.Vector3(x * (1 + i * 0.012), nape.y + 0.02 - i * thickness * 0.75, nape.z - 0.006 - Math.sin(i * 0.12) * 0.012));
  }

  const braids = new THREE.Group();
  braids.add(knotMesh(knots, thickness));
  if (style === FINE_BRAIDS) braids.add(earring(scalp, 1), earring(scalp, -1));
  return ch.attach('Head', braids);
}

/** An open gold crown with points and pearls, worn above the hairline. */
function wearDiadem(ch) {
  const size = ch.meta.headScale;
  const gold = goldMetal();
  const pearl = new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.25 });
  const ruby = new THREE.MeshStandardMaterial({ color: 0x8c1016, roughness: 0.12, metalness: 0.2 });
  const green = new THREE.MeshStandardMaterial({ color: 0x14603a, roughness: 0.12, metalness: 0.2 });
  const diadem = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.09, 0.026, 64, 1, true), gold.clone());
  band.material.side = THREE.DoubleSide;
  diadem.add(band);
  for (const y of [-0.013, 0.013]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.092 + y * 0.15, 0.0025, 8, 64), gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    diadem.add(rim);
  }
  for (let i = -4; i <= 4; i++) {
    // tall in the middle, lower toward the ears
    const angle = i * 0.33;
    const tall = 0.056 - Math.abs(i) * 0.006;
    const leaf = new THREE.Mesh(crownLeaf(tall), gold);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 12, 8), pearl);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8), i % 2 ? green : ruby);
    tip.position.y = tall + 0.003;
    heart.position.set(0, tall * 0.42, 0.004);
    heart.scale.z = 0.6;
    const place = new THREE.Group();
    place.add(leaf, tip, heart);
    place.position.set(Math.sin(angle) * 0.092, 0.011, Math.cos(angle) * 0.092);
    place.rotation.set(0.1, angle, 0, 'YXZ');
    diadem.add(place);
  }
  const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), ruby);
  jewel.position.z = 0.094;
  diadem.add(jewel);
  diadem.scale.set(size, size, size * 1.2);
  diadem.position.set(0, eyeHeight(ch) + 0.078 * size, 0.012 * size);
  diadem.rotation.x = -0.22;
  diadem.traverse((node) => {
    node.castShadow = true;
  });
  ch.attach('Head', diadem);
}

/** One rounded, pointed leaf of beaten gold. */
function crownLeaf(tall) {
  const half = 0.0145;
  const outline = new THREE.Shape();
  outline.moveTo(-half * 0.7, 0);
  outline.bezierCurveTo(-half * 1.5, tall * 0.4, -half * 0.5, tall * 0.65, 0, tall);
  outline.bezierCurveTo(half * 0.5, tall * 0.65, half * 1.5, tall * 0.4, half * 0.7, 0);
  return new THREE.ExtrudeGeometry(outline, {
    depth: 0.0012,
    bevelSize: 0.0012,
    bevelThickness: 0.0012,
    bevelSegments: 2,
    curveSegments: 10,
  });
}

/** Small knots, flattened and laid crosswise in turn, read as a plait. */
function knotMesh(knots, thickness) {
  const material = new THREE.MeshStandardMaterial({ color: BRAID_COLOR, roughness: 0.75 });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(thickness, 9, 6), material, knots.length);
  const up = new THREE.Vector3(0, 1, 0);
  const flat = new THREE.Vector3(1.05, 0.62, 0.85);
  let along = up;
  knots.forEach((knot, i) => {
    const next = knots[i + 1];
    if (next && next.distanceTo(knot) < thickness * 3) along = next.clone().sub(knot).normalize(); // the last knot of a braid keeps its direction
    const side = i % 2 ? 1 : -1;
    const turn = new THREE.Quaternion().setFromUnitVectors(up, along);
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * 0.6));
    const place = new THREE.Vector3(side * 0.3 * thickness, 0, 0).applyQuaternion(turn).add(knot);
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(place, turn, flat));
  });
  mesh.castShadow = true;
  return mesh;
}

function earring(scalp, side) {
  const pearl = new THREE.Mesh(
    new THREE.SphereGeometry(0.0048, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xefe6d2, roughness: 0.25 }),
  );
  pearl.position.copy(scalp(new THREE.Vector3(side, -0.62, 0.1).normalize())).addScaledVector(new THREE.Vector3(side, 0, 0), 0.004);
  return pearl;
}

/** Returns a function that finds the skin in any direction from the middle of the head. */
function headSurface(ch, centre) {
  const head = stillHead(ch, centre.y - 0.2);
  const ray = new THREE.Raycaster();
  return (direction) => {
    ray.set(centre.clone().addScaledVector(direction, 0.3), direction.clone().negate());
    const [hit] = ray.intersectObject(head, false);
    return hit ? hit.point.clone() : centre.clone().addScaledVector(direction, 0.1);
  };
}

/**
 * A plain copy of the head above `lowest`, upright, with the head bone at the origin.
 * Searching the animated body instead moves every vertex again for each ray, which takes seconds.
 */
function stillHead(ch, lowest) {
  ch.root.updateMatrixWorld(true);
  const upright = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().fromArray(ch.meta.bind.Head));
  const toHead = upright.multiply(ch.bones.Head.matrixWorld.clone().invert());

  const triangles = [];
  ch.model.traverse((node) => {
    if (node.name !== 'skin') return;
    const { index, attributes } = node.geometry;
    const points = Array.from({ length: attributes.position.count }, (_, i) =>
      node.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(node.matrixWorld).applyMatrix4(toHead),
    );
    for (let i = 0; i < index.count; i += 3) {
      const corners = [0, 1, 2].map((corner) => points[index.getX(i + corner)]);
      if (corners.every((point) => point.y > lowest)) triangles.push(...corners);
    }
  });
  return new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(triangles), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}
