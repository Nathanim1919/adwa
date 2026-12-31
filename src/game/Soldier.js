import * as THREE from 'three';
import { Motion } from '../world/SoldierCrowd.js';
import { ITALIAN, SOLDIER_KINDS } from '../world/soldierKinds.js';
import { covered } from './Riflemen.js';

const HEALTH = 26; // three ordinary cuts of Belay's sword, or one heavy one
const WALK = 1.6;
const RUN = 4.1;
const CHARGE = 5.4;
const GALLOP = 8.6;
const LOST_AFTER = 55; // metres; who has fallen so far behind simply arrives, if nobody is looking
const TURN = 7;
const RIFLE_RANGE = 34;
const SIGHT = 15; // metres in which a man with a blade goes for an enemy
const STRIKE_REACH = 1.55;
const NEXT_TO = 1.25; // two who fight stand this far apart
const ELBOW_ROOM = 0.75;
const LIES_FOR = [22, 45]; // seconds
const REAR = 58; // metres behind the line where fresh soldiers come from
const BLOW_AT_BELAY = { name: 'soldier', dmg: 9 };
const WINDUP = 0.42; // seconds in which Belay can answer
const SEES_BELAY = 32; // metres
const SHOT_AT_BELAY = { name: 'bullet', dmg: 8, shot: 1 };
const WARNING = 0.45; // seconds between the mark over a rifleman's head and his shot
const BESIDE_HORSE = 2.3; // a bayonet reaches a rider from here

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const between = ([low, high]) => low + Math.random() * (high - low);

/**
 * One man of the two armies. He keeps to his place in the line, and decides for himself whom to fight.
 * He has the few things that the rest of the game expects of a foe (pos, hp, out, state, ch), so that every weapon works on him.
 */
export class Soldier {
  isSoldier = true;
  radius = 0.3;
  vel = new THREE.Vector3();
  pos = new THREE.Vector3();
  yaw = 0;
  state = 'free';
  stunT = 0;
  out = false;
  foe = null;
  thinkIn = Math.random();
  chargeT = 0;
  retreatT = 0;
  act = null; // what he is in the middle of: { name, t, done }
  loaded = Math.random() * 4;

  constructor(field, { kindName, lane, rank, scale, skin, tone, coat }) {
    const kind = SOLDIER_KINDS[kindName];
    Object.assign(this, { field, kind, lane, rank, scale, skin, tone, coat, side: kind.side, crowd: field.crowds[kindName] });
    this.hp = this.maxHp = HEALTH;
    this.motion = new Motion('stand');
    this.ch = { height: this.crowd.height * scale + (kind.mounted ? 0.6 : 0), once: () => this.motion.play('hurt', true), release() {}, play() {}, setMood() {} };
    this.toEnemy = this.side === ITALIAN ? 1 : -1; // the way he faces, along z
  }

  /* what other parts of the game ask of a foe */
  free() {
    this.state = 'free';
  }
  release() {}
  guards(move) {
    return !move.breaks && !move.shot && this.state === 'free' && !this.act && Math.random() < 0.14;
  }
  face(target) {
    this.yaw = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
  }
  distTo({ pos }) {
    return Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z);
  }
  knock(from, power) {
    const away = Math.atan2(this.pos.x - from.pos.x, this.pos.z - from.pos.z);
    this.vel.set(Math.sin(away) * power, 0, Math.cos(away) * power);
  }

  /* ---------------------------------------------------------------- his place */

  get post() {
    return { x: this.lane, z: this.field.lineOf(this.side) - this.toEnemy * this.rank };
  }

  /** The line has moved on without him, so he follows it before he fights again. */
  get isLeftBehind() {
    return this.chargeT <= 0 && Math.abs(this.pos.z - this.post.z) > (this.kind.mounted ? 45 : 18);
  }

  /** Straight to his place in the line. */
  fallIn() {
    const { x, z } = this.post;
    this.stand(x + (Math.random() - 0.5) * 4, z);
    this.yaw = this.toEnemy > 0 ? 0 : Math.PI;
  }

  stand(x, z) {
    this.pos.set(x, this.field.game.terrain.height(x, z), z);
  }

  /** A fresh man takes over, far behind the line. */
  replace() {
    const { post, field } = this;
    const place = { x: this.lane, z: post.z - this.toEnemy * REAR };
    if (field.isSeen(place) || field.isSeen(this.pos)) return;
    this.stand(place.x, place.z);
    Object.assign(this, { out: false, state: 'free', hp: HEALTH, foe: null, act: null, chargeT: 0, retreatT: 0 });
    this.vel.set(0, 0, 0);
    this.motion.play('run', true);
  }

  takePlaceOf({ pos, yaw, coat, scale }) {
    this.pos.copy(pos);
    Object.assign(this, { yaw, coat, scale, runsAway: 9, out: true }); // nobody fights a horse
    this.motion.play('charge');
  }

  charge(seconds) {
    if (!this.out && this.retreatT <= 0) this.chargeT = Math.max(this.chargeT, seconds);
  }

  giveGround(seconds) {
    if (this.out) return;
    Object.assign(this, { retreatT: seconds, chargeT: 0, foe: null, act: null });
  }

  /* ---------------------------------------------------------------- one frame */

  update(dt) {
    const before = { x: this.pos.x, z: this.pos.z };
    if (this.runsAway !== undefined) this.runAway(dt);
    else if (this.out) this.lie(dt);
    else if (this.stunT > 0) this.reel(dt);
    else {
      if (this.state === 'stun') this.state = 'free';
      this.chargeT -= dt;
      this.retreatT -= dt;
      this.loaded -= dt;
      if ((this.thinkIn -= dt) <= 0) this.think();
      if (this.act) this.carryOn(dt);
      else if (this.foe) this.fight(dt);
      else this.keepPlace(dt);
    }
    this.slideAndSettle(dt);
    this.motion.advance(this.crowd, dt, Math.hypot(this.pos.x - before.x, this.pos.z - before.z));
  }

  /** Knocked away, or pushed by a neighbour; always on the ground. */
  slideAndSettle(dt) {
    const { pos, vel } = this;
    pos.x += vel.x * dt;
    pos.z += vel.z * dt;
    vel.multiplyScalar(Math.exp(-dt * 6));
    pos.y = this.field.game.terrain.height(pos.x, pos.z);
  }

  /** A few times a second: whom to fight, and is somebody standing on his toes? */
  think() {
    const { field } = this;
    this.thinkIn = 0.3 + Math.random() * 0.35;
    this.makeRoom();
    if (this.retreatT > 0) {
      this.foe = null;
      return;
    }
    if (this.act) return;
    this.foe = this.chooseBelay() ?? (this.isLeftBehind ? null : this.chooseFoe());
  }

  chooseFoe() {
    const { field, kind, foe } = this;
    const eager = this.chargeT > 0 || kind.mounted;
    const sight = kind.shoots && !eager ? RIFLE_RANGE : eager ? 26 : SIGHT;
    if (foe && !foe.out && foe.isSoldier && this.distTo(foe) < 5) return foe; // stays with the man in front of him
    if (!kind.shoots && !eager && Math.random() < 0.5) return null;
    return field.nearestEnemy(this.pos, this.side, sight);
  }

  chooseBelay() {
    if (this.side !== ITALIAN) return null;
    const { field } = this;
    const { player } = field.game;
    const distance = this.distTo(player);
    this.task = distance < SEES_BELAY ? field.taskAgainstBelay(this, distance) : null;
    if (!this.task) return null;
    field.facingBelay.add(this);
    return player;
  }

  makeRoom() {
    const { field, pos, vel } = this;
    field.around(pos, ELBOW_ROOM, (other, distance) => {
      if (other === this) return;
      const push = (1 - distance / ELBOW_ROOM) * 1.6;
      const away = distance > 0.01 ? Math.atan2(pos.x - other.pos.x, pos.z - other.pos.z) : Math.random() * 6;
      vel.x += Math.sin(away) * push;
      vel.z += Math.cos(away) * push;
    });
    const { player, collision } = field.game;
    if (this.distTo(player) < 0.8) this.knock(player, 1.5);
    collision.resolve(pos, 0.3, pos.y + 0.05);
  }

  /* ---------------------------------------------------------------- moving */

  turnTo(yaw, dt) {
    this.yaw += wrap(yaw - this.yaw) * Math.min(1, dt * TURN);
  }

  go(x, z, speed, dt) {
    const { pos, kind } = this;
    this.turnTo(Math.atan2(x - pos.x, z - pos.z), dt * (kind.mounted ? 0.45 : 1));
    pos.x += Math.sin(this.yaw) * speed * dt;
    pos.z += Math.cos(this.yaw) * speed * dt;
    if (kind.mounted) this.motion.play(speed > 3 ? 'charge' : 'walk');
    else this.motion.play(speed > 4.6 ? 'charge' : speed > 2.4 ? 'run' : 'walk');
  }

  keepPlace(dt) {
    const { pos, post, kind, field } = this;
    const away = Math.hypot(post.x - pos.x, post.z - pos.z);
    if (this.chargeT > 0 && field.isFighting) return this.go(pos.x * 0.98 + this.lane * 0.02, pos.z + this.toEnemy * 10, kind.mounted ? GALLOP : CHARGE, dt);
    if (this.retreatT > 0) return this.go(pos.x, pos.z - this.toEnemy * 10, RUN * 1.1, dt);
    if (away > (this.settled ? 3.5 : 0.9)) {
      this.settled = false;
      if (away > LOST_AFTER && !field.isSeen(pos) && !field.isSeen(post)) return this.fallIn();
      const hurries = away > 20 ? CHARGE * this.scale : away > 7 ? RUN * this.scale : WALK;
      return this.go(post.x, post.z, kind.mounted && away > 12 ? GALLOP * 0.8 : hurries, dt);
    }
    this.settled = true;
    this.turnTo(this.toEnemy > 0 ? 0 : Math.PI, dt);
    this.motion.play(this.field.isWon && !this.kind.mounted ? 'cheer' : 'stand');
  }

  /* ---------------------------------------------------------------- fighting */

  fight(dt) {
    const { foe, kind } = this;
    if (foe.out) {
      this.foe = null;
      return;
    }
    const distance = this.distTo(foe);
    if (kind.mounted) return this.rideAt(foe, distance, dt);
    if (distance < (foe.riding ? BESIDE_HORSE : STRIKE_REACH + 0.2)) return this.closeWork(foe, dt);
    const wantsToShoot = foe.isSoldier ? this.chargeT <= 0 : this.task === 'aim';
    if (kind.shoots && wantsToShoot && distance > 4) return this.shootAt(foe, dt);
    this.go(foe.pos.x, foe.pos.z, distance > 3 ? CHARGE * this.scale : WALK * 1.6, dt);
  }

  /** Riders do not stop: they cut in passing, ride on, and turn. */
  rideAt(foe, distance, dt) {
    if (distance < 2.3 && this.loaded <= 0) {
      this.loaded = 0.8;
      if (Math.random() < 0.7) foe.fallFrom(this.pos, this);
    }
    this.go(foe.pos.x, foe.pos.z, GALLOP, dt);
  }

  shootAt(foe, dt) {
    this.turnTo(Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), dt);
    if (this.loaded > 0) {
      this.motion.play('reload');
      return;
    }
    this.act = { name: 'aim', t: 0.7 + Math.random() * 0.9 };
    this.motion.play('aim');
  }

  closeWork(foe, dt) {
    this.face(foe.pos);
    this.stepBackFrom(foe, dt);
    const isBelay = !foe.isSoldier;
    if (this.loaded > 0) {
      this.motion.play('stand');
      return;
    }
    if (isBelay) this.field.game.telegraph(this);
    this.act = { name: 'strike', t: isBelay ? WINDUP : 0.3, struck: false };
    this.motion.play(Math.random() < 0.6 ? 'cut' : 'chop', true);
    this.state = 'attack';
    this.move = { phase: 'swing' };
  }

  stepBackFrom(foe, dt) {
    const tooClose = NEXT_TO - this.distTo(foe);
    if (tooClose <= 0) return;
    this.pos.x -= Math.sin(this.yaw) * Math.min(tooClose, dt * 2);
    this.pos.z -= Math.cos(this.yaw) * Math.min(tooClose, dt * 2);
  }

  /** Goes on with a shot or a blow that has begun. */
  carryOn(dt) {
    const { act, foe } = this;
    act.t -= dt;
    if (!foe || (foe.out && act.name !== 'recover')) return this.endAct();
    if (act.name === 'aim') {
      this.turnTo(Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z), dt);
      if (!foe.isSoldier && act.t < WARNING && !act.warned) {
        act.warned = true;
        this.field.game.telegraph(this);
      }
      if (act.t <= 0) this.shoot(foe);
    } else if (act.name === 'strike') {
      if (act.t <= 0) this.landBlow(foe);
    } else if (act.t <= 0) this.endAct();
  }

  endAct() {
    this.act = this.move = null;
    if (this.state === 'attack') this.state = 'free';
  }

  shoot(foe) {
    const { field } = this;
    this.motion.play('fire', true);
    this.act = { name: 'recover', t: 0.4 };
    this.loaded = 3 + Math.random() * 3.5;
    field.gunshot(this);
    if (!foe.isSoldier) return this.shootBelay(foe);
    const chance = 0.42 - this.distTo(foe) * 0.009;
    if (Math.random() < chance) foe.fallFrom(this.pos, this);
    else if (Math.random() < 0.3) field.game.fx.dust(foe.pos.x, foe.pos.y, foe.pos.z, 3, 0.6);
  }

  /** Walls stop the bullet, and whoever rolls, slides or gallops is hard to hit. */
  shootBelay(player) {
    const { game } = this.field;
    this.loaded = 2 + Math.random() * 2;
    const isQuick = player.state === 'dodge' || player.state === 'slide' || player.riding?.v > 5;
    const chance = (0.75 - this.distTo(player) * 0.014) * (isQuick ? 0.4 : 1);
    const target = player.pos.clone();
    target.y += player.crouch ? 0.6 : 1.1;
    if (Math.random() < chance && !covered(game, this.pointInFront(1, 0.86), target)) game.resolveHit(this, player, SHOT_AT_BELAY);
    else if (Math.random() < 0.6) game.audio.ricochet();
  }

  landBlow(foe) {
    const { field } = this;
    const { game } = field;
    this.act = { name: 'recover', t: 0.45 };
    this.loaded = 0.5 + Math.random() * 1.1;
    if (this.distTo(foe) > (foe.riding ? BESIDE_HORSE : STRIKE_REACH) + 0.6) return;
    if (!foe.isSoldier) {
      game.resolveHit(this, foe, BLOW_AT_BELAY);
      return;
    }
    if (Math.random() < 0.38) {
      foe.parry(this);
      return;
    }
    foe.wound(9 + Math.random() * 12, this);
  }

  /* ---------------------------------------------------------------- being hit */

  parry(by) {
    this.field.game.fightSounds.blocked(by, this);
    if (this.act || this.kind.mounted) return;
    this.face(by.pos);
    this.motion.play('guard', true);
    this.stunT = 0.3;
  }

  /** Hurt by another soldier; Belay's own blows come through `Battlefield` and `resolveHit`. */
  wound(damage, by) {
    this.hp -= damage;
    this.field.game.fightSounds.struck(this, {});
    if (this.hp <= 0) this.fallFrom(by.pos, by);
    else this.stagger(0.45);
  }

  stagger(seconds) {
    this.endAct();
    this.state = 'stun';
    this.stunT = seconds;
    if (!this.kind.mounted) this.motion.play('hurt', true);
  }

  reel(dt) {
    this.stunT -= dt;
  }

  /** Down for good. `from` is where the blow or the bullet came from. */
  fallFrom(from, by, isBlast = false) {
    if (this.out || this.runsAway !== undefined) return;
    const { field } = this;
    this.endAct();
    if (this.kind.mounted) {
      field.unhorse(this);
      this.dismounted = true;
      this.crowd = field.crowds.swordsman;
    }
    Object.assign(this, { out: true, hp: 0, state: 'down', foe: null, liesFor: between(LIES_FOR) });
    const away = Math.atan2(this.pos.x - from.x, this.pos.z - from.z);
    const power = isBlast ? 7 : this.dismounted ? 4 : 2.2;
    this.yaw = away + Math.PI;
    this.vel.set(Math.sin(away) * power, 0, Math.cos(away) * power);
    this.motion.play(isBlast || this.dismounted || Math.random() < 0.5 ? 'thrown' : 'fall', true);
    field.game.fightSounds.fallen(this);
    field.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, 4, 0.8);
    field.lost(this, by);
  }

  lie(dt) {
    if ((this.liesFor -= dt) > 0) return;
    this.liesFor = 2; // looks again later, if the player is watching
    this.replace();
    if (!this.out && this.dismounted) {
      this.dismounted = false;
      this.crowd = this.field.crowds.rider;
      this.motion.play('charge', true);
    }
  }

  /** A horse without a rider gallops to the rear and is gone. */
  runAway(dt) {
    this.go(this.lane, this.pos.z + 20, GALLOP, dt);
    if ((this.runsAway -= dt) < 0 && !this.field.isSeen(this.pos)) this.field.dismiss(this);
  }

  /** A place in front of him, `up` as a share of his height. */
  pointInFront(ahead, up) {
    const { pos, yaw, ch } = this;
    return new THREE.Vector3(pos.x + Math.sin(yaw) * ahead, pos.y + ch.height * up, pos.z + Math.cos(yaw) * ahead);
  }
}
