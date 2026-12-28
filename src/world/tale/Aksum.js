import * as THREE from 'three';
import { fbm, rng } from '../../core/noise.js';
import { plantGrove } from '../Vegetation.js';
import { Gang, ROPE_HEIGHT, ROPE_SIDE, carve, createChisel, createHammer, pullRope, rejoice, working } from './labour.js';
import { createLand, hills, rubbleGeometry } from './landscape.js';
import { Mason, mapBySize, weatheredStone } from './masonry.js';
import { createPalace } from './palace.js';
import { RaisingStone } from './raising.js';
import { Rope } from './rope.js';
import { HOURS, place } from './staging.js';
import { createCarvedStele, createPlainStele, steleDepth } from './stele.js';

const { lerp, smoothstep } = THREE.MathUtils;

const GREAT_STELE = 23; // metres: about the height of the tallest one standing today
const LEANING = 0.62; // radians from upright, where the ramp holds it at first
const KNOT_HEIGHT = 0.66; // share of the stele below the ropes

const TEAMS = [-5.4, -1.9, 1.9, 5.4].map((x) => ({ x, knot: Math.sign(x) * (Math.abs(x) > 3 ? 1 : 0.55) }));
const PULLERS_IN_TEAM = 9;
const FIRST_PULLER = 14.5;
const PULLER_SPACING = 1.12;
const ROPE_AFTER_LAST = 3.2;
const LYING = { x: -10.5, z: 28, height: 13, bed: 0.42 };
const CARVING_SECONDS = 0.92;
const REST_BEFORE_CHEERING = 1.1;
const CHEERS_PER_SECOND = 0.85;

/** Who does what, by their number in the troupe. */
const CALLER = 3;
const CARVERS = [4, 7];

/** Aksum: a great stele is raised, while the next one is still being carved. */
export class Aksum {
  static async create(players, dust, crowded) {
    const picture = new Aksum(players, dust, crowded);
    await picture.callGangs(crowded);
    return picture;
  }

  constructor(players, dust, crowded) {
    this.players = players;
    this.dust = dust;
    this.group = new THREE.Group();
    this.hasGround = true;
    this.light = HOURS.golden;
    this.stone = new RaisingStone(LEANING);
    this.stele = createCarvedStele(GREAT_STELE);
    this.group.add(createCountry(), this.stele, createRamp(), createSocket(), ...createOlderStelae(), createWorkshop());
    const palace = createPalace();
    palace.position.set(31, 0, -34);
    palace.rotation.y = -0.45;
    this.group.add(palace);
    plantGrove(this.group, treePlaces(crowded ? 80 : 40), crowded ? 0.6 : 0.4);
    this.shareWork();
  }

  shareWork() {
    const everyone = this.players.map((player, i) => ({ player, i }));
    this.caller = this.players[CALLER];
    this.carvers = everyone
      .filter(({ i }) => CARVERS.includes(i))
      .map(({ player }, i) => {
        const tools = { hammer: createHammer(), chisel: createChisel() };
        this.group.add(tools.hammer, tools.chisel);
        return { player, tools, side: i % 2 ? -1 : 1, z: LYING.z - 4 - i * 2.3, offset: i * 0.43 };
      });
    this.teams = TEAMS.map((team) => {
      const rope = new Rope();
      this.group.add(rope.mesh);
      const from = new THREE.Vector3(team.x, 0, FIRST_PULLER);
      return { ...team, rope, from, away: new THREE.Vector3(team.x * 0.055, 0, 1).normalize() };
    });

    /* the troupe takes the places that the camera sees best; the gangs fill the others */
    const heroes = everyone.filter(({ i }) => i !== CALLER && !CARVERS.includes(i)).map(({ player }) => player);
    const slots = this.teams.flatMap((team, t) =>
      Array.from({ length: PULLERS_IN_TEAM }, (_, row) => ({
        team,
        row,
        side: row % 2 ? 1 : -1,
        nearness: (t === 3 ? 0 : 6) + row + t * 0.1,
      })),
    );
    slots.sort((a, b) => a.nearness - b.nearness);
    this.heroes = heroes.map((player, i) => ({ player, slot: slots[i] }));
    this.otherSlots = slots.slice(heroes.length);
  }

  async callGangs() {
    const gang = (kind, side) => {
      const people = this.otherSlots.filter((slot) => slot.side === side).map((slot) => ({ slot }));
      return Gang.create(this.group, kind, people, {
        pull: working('idle', (person, phase) => pullRope(person, phase, side)),
        cheer: working('idle', rejoice),
      });
    };
    this.gangs = await Promise.all([gang('fighter', 1), gang('youth', -1)]);
  }

  begin() {
    this.stone.reset();
    this.cheering = false;
    this.lastPhase = 0;
    this.stele.rotation.x = -LEANING;
    this.stele.updateMatrixWorld(true);
    this.shortest = undefined;
    for (const { player, slot } of this.heroes) {
      place(player, 0, 0, 0, 0, 'idle');
      player.setMood({ browDown: 0.8, frown: 0.3 });
      this.stand(player, slot, 0);
    }
    place(this.caller, 0, 0.5, 11.2, 0.12, 'call', 1);
    for (const { player, side, z } of this.carvers) place(player, LYING.x + side * 1.32, 0, z, (-side * Math.PI) / 2, 'idle');
    for (const gang of this.gangs) gang.show('pull');
    for (const team of this.teams) {
      team.length = this.knotOf(team).distanceTo(this.handOf(team, 0));
      team.rope.lay(this.knotOf(team), this.handOf(team, 0));
    }
    this.update(0, 0);
  }

  /** The last lines tell of a stone that already stands, or is about to. */
  turnTo(line) {
    if (line >= 2) this.stone.hurry(0.1);
  }

  knotOf({ knot }) {
    const width = 1.05;
    const { angle } = this.stone;
    const up = GREAT_STELE * KNOT_HEIGHT;
    const out = steleDepth(GREAT_STELE) * 0.42;
    return new THREE.Vector3(knot * width, up * Math.cos(angle) + out * Math.sin(angle), out * Math.cos(angle) - up * Math.sin(angle));
  }

  /** Where the rope passes the hands, `along` metres behind the first ones. */
  handOf({ from, away }, along) {
    return from
      .clone()
      .addScaledVector(away, along)
      .setY(lerp(ROPE_HEIGHT, 0.04, this.letGo ?? 0));
  }

  /** How many metres of rope have come in since the beginning. */
  travelOf(team) {
    const reachAt = (travel) => this.knotOf(team).distanceTo(this.handOf({ ...team }, travel));
    let travel = team.travel ?? 0;
    for (let i = 0; i < 4; i++) travel += team.length - reachAt(travel); // the rope keeps its length, so the hands move back
    return Math.max(0, travel);
  }

  stand(player, slot, phase) {
    const { x, z, yaw } = this.spotOf(slot);
    player.root.position.set(x, 0, z);
    player.root.rotation.y = yaw;
    if (!this.cheering) pullRope(player, phase, slot.side, this.stone.landed ? 0 : 1);
  }

  spotOf({ team, row, side }) {
    const { away } = team;
    const hand = this.handOf(team, (team.travel ?? 0) + row * PULLER_SPACING + 0.3);
    const yaw = Math.atan2(-away.x, -away.z);
    const stepAside = side * ROPE_SIDE + (this.cheering ? side * 0.25 : 0);
    return { x: hand.x - Math.cos(yaw) * stepAside, z: hand.z + Math.sin(yaw) * stepAside, yaw };
  }

  update(time, dt) {
    const { stone } = this;
    const stoodBefore = stone.landed;
    stone.update(dt);
    this.stele.rotation.x = -stone.angle;
    if (stone.landed && !stoodBefore) this.land();
    if (!stone.landed && stone.phase < this.lastPhase) this.heave();
    this.lastPhase = stone.phase;
    if (!this.cheering && stone.sinceLanding > REST_BEFORE_CHEERING) this.cheer();
    this.letGo = this.cheering ? smoothstep(stone.sinceLanding, REST_BEFORE_CHEERING, REST_BEFORE_CHEERING + 0.5) : 0;

    for (const team of this.teams) this.moveRope(team, dt);
    this.heroes.forEach(({ player, slot }, i) => {
      this.stand(player, slot, stone.phase);
      if (this.cheering) rejoice(player, time * CHEERS_PER_SECOND + i * 0.17);
    });
    if (this.cheering) rejoice(this.caller, time * CHEERS_PER_SECOND);
    for (const gang of this.gangs)
      gang.update(({ slot, phase }) => ({
        ...this.spotOf(slot),
        y: 0,
        phase: this.cheering ? phase + time * CHEERS_PER_SECOND : stone.landed ? 0.98 : stone.phase + phase * 0.03,
      }));
    for (const carver of this.carvers) this.carveOn(carver, time);
  }

  moveRope(team, dt) {
    if (!this.cheering) team.travel = this.travelOf(team);
    const hand = this.handOf(team, team.travel);
    const slack = this.cheering ? 3.5 * this.letGo : 0.16 * (1 - this.stone.pull);
    const { held } = team.rope;
    const inHands = (PULLERS_IN_TEAM - 1) * PULLER_SPACING + 0.6;
    held.forEach((point, i) => {
      const share = i / (held.length - 1);
      const along = share * (inHands + ROPE_AFTER_LAST);
      const fallen = smoothstep(along, inHands, inHands + 1.3);
      point.copy(this.handOf(team, team.travel + along));
      point.y = lerp(point.y, 0.04, fallen);
      point.x += Math.sin(along * 2.2) * 0.35 * fallen;
    });
    team.rope.update(dt, this.knotOf(team), hand, team.length + slack);
  }

  carveOn({ player, tools, side, z, offset }, time) {
    const blow = (time / CARVING_SECONDS + offset) % 1;
    const place = Math.floor(time / CARVING_SECONDS / 5 + offset);
    const top = LYING.bed + steleDepth(LYING.height);
    const point = this.group.localToWorld(new THREE.Vector3(LYING.x + side * 0.42, top, z + ((place * 0.37) % 1) * 0.3 - 0.15));
    const out = new THREE.Vector3(side * 0.5, 1, 0).normalize();
    carve(player, tools, point, out, blow);
    if (blow < (tools.blow ?? 0)) this.chips(point);
    tools.blow = blow;
  }

  chips(point) {
    const { x, y, z } = this.group.worldToLocal(point.clone());
    for (let i = 0; i < 5; i++)
      this.dust.emit({
        x,
        y,
        z,
        vx: Math.random() - 0.5,
        vy: 1 + Math.random(),
        vz: Math.random() - 0.5,
        g: -7,
        life: 0.5,
        s0: 0.03,
        s1: 0.02,
        a: 0.9,
        r: 0.75,
        gr: 0.72,
        b: 0.62,
      });
  }

  heave() {
    for (const { player } of this.heroes)
      if (Math.random() < 0.7) this.dust.dust(player.root.position.x, 0, player.root.position.z, 2, 0.8);
    this.dust.dust(0, 0.1, 1.4, 6, 1.3);
  }

  /** The foot of the stone drops into its socket. */
  land() {
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      this.dust.dust(Math.sin(angle) * 1.9, 0, Math.cos(angle) * 1.5, 3, 2.6);
    }
    this.onThud?.();
  }

  cheer() {
    this.cheering = true;
    for (const gang of this.gangs) gang.show('cheer');
    for (const { player } of this.heroes) {
      player.setMood({ smile: 1, browUp: 0.5 });
    }
    this.caller.play('idle', 0.35);
  }

  dispose() {
    for (const gang of this.gangs) gang.dispose();
  }
}

/* ------------------------------------------------------- the country */

function heightAt(x, z) {
  const southward = smoothstep(z, -25, 35);
  const uneven = (fbm(x * 0.12, z * 0.12) - 0.45) * 0.5 * smoothstep(Math.hypot(x, z - 10), 26, 44);
  return -0.02 + uneven + hills(x, z, lerp(44, 56, southward), lerp(17, 6, southward));
}

const EARTH = new THREE.Color(0x7d6c57);
const DRY_GRASS = new THREE.Color(0x787037);
const GREEN_HILL = new THREE.Color(0x49562a);

function createCountry() {
  const colorAt = (color, x, z, y) => {
    const grass = smoothstep(fbm(x * 0.16 + 4, z * 0.16), 0.38, 0.52) * (0.35 + 0.65 * smoothstep(Math.hypot(x, z - 12), 10, 22));
    color.copy(EARTH).lerp(DRY_GRASS, grass);
    color.lerp(GREEN_HILL, smoothstep(y, 0.8, 5) * (0.5 + fbm(x * 0.2, z * 0.2)));
  };
  return createLand({ heightAt, colorAt });
}

function treePlaces(count) {
  const random = rng(41);
  const places = [];
  while (places.length < count) {
    const angle = Math.PI + (random() - 0.5) * 4.4;
    const radius = 40 + random() * 34;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    if (Math.hypot(x - 31, z + 34) < 15) continue; // the palace
    places.push({ kind: random() < 0.6 ? 'olive' : 'juniper', x, y: heightAt(x, z) - 0.1, z, size: 0.8 + random() * 0.8 });
  }
  return places;
}

/** A ramp of earth between dry stone walls; the stele was drawn up its long side, and now leans against the short one. */
function createRamp() {
  const lean = Math.tan(LEANING);
  const back = steleDepth(GREAT_STELE) / 2;
  const top = 8.2;
  const profile = new THREE.Shape();
  const wallAt = (y) => back * 1.25 + y * lean;
  profile.moveTo(wallAt(-0.3), -0.3);
  profile.lineTo(wallAt(top), top);
  profile.lineTo(wallAt(top) + 3.2, top - 0.2);
  profile.lineTo(wallAt(top) + 25, -0.3);
  profile.closePath();
  const width = 6.4;
  const solid = new THREE.ExtrudeGeometry(profile, { depth: width, bevelEnabled: false, steps: 1 });
  solid.rotateY(Math.PI / 2).translate(-width / 2, 0, 0);
  const geometry = mapBySize(solid, 2.6);
  const wall = weatheredStone({ texture: 'drystone', color: 0x8c7860, streaks: 0.3 });
  const earth = weatheredStone({ texture: 'ground', color: 0x77634c, streaks: 0 });
  const ramp = new THREE.Mesh(geometry, [wall, earth]);
  ramp.castShadow = ramp.receiveShadow = true;
  return ramp;
}

/** Heavy slabs around the foot, the packing stones beside them, and the block on which the caller stands. */
function createSocket() {
  const mason = new Mason();
  for (const side of [-1, 1]) {
    mason.box('stone', 1.5, 0.42, 3.4, side * 2.35, -0.1, -1.7);
    mason.box('stone', 0.5, 0.75, 1.1, side * 1.85, -0.1, -0.5);
  }
  mason.box('stone', 3.4, 0.24, 1.1, 0, -0.1, 1.25);
  mason.box('stone', 1.5, 0.5, 1.2, 0, 0, 10.6);
  const random = rng(12);
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const size = 0.14 + random() * 0.26;
    mason.add('stone', rubbleGeometry(size, i).translate(side * (3.3 + random() * 1.8), size * 0.4, -2.5 + random() * 6));
  }
  return mason.build({ stone: weatheredStone({ texture: 'plaster', color: 0x857f6e, streaks: 0.4 }) }, { metresPerTile: 1.6 });
}

/** The stones of earlier kings, and the long terrace wall behind them. */
function createOlderStelae() {
  const carved = createCarvedStele(17.5);
  carved.position.set(-15.5, -0.1, -13);
  carved.rotation.y = 0.12;
  const plain = [
    [-24, -9, 8.5, 0.02],
    [-9.2, -17, 6, -0.04],
    [11, -14, 9.5, 0.015],
    [17.5, -9, 5.2, -0.06],
    [22, -19, 7.4, 0.03],
    [-31, -20, 6.6, 0.05],
    [-20, 2, 3.6, -0.09],
  ].map(([x, z, height, tilt]) => {
    const stele = createPlainStele(height);
    stele.position.set(x, 0, z);
    stele.rotation.set(0, x * 0.03, tilt);
    return stele;
  });
  const wall = new Mason();
  for (const [x, length] of [
    [-24, 32],
    [23, 28],
  ])
    wall.box('stone', length, 1.7, 0.9, x, -0.3, -23.5);
  return [
    carved,
    ...plain,
    wall.build({ stone: weatheredStone({ texture: 'drystone', color: 0x8c7860, streaks: 0.25 }) }, { metresPerTile: 2.4 }),
  ];
}

/** The next stele lies on timber rollers while it is carved. */
function createWorkshop() {
  const workshop = new THREE.Group();
  const lying = createCarvedStele(LYING.height);
  lying.rotation.x = -Math.PI / 2;
  lying.position.set(LYING.x, LYING.bed + steleDepth(LYING.height) / 2, LYING.z);
  const timber = new Mason();
  const random = rng(5);
  for (let i = 0; i < 7; i++)
    timber.add(
      'wood',
      new THREE.CylinderGeometry(0.2, 0.21, 3.1, 12)
        .rotateZ(Math.PI / 2)
        .translate(LYING.x + random() * 0.3, 0.2, LYING.z - 0.8 - i * 1.85),
    );
  for (const side of [-0.62, 0.62]) timber.box('wood', 0.2, 0.05, 12.6, LYING.x + side, 0.39, LYING.z - 12.4);
  for (let i = 0; i < 24; i++) {
    const size = 0.05 + random() * 0.12;
    timber.add(
      'stone',
      rubbleGeometry(size, i + 50).translate(LYING.x + (random() < 0.5 ? -1 : 1) * (0.95 + random()), size * 0.4, LYING.z - random() * 11),
    );
  }
  workshop.add(
    lying,
    timber.build(
      {
        wood: weatheredStone({ texture: 'bark', color: 0x866849, streaks: 0.2 }),
        stone: weatheredStone({ texture: 'plaster', color: 0x949080, streaks: 0 }),
      },
      { metresPerTile: 0.9 },
    ),
  );
  return workshop;
}
