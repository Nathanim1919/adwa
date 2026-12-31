import * as THREE from 'three';
import { rng } from '../core/noise.js';
import { Flag } from '../world/Flag.js';
import { SoldierCrowd } from '../world/SoldierCrowd.js';
import { ETHIOPIAN, ITALIAN, SOLDIER_KINDS } from '../world/soldierKinds.js';
import { Soldier } from './Soldier.js';

const ETHIOPIANS_SHARE = 0.45; // of the soldiers around Belay: where he fights, the Italians are the more numerous
const HALF_WIDTH = 54; // metres of front on each side of the middle, where most of them stand
const TRENCH_LIMIT = 16; // before the first attack the Italians wait here, however far away the Ethiopians are
const LINE_PACE = 2.6; // metres per second at which the front can move
const MARCH_PACE = 6.5; // the same, when it has a long way to go
const DAYBREAK_FRONT = 110; // farther south it is still night, and the Italians have not come yet
const TIDE_METRES = 9; // how far the soldiers' own success can push the front
const EBB = 0.008; // without Belay the front slowly sinks back
const CROWDED = 4; // metres; each comrade already on an enemy makes him seem this much farther away
const CELL = 6; // metres of one square of the search grid
const CHARGE_PAUSE = [2.5, 5.5];
const CHARGE_WIDTH = 13;
const CHARGE_SECONDS = 16;
const FLAGS = 6;
const LENS_CLEARANCE = 7; // in a scene nobody walks through the picture
const BLOCKS_LENS = 1.7; // metres; whoever stands this close to the camera would hide everything
const LOUD_SHOTS_PER_SECOND = 9;
const SHELL_PAUSE = [5, 11];
const RETREAT_PACE = 1.2; // metres per second at which the Italians give up ground: they fight for it
const MAX_CLOSE_TO_BELAY = 3; // soldiers who may go for him with the bayonet at once, besides those of the story
const MAX_AIMING_AT_BELAY = 3;
const CLOSE_TO_BELAY = 11; // metres
const BATTLE_IS_NEAR = 34; // metres from Belay to the next Italian

const COTTON_TONES = [0xffffff, 0xfffaf0, 0xf6efe0, 0xefe6d4, 0xffffff, 0xe6ddca] // white cotton;
const UNIFORM_TONES = [0xffffff, 0xf6f4ea, 0xe9e8da];
const HORSE_COATS = [
  [1, 1, 1],
  [1.7, 1.15, 0.8],
  [0.42, 0.46, 0.52],
  [3.4, 5.2, 7.4],
  [2.2, 2.3, 1.9],
];
const between = ([low, high]) => low + Math.random() * (high - low);

/**
 * Two armies that really fight. Every soldier looks for an enemy, shoots, charges, falls or gives ground by himself.
 * The level only moves `front`, the line (a z on the map, north is smaller) that the Ethiopians are trying to win.
 * How well the fight goes around that line, the `tide`, depends on the soldiers, and above all on Belay.
 */
export class Battlefield {
  constructor(game, strength) {
    Object.assign(this, { game, strength, on: false, front: 150, line: 150, defence: TRENCH_LIMIT, tide: 0, soldiers: [], crowds: {}, grid: new Map() });
    this.loudness = 0;
    this.chargeIn = 4;
    this.shellIn = 6;
    this.facingBelay = new Set();
    this.isNearBelay = false;
    this.fallen = { [ETHIOPIAN]: 0, [ITALIAN]: 0 };
    this.banner = new Flag(game.scene, game.terrain, 0, 170, { carried: true, length: 2.1, drop: 1.4, W: 18, H: 12 });
    this.flags = Array.from({ length: FLAGS }, () => this.banner.copy(game.scene, 4.1));
    for (const flag of this.flags) flag.visible = false;
  }

  async load() {
    const random = rng(18);
    const sizes = { [ETHIOPIAN]: this.strength * ETHIOPIANS_SHARE, [ITALIAN]: this.strength * (1 - ETHIOPIANS_SHARE) };
    for (const [name, kind] of Object.entries(SOLDIER_KINDS)) {
      const count = Math.round(kind.share * (sizes[kind.side] ?? 0));
      this.crowds[name] = await SoldierCrowd.create(this.game.scene, kind, Math.max(count * 2, 40));
      for (let i = 0; i < count; i++) this.enlist(name, random);
      await new Promise((done) => setTimeout(done)); // lets the loading screen move
    }
    this.bearers = this.soldiers.filter((s) => s.side === ETHIOPIAN && !s.kind.mounted).filter((_, i) => i % 14 === 3);
  }

  enlist(kindName, random = Math.random) {
    const kind = SOLDIER_KINDS[kindName];
    const pick = (list) => list[Math.floor(random() * list.length)];
    const isItalian = kind.side === ITALIAN;
    const cloth = new THREE.Color(pick(isItalian ? UNIFORM_TONES : COTTON_TONES)).multiplyScalar(isItalian ? 0.85 + random() * 0.25 : 1.1 + random() * 0.35);
    const soldier = new Soldier(this, {
      kindName,
      lane: (random() < 0.5 ? -1 : 1) * random() ** 1.6 * HALF_WIDTH,
      rank: kind.mounted ? 14 + random() * 22 : (kind.shoots ? 0 : 3) + random() ** 1.5 * (isItalian ? 15 : 26),
      scale: (isItalian ? 1.03 : 0.94) + random() * 0.11, // their model is the smaller one
      skin: isItalian ? 0.9 + random() * 0.25 : 0.72 + random() * 0.5,
      tone: cloth.toArray(),
      coat: kind.mounted ? pick(HORSE_COATS) : HORSE_COATS[0],
    });
    this.soldiers.push(soldier);
    return soldier;
  }

  start() {
    this.on = true;
    this.line = this.front;
    this.defence = this.defenceGoal;
    this.onStart?.();
    for (const soldier of this.soldiers) soldier.fallIn();
    for (const flag of this.flags) flag.visible = true;
  }

  /** True once the armies are close enough to shoot, or Belay has ridden ahead and found the enemy alone. */
  get isFighting() {
    return this.on && !this.isWon && (this.isNearBelay || (this.enemyHasCome && this.line - this.defence < 45));
  }

  get enemyHasCome() {
    return this.front < DAYBREAK_FRONT;
  }

  isPresent(soldier) {
    return soldier.side !== ITALIAN || (this.enemyHasCome && (!this.isWon || soldier.out));
  }

  /** Moves both armies at once, when the story leaps ahead. */
  jumpTo(front) {
    this.front = this.line = front;
    this.defence = this.defenceGoal;
    for (const soldier of this.soldiers) if (!soldier.out) soldier.fallIn();
  }

  /** The battle is over: the Italians are gone, the others cheer, and the fallen stay where they are. */
  win() {
    this.isWon = true;
    this.line = this.front;
    for (const soldier of this.soldiers) {
      if (soldier.out) soldier.liesFor = Infinity;
      else if (soldier.side === ETHIOPIAN) soldier.fallIn();
    }
  }

  /** Where the first rank of an army stands. */
  lineOf(side) {
    if (side === ETHIOPIAN) return this.line + 8;
    return this.defence;
  }

  get defenceGoal() {
    return Math.min(this.line - 8, TRENCH_LIMIT);
  }

  /* ---------------------------------------------------------------- one frame */

  update(dt, eye, camera) {
    if (!this.on) return;
    this.moveLine(dt);
    this.sortIntoGrid();
    this.isNearBelay = Boolean(this.nearestEnemy(this.game.player.pos, ETHIOPIAN, BATTLE_IS_NEAR));
    this.loudness = Math.max(0, this.loudness - dt * LOUD_SHOTS_PER_SECOND);
    if (this.isFighting) this.command(dt);
    for (const soldier of this.soldiers) if (this.isPresent(soldier)) soldier.update(dt);
    this.draw(eye, camera);
    this.carryFlags(dt);
  }

  moveLine(dt) {
    this.tide = THREE.MathUtils.clamp(this.tide - EBB * dt, -1, 1);
    const goal = this.front - (this.isFighting ? this.tide * TIDE_METRES : 0);
    const pace = (this.line - this.front > 12 ? MARCH_PACE : LINE_PACE) * dt;
    this.line += THREE.MathUtils.clamp(goal - this.line, -pace, pace);
    this.defence += THREE.MathUtils.clamp(this.defenceGoal - this.defence, -RETREAT_PACE * dt, RETREAT_PACE * dt);
  }

  /** The orders of the day: groups that charge together, and shells between the lines. */
  command(dt) {
    if ((this.chargeIn -= dt) <= 0) {
      this.chargeIn = between(CHARGE_PAUSE);
      this.orderCharge();
    }
    if ((this.shellIn -= dt) <= 0) {
      this.shellIn = between(SHELL_PAUSE);
      this.farShell();
    }
  }

  orderCharge() {
    const { player } = this.game;
    const isNearBelay = Math.random() < 0.6;
    const lane = isNearBelay ? player.pos.x + (Math.random() - 0.5) * 24 : (Math.random() * 2 - 1) * HALF_WIDTH;
    const side = Math.random() < 0.72 + this.tide * 0.2 ? ETHIOPIAN : ITALIAN;
    let voices = 0;
    for (const soldier of this.soldiers) {
      if (soldier.side !== side || soldier.out || Math.abs(soldier.pos.x - lane) > CHARGE_WIDTH) continue;
      if (soldier.kind.shoots && Math.random() < 0.55) continue; // some go on shooting
      soldier.charge(CHARGE_SECONDS);
      if (voices++ < 3) this.game.after(Math.random(), () => this.game.fightSounds.warCry(soldier));
    }
  }

  /** The guns also fire at the others, not only at Belay. */
  farShell() {
    const { war, player, talking } = this.game;
    const x = player.pos.x + (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 34);
    if (!talking) war.shell(x, this.line + 6 + Math.random() * 12, { fuse: 1.4, r: 3.6, dmg: 0, hush: true });
  }

  /* ---------------------------------------------------------------- finding each other */

  sortIntoGrid() {
    this.grid.clear();
    for (const soldier of this.soldiers) soldier.hunters = 0;
    for (const { foe, out } of this.soldiers) if (!out && foe?.isSoldier) foe.hunters++;
    for (const soldier of this.soldiers) {
      if (soldier.out || !this.isPresent(soldier)) continue;
      const key = this.cellOf(soldier.pos.x, soldier.pos.z);
      const cell = this.grid.get(key);
      if (cell) cell.push(soldier);
      else this.grid.set(key, [soldier]);
    }
  }

  cellOf(x, z) {
    return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  }

  /** Calls `visit(soldier, distance)` for everybody standing within `range` metres. */
  around({ x, z }, range, visit) {
    const reach = Math.ceil(range / CELL);
    for (let i = -reach; i <= reach; i++)
      for (let j = -reach; j <= reach; j++) {
        const cell = this.grid.get(this.cellOf(x + i * CELL, z + j * CELL));
        if (!cell) continue;
        for (const soldier of cell) {
          const distance = Math.hypot(soldier.pos.x - x, soldier.pos.z - z);
          if (distance < range && !soldier.out) visit(soldier, distance);
        }
      }
  }

  nearestEnemy(pos, side, range) {
    let best = null;
    let bestScore = Infinity;
    this.around(pos, range, (soldier, distance) => {
      if (soldier.side === side) return;
      const score = distance + soldier.hunters * CROWDED;
      if (score >= bestScore) return;
      best = soldier;
      bestScore = score;
    });
    return best;
  }

  /** Italians whom Belay and his friends can strike. */
  enemiesNear(pos, range) {
    const list = [];
    if (this.isFighting) this.around(pos, range, (soldier) => soldier.side === ITALIAN && list.push(soldier));
    return list;
  }

  /**
   * May this soldier go for Belay himself? Only a few at a time, so that the fight stays fair.
   * Returns 'close' for the bayonet, 'aim' for a shot, or null.
   */
  taskAgainstBelay(soldier, distance) {
    const { player, talking } = this.game;
    for (const other of this.facingBelay) if (other.out || other.foe !== player) this.facingBelay.delete(other);
    if (talking || player.out || !player.control) return null;
    let close = 0;
    let aiming = 0;
    for (const other of this.facingBelay) {
      if (other === soldier) continue;
      if (other.task === 'close') close++;
      else aiming++;
    }
    if (distance < CLOSE_TO_BELAY && close < MAX_CLOSE_TO_BELAY) return 'close';
    return aiming < MAX_AIMING_AT_BELAY ? 'aim' : null;
  }

  /* ---------------------------------------------------------------- what happens to people */

  /** Someone fell. Every loss moves the front a little; what Belay does moves it most. */
  lost(soldier, by) {
    const { player } = this.game;
    this.fallen[soldier.side]++;
    const weight = by === player ? 0.07 : by?.isNpc ? 0.03 : 1.8 / this.strength;
    this.tide += soldier.side === ITALIAN ? weight : -weight * 0.7;
    if (by === player) this.shakeNerve(soldier.pos);
  }

  /** One of the story's own enemies is beaten, and both armies see it. */
  championFell(pos) {
    this.tide += 0.1;
    this.shakeNerve(pos);
  }

  /** Those who see Belay strike a man down lose heart for a moment; his own people press on. */
  shakeNerve(pos) {
    this.around(pos, 9, (soldier) => {
      if (soldier.side === ITALIAN && Math.random() < 0.4) soldier.giveGround(2 + Math.random() * 2);
      else if (soldier.side === ETHIOPIAN) soldier.charge(8);
    });
  }

  /** Belay's call is heard by everybody around him. */
  rally(pos) {
    this.tide += 0.15;
    this.around(pos, 26, (soldier, distance) => {
      if (soldier.side === ETHIOPIAN) soldier.charge(12);
      else if (distance < 11) soldier.giveGround(3);
    });
  }

  /** Belay or one of his friends hits a soldier with anything: a blade, a foot, a spear, a horse, a bullet. */
  strike(by, soldier, move) {
    const { game } = this;
    const { player, fx, audio, rig, fightSounds } = game;
    if (soldier.out) return;
    const byBelay = by === player;
    const place = soldier.pointInFront(0.2, 0.68);
    if (soldier.guards(move)) {
      soldier.parry(by);
      fx.sparks(place, 9);
      if (byBelay) rig.shake(0.25);
      return;
    }
    soldier.hp -= move.dmg * (byBelay && by.sword ? 1.25 : 1);
    const isDown = soldier.hp <= 0;
    fightSounds.struck(soldier, move);
    fx.sparks(place, isDown ? 14 : 8, move.name === 'fury');
    if (isDown) soldier.fallFrom(by.pos, by, Boolean(move.knock));
    else {
      soldier.stagger(move.knock ? 0.8 : 0.5);
      soldier.knock(by, move.knock ? 5 : 2.4);
      fightSounds.hurt(soldier);
    }
    if (!byBelay) return;
    audio.hit(move.big ? 1.15 : 0.9);
    if (move.big) audio.slam();
    game.stopT = isDown ? 0.09 : 0.04;
    rig.shake(isDown || move.big ? 0.7 : 0.35);
    player.combo++;
    player.comboT = 2.4;
    player.gain(move.name === 'fury' ? 0 : isDown ? 9 : 5);
  }

  blast(x, z, r) {
    this.around({ x, z }, r * 1.1, (soldier, distance) => {
      if (Math.random() < 1.15 - distance / (r * 1.3)) soldier.fallFrom({ x, z }, null, true);
    });
  }

  /** A rifle shot, seen and heard by whoever is near enough. */
  gunshot(soldier) {
    const { game } = this;
    const { war, camera, fx } = game;
    const forward = { x: Math.sin(soldier.yaw), y: 0.02, z: Math.cos(soldier.yaw) };
    const muzzle = soldier.pointInFront(1.15, 0.86);
    const distance = muzzle.distanceTo(camera.position);
    if (distance < 60 && this.loudness < 1) {
      this.loudness++;
      war.muzzle(muzzle, forward, distance, 0.7);
      return;
    }
    if (distance > 130) return;
    const { x, y, z } = muzzle;
    fx.emit({ x, y, z, life: 0.08, s0: 0.45, s1: 0.1, a: 1, r: 4, gr: 2.4, b: 0.9 });
    const drift = { vx: forward.x * 2.5, vy: 0.3, vz: forward.z * 2.5, drag: 2 };
    fx.emit({ x, y, z, ...drift, life: 2.4, s0: 0.3, s1: 1.8, a: 0.3, r: 0.86, gr: 0.84, b: 0.8 });
  }

  /** A rider was struck: he lies on the ground, and his horse runs on alone. */
  unhorse(rider) {
    const horse = this.enlist('looseHorse');
    horse.takePlaceOf(rider);
    horse.lane = rider.pos.x + (Math.random() - 0.5) * 60;
    return horse;
  }

  dismiss(soldier) {
    this.soldiers.splice(this.soldiers.indexOf(soldier), 1);
  }

  /** Can the player see this place? New soldiers never appear before their eyes. */
  isSeen({ x, z }) {
    const { camera } = this.game;
    const toPlace = new THREE.Vector3(x - camera.position.x, 0, z - camera.position.z);
    return toPlace.length() < 110 && toPlace.normalize().dot(camera.getWorldDirection(new THREE.Vector3())) > 0.35;
  }

  /* ---------------------------------------------------------------- drawing */

  draw(eye, camera) {
    const { player, talking, rig } = this.game;
    SoldierCrowd.look(camera);
    for (const crowd of Object.values(this.crowds)) crowd.begin();
    for (const soldier of this.soldiers) {
      if (!this.isPresent(soldier)) continue;
      const isInTheWay = Math.hypot(soldier.pos.x - eye.x, soldier.pos.z - eye.z) < BLOCKS_LENS;
      if (isInTheWay && !rig.isFirstPerson) continue; // through his own eyes, Belay sees even the closest
      const distance = soldier.pos.distanceTo(eye);
      if (talking && (distance < LENS_CLEARANCE || soldier.pos.distanceTo(player.pos) < LENS_CLEARANCE)) continue;
      soldier.crowd.draw(soldier, distance, soldier.kind.mounted ? this.slope(soldier) : 0);
    }
    for (const crowd of Object.values(this.crowds)) crowd.finish();
  }

  /** How far a horse tips forward or back on a hillside. */
  slope({ pos, yaw }) {
    const { terrain } = this.game;
    const x = Math.sin(yaw) * 0.7;
    const z = Math.cos(yaw) * 0.7;
    return -Math.atan2(terrain.height(pos.x + x, pos.z + z) - terrain.height(pos.x - x, pos.z - z), 1.4);
  }

  carryFlags(dt) {
    this.banner.tick(dt);
    this.flags.forEach((flag, i) => {
      const bearer = this.bearers[i];
      flag.visible = Boolean(bearer) && !bearer.out;
      if (!flag.visible) return;
      flag.position.copy(bearer.pos);
      flag.rotation.set(-0.1, 0, Math.sin(this.game.time * 1.3 + i) * 0.04);
    });
  }
}
