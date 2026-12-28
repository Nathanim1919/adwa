import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { Character } from '../characters/Character.js';
import { DRUM_AT, MASINKO_AT, clap, playDrum, playMasinko } from '../characters/dancing.js';
import { mateb } from '../characters/gear.js';
import { createMesob, createRawMeat } from './Feast.js';
import { PLACES } from './layout.js';
import { Gang, rejoice, working } from './tale/labour.js';
import { stretch } from './tale/staging.js';

const FULL_CIRCLE = Math.PI * 2;
const WALKING_SPEED = 1.15;
const FRONT_ROW = 3.9; // metres from the middle of the circle
const GAP = 0.42; // half the opening through which one walks in, in radians
const BEATS_IN_A_CLAP = 2; // the crowd's movement repeats after two beats
const PLATFORM = 0.36; // the floors of church and mosque lie this much higher than the ground
const TABLE_HEIGHT = 0.42;

/** The song of the feast: one beat lasts this long, and one falls on this second of the recording. */
const SECONDS_PER_BEAT = 0.643;
const A_BEAT_AT = 20.22;
const CORRECTION = 8; // how quickly the dancers catch up with the recording

const GREEN = 0x1f5136;
const BLUE = 0x24457a;
const CHARCOAL = 0x3b403e;
const WHITE = 0xf6f1e4;

/** The people one sees from near. In one village, `cross` and `crescent` live door to door. */
const PEOPLE = [
  { kind: 'elder', faith: 'cross', tint: { netela: WHITE } }, // the priest
  { kind: 'woman', faith: 'cross', tint: { tunic: CHARCOAL, turban: WHITE, sash: WHITE } },
  { kind: 'youth', faith: 'cross', tint: { tunic: BLUE } },
  { kind: 'woman', faith: 'cross', tint: { turban: 0x2f5a3c, sash: 0x2f5a3c } },
  { kind: 'elder', faith: 'crescent', tint: { tunic: WHITE, sash: GREEN } }, // the sheikh
  { kind: 'woman', faith: 'crescent', tint: { tunic: 0x6a2438, turban: 0xc99a2e, netela: 0xe2c98f } },
  { kind: 'youth', faith: 'crescent', capped: true, tint: { tunic: WHITE, sash: BLUE } },
  { kind: 'woman', faith: 'crescent', tint: { tunic: 0x24544c, turban: 0xe9dcc0, netela: 0xe9dcc0 } },
  { kind: 'kid', faith: 'cross', small: true },
  { kind: 'girl', faith: 'crescent', small: true },
];
/** On a small computer the front row is thinner, but both faiths are still there. */
const PEOPLE_ON_SMALL_COMPUTERS = [0, 1, 4, 5, 6, 8];
const CROWD = [
  { kind: 'woman', count: 36 },
  { kind: 'youth', count: 28 },
  { kind: 'fighter', count: 22 },
];

const heading = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/** Enkutatash, the Ethiopian New Year: a whole village of two faiths in one circle. */
export class Festival {
  static async create(game, crowded) {
    const chosen = crowded ? PEOPLE : PEOPLE_ON_SMALL_COMPUTERS.map((i) => PEOPLE[i]);
    const [people, drummer, fiddler, stool] = await Promise.all([
      Promise.all(
        chosen.map(async (look, i) => ({
          ...look,
          ch: await Character.create(look.kind, { tint: look.tint, scale: 0.97 + (i % 4) * 0.02 }),
        })),
      ),
      Character.create('guard', { tint: { tunic: GREEN } }),
      Character.create('fighter', { tint: { tunic: WHITE } }),
      Assets.model('stool'),
    ]);
    const festival = new Festival(game, people, drummer, fiddler, stool.scene);
    await festival.fillCircle(crowded);
    return festival;
  }

  constructor(game, people, drummer, fiddler, stool) {
    this.g = game;
    this.centre = PLACES.feast;
    this.entrance = heading(this.centre, { x: 8, z: 8 }); // where the path comes in
    this.group = new THREE.Group();
    this.people = people;
    this.time = A_BEAT_AT;
    this.isCheering = false;
    this.gangs = [];

    for (const person of people) {
      if (person.capped) person.ch.attach('Head', createCap(person.ch.height));
      else if (person.faith === 'cross' && !person.small) mateb(person.ch);
      person.ch.setMood({ smile: 0.8 });
      this.group.add(person.ch.root);
    }
    this.musicians = [
      { ch: drummer, play: playDrum },
      { ch: fiddler, play: playMasinko, tool: createBow() },
    ];
    this.musicians.forEach(({ ch, tool }, i) => {
      const angle = this.entrance + Math.PI + (i ? 0.17 : -0.17);
      this.stand({ ch }, this.around(angle, FRONT_ROW), angle + Math.PI);
      const instrument = i ? createMasinko() : createKebero();
      instrument.position.copy(ch.root.position);
      instrument.rotation.y = ch.root.rotation.y;
      this.group.add(ch.root, instrument);
      if (tool) this.group.add(tool);
    });
    this.layTables(stool);
    this.group.visible = false;
    game.scene.add(this.group);
    game.systems.push(this);
  }

  /** The rows behind, drawn by the graphics card at the price of a few people. */
  async fillCircle(crowded) {
    const share = crowded ? 1 : 0.5;
    const movements = {
      clap: working('idle', (person, phase) => clap(person, phase * BEATS_IN_A_CLAP)),
      cheer: working('idle', rejoice),
    };
    const total = CROWD.reduce((sum, { count }) => sum + Math.round(count * share), 0);
    let place = 0;
    for (const { kind, count } of CROWD) {
      const people = Array.from({ length: Math.round(count * share) }, () => {
        const mixed = (place++ * 0.618) % 1; // neighbours are not all of one kind
        const row = place % 3;
        const angle = this.entrance + GAP + mixed * (FULL_CIRCLE - 2 * GAP);
        const spot = this.around(angle, FRONT_ROW + 1.05 + row * 0.95 + (place % total) * 0.004);
        return { ...spot, yaw: angle + Math.PI };
      });
      const gang = await Gang.create(this.group, kind, people, movements, null, !crowded);
      gang.show('clap');
      this.gangs.push(gang);
    }
  }

  /** One great injera for everybody. The meat lies apart, because each faith kills its own ox with its own prayer. */
  layTables(stool) {
    const { x, z } = this.centre;
    this.table = { x: x - 7.6, z: z + 6.2 };
    const bread = createMesob();
    bread.position.set(this.table.x, this.floor(this.table.x, this.table.z), this.table.z);
    this.group.add(bread);
    this.seats = Array.from({ length: 6 }, (_, i) => {
      const angle = ((i + 0.5) / 6) * FULL_CIRCLE;
      const seat = { x: this.table.x + Math.sin(angle) * 1.35, z: this.table.z + Math.cos(angle) * 1.35, yaw: angle + Math.PI };
      this.putStool(stool, seat.x, seat.z, 0.4);
      return seat;
    });
    for (const [dx, dz] of [
      [-2.6, -1.6],
      [2.5, -2.0],
    ]) {
      const [tableX, tableZ] = [this.table.x + dx, this.table.z + dz];
      this.putStool(stool, tableX, tableZ, TABLE_HEIGHT);
      const meat = createRawMeat();
      meat.position.set(tableX, this.floor(tableX, tableZ) + TABLE_HEIGHT, tableZ);
      this.group.add(meat);
    }
  }

  putStool(model, x, z, height) {
    const stool = model.clone();
    const size = new THREE.Box3().setFromObject(stool);
    stool.scale.multiplyScalar(height / (size.max.y - size.min.y));
    stool.position.set(x, this.floor(x, z), z);
    this.group.add(stool);
  }

  /* ------------------------------------------------------------ places */

  floor(x, z) {
    const ground = this.g.terrain.height(x, z);
    for (const [house, radius] of [
      [PLACES.church, 9.4],
      [PLACES.mosque, 7.2],
    ])
      if (Math.hypot(x - house.x, z - house.z) < radius) return Math.max(ground, this.g.terrain.height(house.x, house.z) + PLATFORM);
    return ground;
  }

  around(angle, radius) {
    const [x, z] = [this.centre.x + Math.sin(angle) * radius, this.centre.z + Math.cos(angle) * radius];
    return { x, y: this.floor(x, z), z };
  }

  stand(person, { x, z }, yaw, clip = 'idle') {
    const { ch } = person;
    ch.root.position.set(x, this.floor(x, z), z);
    ch.root.rotation.y = yaw;
    ch.root.visible = true;
    ch.model.position.set(0, 0, 0);
    ch.look = null;
    ch.play(clip, 0);
    person.walk = null;
    person.claps = false;
  }

  ofFaith = (faith) => this.people.filter((person) => person.faith === faith);

  /** People of one faith walk to the door of their house of prayer. `door` is the direction it faces. */
  walkToPrayer(faith, house, door) {
    for (const { ch } of this.people) ch.root.visible = false;
    this.ofFaith(faith).forEach((person, i) => {
      const aside = ((i % 3) - 1) * 0.75;
      const at = (away) => ({
        x: house.x + Math.sin(door) * away + Math.cos(door) * aside,
        z: house.z + Math.cos(door) * away - Math.sin(door) * aside,
      });
      const from = at(10.6 + i * 1.1);
      this.stand(person, from, door + Math.PI, 'walk');
      person.walk = { to: at(6.2), yaw: door + Math.PI };
    });
  }

  /** Everyone at one table, cross beside crescent. */
  sitDown() {
    const [cross, crescent] = ['cross', 'crescent'].map((faith) => this.ofFaith(faith).filter(({ small }) => !small));
    for (const { ch } of this.people) ch.root.visible = false;
    this.seats.forEach((seat, i) => {
      const person = (i % 2 ? crescent : cross)[i >> 1];
      if (person) this.stand(person, seat, seat.yaw, i % 3 ? 'sit' : 'sitTalk');
    });
  }

  /** Everyone into the circle, and the music begins. */
  formCircle() {
    this.hasBegun = true;
    this.people.forEach((person, i) => {
      const share = (i + 0.5) / this.people.length;
      const musicians = 0.38; // room for them opposite the entrance
      let angle = GAP + share * (FULL_CIRCLE - 2 * GAP - 2 * musicians);
      if (angle > Math.PI - musicians) angle += 2 * musicians;
      this.stand(person, this.around(this.entrance + angle, FRONT_ROW), this.entrance + angle + Math.PI);
      person.claps = true;
    });
  }

  cheer(isCheering) {
    this.isCheering = isCheering;
    for (const gang of this.gangs) gang.show(isCheering ? 'cheer' : 'clap');
  }

  /* -------------------------------------------------------------- time */

  /** Beats of the music since it began; whole numbers fall on the beat. */
  get beat() {
    return (this.time - A_BEAT_AT) / SECONDS_PER_BEAT;
  }

  /** How many seconds this moment is away from the nearest beat. */
  get offBeat() {
    return Math.abs(this.beat - Math.round(this.beat)) * SECONDS_PER_BEAT;
  }

  /** Follows the recording. Browsers report its time in small jumps, so the clock runs by itself and is only corrected. */
  keepTime(dt) {
    this.time += dt;
    const heard = this.g.soundtrack.feastTime;
    if (heard === null) return;
    const behind = heard - this.time;
    this.time += Math.abs(behind) > 0.25 ? behind : behind * Math.min(1, dt * CORRECTION);
  }

  update(dt) {
    if (!this.group.visible || this.g.stageOpen) return;
    if (this.hasBegun) this.keepTime(dt);
    const { beat } = this;
    for (const person of this.people) {
      if (!person.ch.root.visible) continue;
      if (person.walk) this.stepAlong(person, dt);
      person.ch.update(dt);
      if (!person.claps) continue;
      if (this.isCheering) rejoice(person.ch, beat / 2);
      else clap(person.ch, beat);
    }
    for (const gang of this.gangs) {
      gang.current.mesh.visible = Boolean(this.hasBegun);
      gang.update((person) => ({ ...person, phase: beat / BEATS_IN_A_CLAP }));
    }
    for (const { ch, play, tool } of this.musicians) {
      ch.root.visible = Boolean(this.hasBegun);
      ch.update(dt);
      play(ch, beat, tool);
    }
  }

  stepAlong(person, dt) {
    const { position } = person.ch.root;
    const { to } = person.walk;
    const left = Math.hypot(to.x - position.x, to.z - position.z);
    if (left < 0.1) {
      person.walk = null;
      person.ch.root.visible = false; // inside
      return;
    }
    const step = Math.min(left, WALKING_SPEED * dt);
    position.x += ((to.x - position.x) / left) * step;
    position.z += ((to.z - position.z) / left) * step;
    position.y += (this.floor(position.x, position.z) - position.y) * Math.min(1, dt * 8);
  }

  /** The feast is over; everything made for it alone is given back. */
  close() {
    const { scene, systems } = this.g;
    scene.remove(this.group);
    if (systems.includes(this)) systems.splice(systems.indexOf(this), 1);
    for (const gang of this.gangs) gang.dispose();
  }
}

/* ---------------------------------------------------------- made things */

const shadowed = (geometry, material) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

/** The white cap of a Muslim man. */
function createCap(height) {
  const cloth = new THREE.MeshStandardMaterial({ color: 0xf2ecdc, roughness: 0.95 });
  const profile = [
    [0.066, 0],
    [0.068, 0.03],
    [0.062, 0.05],
    [0.001, 0.058],
  ].map(([radius, y]) => new THREE.Vector2(radius * height, y * height));
  const cap = shadowed(new THREE.LatheGeometry(profile, 28), cloth);
  cap.position.set(0, 0.075 * height, 0.004 * height);
  cap.rotation.x = -0.14;
  const holder = new THREE.Group();
  holder.add(cap);
  return holder;
}

/** The great drum, hung before the belly, a skin at each end. */
function createKebero() {
  const drum = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8c2f1c, roughness: 0.6 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9c39a, roughness: 0.8 });
  const { halfLength, height, ahead } = DRUM_AT;
  const outline = [
    [0.15, -halfLength],
    [0.2, -halfLength * 0.3],
    [0.2, halfLength * 0.3],
    [0.13, halfLength],
  ].map(([radius, y]) => new THREE.Vector2(radius, y));
  const body = shadowed(new THREE.LatheGeometry(outline, 28), wood);
  drum.add(body);
  for (const [end, radius] of [
    [-1, 0.152],
    [1, 0.132],
  ]) {
    const head = shadowed(new THREE.CylinderGeometry(radius, radius, 0.02, 28), skin);
    head.position.y = end * halfLength;
    drum.add(head);
  }
  const LACES = 14;
  for (let i = 0; i < LACES; i++) {
    const angle = (i / LACES) * FULL_CIRCLE;
    const lace = shadowed(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), skin);
    const slant = angle + 0.2;
    stretch(
      lace,
      new THREE.Vector3(Math.sin(angle) * 0.17, -halfLength * 0.9, Math.cos(angle) * 0.17),
      new THREE.Vector3(Math.sin(slant) * 0.15, halfLength * 0.95, Math.cos(slant) * 0.15),
    );
    drum.add(lace);
  }
  drum.rotation.z = -Math.PI / 2;
  drum.position.set(0, height - 0.06, ahead + 0.06);
  const holder = new THREE.Group();
  holder.add(drum);
  return holder;
}

/** A fiddle with one string and a body shaped like a diamond. */
function createMasinko() {
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3219, roughness: 0.6 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xdcc8a2, roughness: 0.85 });
  const [foot, head] = [new THREE.Vector3(...MASINKO_AT.foot), new THREE.Vector3(...MASINKO_AT.head)];
  const neck = shadowed(new THREE.CylinderGeometry(0.011, 0.014, 1, 8), wood);
  stretch(neck, foot, head);
  const body = new THREE.Group();
  const box = shadowed(new THREE.BoxGeometry(0.2, 0.2, 0.08), wood);
  const face = shadowed(new THREE.BoxGeometry(0.19, 0.19, 0.01), skin);
  box.rotation.z = face.rotation.z = Math.PI / 4;
  face.position.z = 0.042;
  body.add(box, face);
  body.position.copy(foot).lerp(head, 0.16);
  body.quaternion.copy(neck.quaternion);
  const string = shadowed(new THREE.CylinderGeometry(0.002, 0.002, 1, 4), skin);
  const raised = new THREE.Vector3(0, 0, 0.06);
  stretch(string, foot.clone().add(raised), head.clone().add(raised.multiplyScalar(0.3)));
  const masinko = new THREE.Group();
  masinko.add(neck, body, string);
  return masinko;
}

function createBow() {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.02, 0, 0),
    new THREE.Vector3(0.16, 0.12, 0),
    new THREE.Vector3(0.36, 0, 0),
  );
  return shadowed(new THREE.TubeGeometry(curve, 14, 0.006, 6), new THREE.MeshStandardMaterial({ color: 0x3a2213, roughness: 0.7 }));
}
