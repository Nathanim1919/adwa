import * as THREE from 'three';
import { RifleHold } from '../characters/RifleHold.js';
import { musket } from '../characters/gear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SHOT = { name: 'shot', shot: 1, dmg: 24, breaks: 1, big: 1 },
  THRUST = { name: 'bayonet', dmg: 15, knock: 1, big: 1 };
const AIM = 1.25,
  LOCK = 0.24;
const BULLET_RANGE = 45;
const ENEMY_LINE_COLOR = new THREE.Color(2.2, 0.5, 0.2);

/** Gives any villager or soldier a working rifle: walk, aim, fire, reload, and a bayonet up close. */
function makeRifleman(n, { bayonet = true, range = 13 } = {}) {
  const g = n.game,
    r = (n.rifle = new RifleHold(g.scene, n.ch, musket(bayonet)));
  n.range = range;
  n.gunMode = 'port';
  n.loaded = 0;
  n.weapon ||= null;
  const line = (n.aimLine = createAimLine(ENEMY_LINE_COLOR));
  g.scene.add(line);
  n.fight = rifleFight;
  const up = n.update.bind(n),
    free = n.free.bind(n);
  n.free = () => {
    free();
    r.thrust = 0;
    n.jabT = 0;
  };
  n.update = (dt) => {
    up(dt);
    if (n.out && !r.dropped) {
      r.drop();
      n.hush();
    }
    if (!n.out && r.dropped && !n.disarmed) r.take();
    if (n.state === 'stun' || !n.foe) {
      line.visible = false;
      if (n.aiming) n.hush();
    }
    if (r.work > 0) r.work -= dt;
    if (n.ch.root.visible || r.gun.visible)
      r.update(dt, n.yaw, n.foe ? n.gunMode : n.idleGun || 'port', n.aimAt, (x, z) => g.terrain.height(x, z));
  };
  n.hush = () => {
    n.aiming = false;
    line.visible = false;
    if (g.shotToken === n) g.shotToken = null;
  };
  return n;
}
/** Kicked out of the hands during a parry: the gun is lost and the soldier has only fists. */
export function disarm(n) {
  if (n.disarmed) return;
  n.disarmed = true;
  if (n.rifle) {
    n.rifle.drop();
    n.hush();
  } else if (n.weapon) {
    const w = n.weapon,
      p = w.getWorldPosition(V());
    w.removeFromParent();
    w.position.set(p.x, n.game.terrain.height(p.x, p.z) + 0.05, p.z);
    w.rotation.set(Math.PI / 2, 0, Math.random() * 6);
    n.game.scene.add(w);
    n.weapon = null;
    if (n.trail) n.trail.on = 0;
  }
  n.fists = true;
}

/** True if stone, walls or a rise in the ground stop a bullet between two points. */
export function covered(g, a, b) {
  const d = b.clone().sub(a),
    l = d.length(),
    q = V();
  for (let s = 0.8; s < l - 0.45; s += 0.4) {
    q.copy(a).addScaledVector(d, s / l);
    if (g.terrain.height(q.x, q.z) > q.y - 0.02 || g.collision.blocked(q.x, q.z, 0.02, q.y)) return true;
  }
  return false;
}
const chest = (b, out = V()) =>
  out.set(
    b.pos.x,
    b.pos.y + (b.riding ? 1.75 : b.ch.height * (b.crouch || b.state === 'slide' || b.state === 'dodge' ? 0.34 : 0.66)),
    b.pos.z,
  );

function rifleFight(dt) {
  if (this.fists) return Object.getPrototypeOf(this).fight.call(this, dt);
  const g = this.game,
    f = this.foe,
    a = this.ai,
    d = this.distTo(f),
    r = this.rifle,
    atPlayer = f === g.player;
  this.focusFoe = f;
  this.loaded -= dt;
  if (this.state === 'attack') {
    // bayonet thrust, driven by the arms rather than a clip
    this.jabT += dt * 1.9;
    const u = this.jabT;
    r.thrust = Math.max(0, Math.sin(Math.min(1, u) * Math.PI));
    if (u < 0.45) this.face(f.pos, dt * 6);
    if (u < 0.5) {
      this.vel.x = Math.sin(this.yaw) * 2.6;
      this.vel.z = Math.cos(this.yaw) * 2.6;
    }
    if (u > 0.34 && u < 0.62 && !this.struck.has(f) && d < 2.15) {
      this.struck.add(f);
      g.resolveHit(this, f, THRUST);
    }
    if (u >= 1 && this.state === 'attack') {
      this.free();
      a.mode = 'rest';
      a.t = 1.1 + Math.random() * 0.8;
      this.release();
    }
    return;
  }
  if (this.state !== 'free') return;
  a.t -= dt;
  let fx = 0,
    sx = 0;
  const see = (this.aimAt ||= chest(f));
  if (a.mode === 'circle') {
    // choose: close work, a shot, or a better position
    this.gunMode = 'ready';
    this.face(f.pos, dt * 7);
    const token = this.ally || !atPlayer ? null : g.attackToken;
    if (d < 3.4 && a.t <= 0 && (!token || token === this || token.out)) {
      a.mode = 'close';
      a.t = 1.4;
      if (!this.ally && atPlayer) g.attackToken = this;
    } else if (d > 4.2 && this.loaded <= 0 && a.t <= 0 && (!atPlayer || !g.shotToken || g.shotToken.out)) {
      a.mode = 'aim';
      a.t = AIM + Math.random() * 0.3;
      this.aiming = true;
      if (atPlayer) g.shotToken = this;
      see.copy(chest(f));
      see.x += (Math.random() - 0.5) * 2;
    } else {
      fx = d > this.range ? 1 : d < this.range * 0.55 && d > 3.4 ? -0.75 : d < 2.2 ? -0.8 : 0;
      sx = a.dir * 0.5;
      if (a.t <= -1.2) {
        a.t = 0.3 + Math.random() * 0.7;
        a.dir *= -1;
      }
    }
  } else if (a.mode === 'aim') {
    this.gunMode = 'aim';
    const c = chest(f);
    if (a.t > LOCK) see.lerp(c, 1 - Math.exp(-dt * (2.2 + this.skill * 2.4)));
    this.face(see, dt * 9);
    const m = r.muzzle(),
      l = see.clone().sub(m).normalize(),
      near = 1 - Math.max(0, a.t) / AIM,
      L = this.aimLine;
    if (atPlayer) {
      const hot = a.t < LOCK;
      L.visible = true;
      stretchAimLine(L, m, see, { bold: hot, opacity: hot ? 0.85 : 0.1 + 0.32 * near, beyond: 2 });
      if (hot) this.warnT = 0.1;
    }
    if (d < 2.4) {
      this.hush();
      a.mode = 'circle';
      a.t = 0;
    } else if (a.t <= 0) {
      this.fire(f, m, l);
      this.hush();
      a.mode = 'reload';
      a.t = 2.3 - this.skill * 0.5;
    }
  } else if (a.mode === 'reload') {
    this.gunMode = 'ready';
    if (r.work <= 0) r.work = a.t;
    this.face(f.pos, dt * 5);
    fx = d < 6 && d > 3 ? -0.8 : 0;
    if (d < 2.8 || a.t <= 0) {
      a.mode = 'circle';
      a.t = d < 2.8 ? 0 : 0.3 + Math.random() * 1.4;
      r.work = 0;
      this.loaded = a.t;
    }
  } else if (a.mode === 'close') {
    this.gunMode = 'ready';
    this.face(f.pos, dt * 8);
    fx = 1.4;
    if (d < 1.95) {
      a.mode = 'wind';
      a.t = 0.42;
      if (atPlayer) g.telegraph(this);
      r.thrust = 0;
    } else if (a.t <= 0) {
      a.mode = 'circle';
      a.t = 0.8;
      this.release();
    }
  } else if (a.mode === 'wind') {
    this.face(f.pos, dt * 6);
    r.p.addScaledVector(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), -dt * 1.2);
    if (a.t <= 0) {
      this.state = 'attack';
      this.jabT = 0;
      this.struck.clear();
      this.move = { name: 'bayonet', phase: 'swing', hit: [0, 1] };
      g.audio.whoosh(0.8);
    }
  } else {
    this.face(f.pos, dt * 7);
    fx = d < 2.8 ? -0.9 : 0;
    sx = a.dir * 0.4;
    if (a.t <= 0) {
      a.mode = 'circle';
      a.t = 0.2 + Math.random() * 0.8;
    }
  }
  const s = 1.75,
    fw = [Math.sin(this.yaw), Math.cos(this.yaw)],
    vx = (fw[0] * fx + fw[1] * sx) * s,
    vz = (fw[1] * fx - fw[0] * sx) * s;
  this.vel.x += (vx - this.vel.x) * Math.min(1, dt * 8);
  this.vel.z += (vz - this.vel.z) * Math.min(1, dt * 8);
  this.ch.play(this.speed > 0.5 ? 'walk' : a.mode === 'aim' ? 'idle' : 'swordIdle', 0.22, fx < 0 ? -1.3 : 1.5);
}
/**
 * One bullet. Everything solid stops it, so walls, boulders and folds in the ground are real cover.
 * Returns whoever was hit, or null.
 */
export function flyBullet(game, shooter, muzzle, direction, targets, shot) {
  let hit = null;
  let nearest = BULLET_RANGE;
  for (const target of targets) {
    if (target.out) continue;
    const body = target.isPost ? V(target.pos.x, target.pos.y + 1.1, target.pos.z) : chest(target);
    const along = body.clone().sub(muzzle).dot(direction);
    if (along < 1 || along > nearest) continue;

    const passing = muzzle.clone().addScaledVector(direction, along);
    const aside = Math.hypot(passing.x - body.x, passing.z - body.z);
    const above = Math.abs(passing.y - body.y);
    const [width, height] = target.riding ? [0.5, 0.9] : [0.3, 0.42];
    if (aside < width && above < height && !covered(game, muzzle, passing)) {
      hit = target;
      nearest = along;
    }
  }
  if (hit) game.resolveHit(shooter, hit, shot);
  else strikeGround(game, muzzle, direction);
  return hit;
}

/** A miss: dust where the bullet lands, and a ricochet if that is close to the player. */
function strikeGround(game, muzzle, direction) {
  const point = V();
  for (let travelled = 2; travelled < BULLET_RANGE; travelled += 0.5) {
    point.copy(muzzle).addScaledVector(direction, travelled);
    const isBlocked = game.terrain.height(point.x, point.z) > point.y || game.collision.blocked(point.x, point.z, 0.02, point.y);
    if (!isBlocked) continue;
    game.fx.dust(point.x, point.y - 0.1, point.z, 5, 0.6);
    if (point.distanceTo(game.player.pos) < 5) {
      game.audio.ricochet();
      game.fx.sparks(point, 5);
    }
    return;
  }
}

/** A soldier's shot at `foe`. */
function fireRifle(foe, muzzle, direction) {
  const g = this.game;
  this.rifle.kick = 1;
  this.ch.root.updateMatrixWorld();
  g.war.muzzle(muzzle, direction, muzzle.distanceTo(g.camera.position));
  if (!foe) return;
  const targets = this.ally ? g.foes : [g.player, ...g.allies];
  const hit = flyBullet(g, this, muzzle, direction, targets, SHOT);
  if (!hit && foe === g.player && !foe.out && foe.pos.distanceTo(muzzle) > 4) g.unlocked('dodgedShot');
}

/** The thin glowing line that shows where a rifle points. */
export function createAimLine(color) {
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5, 1, true), material);
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

export function stretchAimLine(line, from, to, { bold = false, opacity = 1, beyond = 0 } = {}) {
  const direction = to.clone().sub(from);
  const length = Math.min(40, direction.length() + beyond);
  const thickness = bold ? 2.4 : 1;
  direction.normalize();
  line.position.copy(from).addScaledVector(direction, length / 2);
  line.quaternion.setFromUnitVectors(V(0, 1, 0), direction);
  line.scale.set(thickness, length, thickness);
  line.material.opacity = opacity;
}
export function armRifle(n, o) {
  makeRifleman(n, o);
  n.fire = fireRifle;
  return n;
}
