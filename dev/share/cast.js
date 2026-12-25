import * as THREE from 'three';
import { Assets } from '/src/core/Assets.js';
import { Character } from '/src/characters/Character.js';
import { gasha, headwear, helmet, hold, mateb, rifle, sabre, shotel, spear } from '/src/characters/gear.js';
import { createMenelik, createTaytu, createTewodros, seatedHeight } from '/src/characters/royals.js';
import { COATS } from '/src/characters/horseLook.js';
import { Horse } from '/src/game/Horse.js';
import { createThrone } from '/src/world/courtFurniture.js';
import { Flag } from '/src/world/Flag.js';
import { Lion } from '/src/world/Lion.js';
import { wind } from '/src/world/Wind.js';

const CAMERA = { fov: 17, distance: 11.5, height: 2.25, lookAt: 1.86 };
const FLAT = { height: () => 0 };
const SETTLE_STEPS = 30; // enough small steps for faces to reach their mood

/* Feet are hidden behind the title, so `y` lifts people freely, as on the steps of a group portrait. */

const slungRifle = (ch) => {
  const gun = ch.attach('spine_03', rifle());
  gun.position.fromArray(ch.meta.chest);
};
const withSpearAndShield = (ch) => {
  hold(ch, spear());
  hold(ch, gasha(0.31), 'l');
};
const withSword = (ch) => {
  hold(ch, shotel());
  mateb(ch);
};
const asAskari = (ch) => {
  ch.model.traverse((node) => {
    if (['netela', 'hair'].includes(node.name)) node.visible = false;
  });
  headwear(ch);
  slungRifle(ch);
};
const asOfficer = (ch) => {
  helmet(ch, true);
  hold(ch, sabre());
};

const PROUD = { browDown: 0.3, smile: 0.1 };
const WARM = { smile: 0.6 };
const STERN = { browDown: 0.65 };

const PEOPLE = [
  // the hero and the village
  { kind: 'boy', x: 0, y: 0.94, z: 1.7, yaw: 0.25, pose: 'swordIdle', mood: PROUD, dress: withSword },
  { kind: 'girl', x: -0.6, y: 0.78, z: 1.5, yaw: 0.15, mood: WARM },
  { kind: 'kid', x: 0.6, y: 0.76, z: 1.5, yaw: -0.15, mood: WARM },
  { kind: 'woman', x: 1.98, y: 0.62, z: 0.35, yaw: -0.25, mood: WARM },
  { kind: 'elder', x: 2.46, y: 0.44, z: 0.6, yaw: -0.3, mood: WARM },
  // the army
  { kind: 'warrior', x: -1.75, y: 0.55, z: -0.1, yaw: 0.25, pose: 'torch', mood: PROUD, dress: withSpearAndShield },
  { kind: 'fighter', x: -2.3, y: 0.42, z: 0.3, yaw: 0.3, pose: 'armsFolded', mood: PROUD, dress: slungRifle },
  { kind: 'guard', x: -2.62, y: 0.86, z: -0.8, yaw: 0.35, pose: 'torch', mood: STERN, dress: (ch) => hold(ch, spear()) },
  { kind: 'youth', x: 1.6, y: 1.0, z: -1.2, yaw: -0.1, mood: PROUD, dress: slungRifle },
  // the other side
  { kind: 'capitano', x: 2.86, y: 0.62, z: -0.2, yaw: -0.5, mood: STERN, dress: asOfficer },
  { kind: 'soldato', x: 3.3, y: 0.78, z: -1, yaw: -0.5, mood: STERN, dress: helmet },
  {
    kind: 'youth',
    x: 2.45,
    y: 0.98,
    z: -1.3,
    yaw: -0.4,
    mood: STERN,
    dress: asAskari,
    tint: { tunic: 0xf0e6cc, trousers: 0xe6dabd, sash: 0x9c2a22 },
  },
];

const ROYALS = [
  { create: createMenelik, x: -0.72, y: 0.92, z: 0, yaw: 0.08, velvet: 0x6d1016, back: 1.86, mood: PROUD },
  { create: createTaytu, x: 0.72, y: 0.92, z: 0, yaw: -0.08, velvet: 0x1d4a3a, back: 1.72, mood: PROUD },
];

/** Draws everyone on a transparent picture, to be laid over the backdrop. */
export async function renderCast(width, height) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, width / height, 0.1, 60);
  camera.position.set(0, CAMERA.height, CAMERA.distance);
  camera.lookAt(0, CAMERA.lookAt, 0);
  await light(scene);

  raiseFlag(scene);
  await Promise.all([
    ...PEOPLE.map((person) => placePerson(scene, camera, person)),
    ...ROYALS.map((royal) => enthrone(scene, camera, royal)),
    placeTewodros(scene, camera),
    placeLions(scene),
    placeHorse(scene, camera),
  ]);
  await renderer.compileAsync(scene, camera);
  await texturesLoaded();
  renderer.render(scene, camera);
  return renderer.domElement;
}

const texturesLoaded = () => new Promise((done) => setTimeout(done, 2500));

async function light(scene) {
  const sky = await Assets.hdr();
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = sky;
  scene.environmentIntensity = 0.42;

  const key = new THREE.DirectionalLight(0xffd9a6, 3.1);
  key.position.set(-3.5, 5.5, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  key.shadow.normalBias = 0.02;

  const leftRim = new THREE.DirectionalLight(0xff9a45, 3.2);
  leftRim.position.set(-5, 4, -5);
  const rightRim = new THREE.DirectionalLight(0xffb060, 3.2);
  rightRim.position.set(5, 4, -5);
  const fill = new THREE.DirectionalLight(0xffe6c8, 1.5); // opens the shadows on the faces
  fill.position.set(2.5, 1.6, 9);
  scene.add(key, fill, leftRim, rightRim);
}

function pose(ch, { x, y, z, yaw = 0, pose: name = 'idle', mood = {} }, camera) {
  ch.root.position.set(x, y, z);
  ch.root.rotation.y = yaw;
  ch.root.traverse((node) => {
    node.frustumCulled = false;
  });
  ch.play(name, 0);
  ch.setMood(mood);
  ch.mixer.update(0.6);
  for (let i = 0; i < SETTLE_STEPS; i++) {
    ch.blinkT = 2; // eyes open
    ch.updateFace(0.05);
  }
  ch.root.updateMatrixWorld(true);
  ch.look = camera.position.clone();
  ch.lookW = 0.8;
  ch.aimHead(0);
}

async function placePerson(scene, camera, person) {
  const ch = await Character.create(person.kind, { tint: person.tint, scale: person.scale });
  person.dress?.(ch);
  scene.add(ch.root);
  pose(ch, person, camera);
}

async function enthrone(scene, camera, royal) {
  const ch = await royal.create();
  const throne = await createThrone({ seat: seatedHeight(ch, 'pelvis') - 0.08, back: royal.back, velvet: royal.velvet });
  throne.position.set(royal.x, royal.y, royal.z - 0.18);
  throne.rotation.y = royal.yaw;
  scene.add(throne, ch.root);
  pose(ch, { ...royal, pose: 'sit' }, camera);
}

async function placeTewodros(scene, camera) {
  const ch = await createTewodros();
  scene.add(ch.root);
  pose(ch, { x: -1.68, y: 1.06, z: -1.3, yaw: 0.1, mood: STERN }, camera);
}

async function placeLions(scene) {
  for (const side of [-1, 1]) {
    const lion = await Lion.create();
    lion.group.position.set(side * 1.36, 0.64, 1.25);
    lion.group.rotation.y = -side * 0.3;
    scene.add(lion.group);
  }
}

async function placeHorse(scene, camera) {
  const world = { scene, camera, terrain: FLAT };
  const horse = await Horse.create(world, { name: 'Koster', x: -3.62, z: -1.2, yaw: 0.85, coat: COATS.bay, master: null });
  horse.root.position.y += 0.8;
}

function raiseFlag(scene) {
  wind.uDir.value.set(1, 0);
  const flag = new Flag(scene, FLAT, -3.72, -2.6, { height: 4.72, length: 6.3, drop: 2.5 });
  flag.U = 9;
  for (let i = 0; i < 700; i++) flag.step(1 / 200);
  flag.sync();
}
