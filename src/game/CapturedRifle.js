import * as THREE from 'three';
import { RifleHold } from '../characters/RifleHold.js';
import { musket, rifle as slungRifle } from '../characters/gear.js';
import { text } from '../text/index.js';
import { covered, createAimLine, flyBullet, stretchAimLine } from './Riflemen.js';

const FIRST_ROUNDS = 3; // bullets left in the first rifle
const ROUNDS_PER_GUN = 2; // bullets in every fallen rifle after that
const MAX_ROUNDS = 6;
const PICKUP_DISTANCE = 1.6;

const STEADY_SECONDS = 0.5; // aim this long before the shot is true
const RECOIL_SECONDS = 0.35;
const RELOAD_SECONDS = 2.4; // one shot, then a slow reload: the same rule the soldiers follow
const AIM_WALK_SPEED = 1.1;

const RANGE = 32;
const AIM_CONE = THREE.MathUtils.degToRad(50);
const METRES_PER_RADIAN = 14; // how much turning away counts against a near target

const SHOT = { name: 'capturedShot', shot: 1, dmg: 72, breaks: 1, knock: 1, big: 1 };
const LINE_COLOR = new THREE.Color(2.2, 1.7, 0.5);
const PRACTICE_POST_HEIGHT = 1.1;

const angleBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * A rifle taken from a fallen soldier. Belay carries it on the back, holds a key to aim and lets go to fire.
 * It is strong but slow and short of bullets, so sword, spear and horse stay important.
 */
export class CapturedRifle {
  constructor(player) {
    this.player = player;
    this.game = player.game;
    this.owned = false;
    this.rounds = 0;
    this.reserve = 0; // bullets the story will not let Belay spend
    this.swordsOnly = false; // a duel
    this.raised = false;
    this.reloadTime = 0;
    this.recoilTime = 0;
    this.steadyTime = 0;
    this.aimPoint = new THREE.Vector3();
    this.scenePoint = null; // where a cutscene makes Belay aim
    this.spareGuns = []; // laid out for the player, not dropped by a soldier
  }

  get status() {
    return this.reloadTime > 0 && this.rounds > 0 ? text.rifle.loading : text.rifle.status(this.rounds);
  }

  /** The player is aiming: not a cutscene, and not the recoil after a shot. */
  get isAiming() {
    return this.raised && !this.scenePoint && this.recoilTime <= 0;
  }

  /** From 0, just raised, to 1, when the shot will be true. */
  get steadiness() {
    return Math.min(1, this.steadyTime / STEADY_SECONDS);
  }

  /* ---------------------------------------------------------------- taking it */

  /** Rifles lying on the ground that nobody has emptied yet. */
  fallenGuns() {
    const dropped = this.game.npcs.filter((npc) => npc.isEnemy && !npc.hidden && npc.rifle?.dropped).map((npc) => npc.rifle);
    return [...dropped, ...this.spareGuns].filter((gun) => !gun.gone);
  }

  /** Lays a rifle on the ground, to be taken like one that a soldier dropped. */
  layOut(x, z) {
    const { scene, terrain } = this.game;
    const mesh = musket(true);
    mesh.position.set(x, terrain.height(x, z) + 0.05, z);
    mesh.rotation.z = Math.PI / 2;
    scene.add(mesh);
    const gun = { gun: mesh, p: mesh.position, gone: false };
    this.spareGuns.push(gun);
    return gun;
  }

  gunInReach() {
    const { pos } = this.player;
    return this.fallenGuns().find((gun) => Math.hypot(gun.p.x - pos.x, gun.p.z - pos.z) < PICKUP_DISTANCE);
  }

  /** The gun to offer in the "take" prompt: only the first one has to be picked up by hand. */
  takeable() {
    const { player, game } = this;
    if (this.owned || player.riding || !player.control || game.talking || player.state !== 'free') return null;
    return this.gunInReach() || null;
  }

  take(gun) {
    this.empty(gun);
    this.equip(FIRST_ROUNDS);
    this.game.audio.clack(0.8);
    this.game.ui.hint(text.rifle.taken(FIRST_ROUNDS), 6);
    this.game.unlocked('rifleTaken');
  }

  /** Puts the rifle on Belay's back. */
  equip(rounds) {
    const { player, game } = this;
    this.owned = true;
    this.rounds = rounds;

    const gun = musket(true);
    this.hold = new RifleHold(game.scene, player.ch, gun);
    gun.visible = false;

    this.slung = player.ch.attach('spine_03', slungRifle());
    this.slung.position.fromArray(player.ch.meta.chest);

    this.line = createAimLine(LINE_COLOR);
    game.scene.add(this.line);
  }

  collectRounds() {
    if (this.rounds >= MAX_ROUNDS || this.player.riding) return;
    const gun = this.gunInReach();
    if (!gun) return;
    this.empty(gun);
    const found = Math.min(ROUNDS_PER_GUN, MAX_ROUNDS - this.rounds);
    this.rounds += found;
    this.game.audio.clack(0.5);
    this.game.ui.hint(text.rifle.ammoTaken(found), 1.8);
  }

  empty(gun) {
    gun.gone = true;
    gun.gun.visible = false;
  }

  /* ---------------------------------------------------------------- using it */

  /** Reads the aim button. Returns true while the rifle, not the sword, answers the controls. */
  command(input) {
    if (!this.owned) return false;
    if (this.player.state === 'aim') return this.commandWhileAiming(input);
    if (this.player.state !== 'free' || !this.player.onGround) return false;
    if (input.hit('aim') && !this.explainRefusal()) return false;
    if (!input.is('aim') || !this.canFire()) return false;
    this.raise();
    this.player.state = 'aim';
    return true;
  }

  commandWhileAiming(input) {
    if (this.recoilTime > 0) return true;
    if (input.hit('dodge')) {
      this.lower();
      return false; // the roll itself is handled by the player
    }
    if (input.letGo('aim')) {
      if (this.steadyTime >= STEADY_SECONDS) this.fire();
      else {
        this.game.ui.hint(text.rifle.tooSoon, 2.5);
        this.lower();
      }
    } else if (!input.is('aim')) this.lower(); // dropped by a pause or a cutscene: never fire by accident
    return true;
  }

  canFire() {
    return !this.swordsOnly && this.reloadTime <= 0 && this.rounds > this.reserve;
  }

  /** Tells the player why the rifle stays down. Returns true if nothing is in the way. */
  explainRefusal() {
    const { ui } = this.game;
    if (this.swordsOnly) ui.hint(text.rifle.swordsOnly, 2.5);
    else if (this.rounds === 0) ui.hint(text.rifle.empty, 3);
    else if (this.rounds <= this.reserve) ui.hint(text.rifle.lastRound, 2.5);
    else return true;
    return false;
  }

  raise() {
    this.raised = true;
    this.steadyTime = 0;
    this.target = null;
    this.hold.take();
    this.player.crouch = false;
    this.player.weapon.visible = false;
    this.slung.visible = false;
    this.aimPoint.copy(this.pointAhead());
  }

  lower() {
    this.raised = false;
    this.recoilTime = 0;
    this.scenePoint = null;
    this.hold.gun.visible = false;
    this.line.visible = false;
    this.slung.visible = true;
    this.player.weapon.visible = true;
    if (this.player.state === 'aim') this.player.free();
  }

  /** Cutscenes: hold the rifle on a point until lower() is called. */
  aimInScene(point) {
    this.raise();
    this.scenePoint = point;
    this.aimPoint.copy(point);
  }

  fire() {
    const { player, game } = this;
    const muzzle = this.hold.muzzle();
    const direction = this.aimPoint.clone().sub(muzzle).normalize();
    this.rounds--;
    this.recoilTime = RECOIL_SECONDS;
    this.reloadTime = RELOAD_SECONDS;
    this.hold.kick = 1;
    this.line.visible = false;
    game.war.muzzle(muzzle, direction);
    game.rig.shake(0.5);
    flyBullet(game, player, muzzle, direction, this.targets(), SHOT);
    game.unlocked('rifleShot');
  }

  /* ---------------------------------------------------------------- each frame */

  /** Movement while aiming: a slow walk, always facing the target. */
  duringAim(dt, moveX, moveZ) {
    const { player } = this;
    const follow = Math.min(1, dt * 8);
    player.vel.x += (moveX * AIM_WALK_SPEED - player.vel.x) * follow;
    player.vel.z += (moveZ * AIM_WALK_SPEED - player.vel.z) * follow;
    player.ch.play(player.speed > 0.4 ? 'walk' : 'idle', 0.2);
    if (this.recoilTime > 0) return;

    this.steadyTime += dt;
    this.target = this.findTarget();
    const goal = this.target ? this.bodyOf(this.target) : this.pointAhead();
    this.aimPoint.lerp(goal, 1 - Math.exp(-dt * 12));
    player.face(this.aimPoint, dt * 12);
  }

  /** Runs after the animation, because the arms are bent to reach the rifle. */
  update(dt) {
    if (!this.owned) return;
    const { player } = this;
    if (this.reloadTime > 0 && (this.reloadTime -= dt) <= 0 && this.rounds > 0) this.game.audio.clack(0.4);
    if (!this.raised) {
      if (player.control) this.collectRounds();
      return;
    }

    const interrupted = !this.scenePoint && (player.state !== 'aim' || !player.control);
    const recoilOver = this.recoilTime > 0 && (this.recoilTime -= dt) <= 0;
    if (interrupted || recoilOver) return this.lower();

    this.hold.update(dt, player.yaw, 'aim', this.aimPoint);
    this.drawLine();
  }

  drawLine() {
    this.line.visible = this.isAiming;
    if (!this.isAiming) return;
    const muzzle = this.hold.muzzle();
    const steady = this.steadiness === 1;
    stretchAimLine(this.line, muzzle, this.aimPoint, { bold: steady, opacity: steady ? 0.8 : 0.2 });
  }

  /* ---------------------------------------------------------------- targets */

  targets() {
    const { inFight, foes, posts, battlefield } = this.game;
    return inFight ? [...foes, ...(battlefield?.enemiesNear(this.player.pos, RANGE) ?? [])] : posts;
  }

  /** The enemy closest to where the camera looks, if no hill or wall is in the way. */
  findTarget() {
    const { pos } = this.player;
    const viewYaw = this.game.rig.yaw + Math.PI;
    const eye = new THREE.Vector3(pos.x, pos.y + this.player.ch.height * 0.85, pos.z);
    let best = null;
    let bestScore = Infinity;
    for (const target of this.targets()) {
      const distance = this.player.distTo(target);
      if (target.out || target.hidden || distance > RANGE) continue;
      const turn = angleBetween(Math.atan2(target.pos.x - pos.x, target.pos.z - pos.z), viewYaw);
      const score = distance + turn * METRES_PER_RADIAN;
      if (turn < AIM_CONE && score < bestScore && !covered(this.game, eye, this.bodyOf(target))) {
        best = target;
        bestScore = score;
      }
    }
    return best;
  }

  bodyOf(target) {
    const height = target.isPost ? PRACTICE_POST_HEIGHT : target.ch.height * 0.66;
    return new THREE.Vector3(target.pos.x, target.pos.y + height, target.pos.z);
  }

  pointAhead() {
    const { rig } = this.game;
    const { pos, ch } = this.player;
    const reach = 20;
    return new THREE.Vector3(pos.x - Math.sin(rig.yaw) * reach, pos.y + ch.height * 0.8, pos.z - Math.cos(rig.yaw) * reach);
  }
}
