import * as THREE from 'three';
import { RifleHold } from '../characters/RifleHold.js';
import { musket } from '../characters/gear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SHOT = { name: 'shot', shot: 1, dmg: 24, breaks: 1, big: 1 }, THRUST = { name: 'bayonet', dmg: 15, knock: 1, big: 1 };
export const AIM = 1.25, LOCK = .24;

/** Gives any villager or soldier a working rifle: walk, aim, fire, reload, and a bayonet up close. */
export function makeRifleman(n, { bayonet = true, range = 13 } = {}) {
  const g = n.game, r = n.rifle = new RifleHold(g.scene, n.ch, musket(bayonet)); n.range = range; n.gunMode = 'port'; n.loaded = 0; n.weapon ||= null;
  const line = n.aimLine = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .5, .2), transparent: true, opacity: 0, depthWrite: false, fog: false })); line.frustumCulled = false; line.visible = false; g.scene.add(line);
  n.fight = rifleFight; const up = n.update.bind(n), free = n.free.bind(n);
  n.free = () => { free(); r.thrust = 0; n.jabT = 0; };
  n.update = (dt) => { up(dt); if (n.out && !r.dropped) { r.drop(); n.hush(); } if (!n.out && r.dropped && !n.disarmed) r.take(); if (n.state === 'stun' || !n.foe) { line.visible = false; if (n.aiming) n.hush(); } if (r.work > 0) r.work -= dt; if (n.ch.root.visible || r.gun.visible) r.update(dt, n.yaw, n.foe ? n.gunMode : n.idleGun || 'port', n.aimAt, (x, z) => g.terrain.height(x, z)); };
  n.hush = () => { n.aiming = false; line.visible = false; if (g.shotToken === n) g.shotToken = null; }; return n;
}
/** Kicked out of the hands during a parry: the gun is lost and the soldier has only fists. */
export function disarm(n) { if (n.disarmed) return; n.disarmed = true; if (n.rifle) { n.rifle.drop(); n.hush(); } else if (n.weapon) { const w = n.weapon, p = w.getWorldPosition(V()); w.removeFromParent(); w.position.set(p.x, n.game.terrain.height(p.x, p.z) + .05, p.z); w.rotation.set(Math.PI / 2, 0, Math.random() * 6); n.game.scene.add(w); n.weapon = null; if (n.trail) n.trail.on = 0; } n.fists = true; }

/** True if stone, walls or a rise in the ground stop a bullet between two points. */
export function covered(g, a, b) { const d = b.clone().sub(a), l = d.length(), q = V(); for (let s = .8; s < l - .45; s += .4) { q.copy(a).addScaledVector(d, s / l); if (g.terrain.height(q.x, q.z) > q.y - .02 || g.collision.blocked(q.x, q.z, .02, q.y)) return true; } return false; }
const chest = (b, out = V()) => out.set(b.pos.x, b.pos.y + (b.riding ? 1.75 : b.ch.height * (b.crouch || b.state === 'slide' || b.state === 'dodge' ? .34 : .66)), b.pos.z);

function rifleFight(dt) {
  if (this.fists) return Object.getPrototypeOf(this).fight.call(this, dt);
  const g = this.game, f = this.foe, a = this.ai, d = this.distTo(f), r = this.rifle, atPlayer = f === g.player; this.focusFoe = f; this.loaded -= dt;
  if (this.state === 'attack') { // bayonet thrust, driven by the arms rather than a clip
    this.jabT += dt * 1.9; const u = this.jabT; r.thrust = Math.max(0, Math.sin(Math.min(1, u) * Math.PI)); if (u < .45) this.face(f.pos, dt * 6); if (u < .5) { this.vel.x = Math.sin(this.yaw) * 2.6; this.vel.z = Math.cos(this.yaw) * 2.6; }
    if (u > .34 && u < .62 && !this.struck.has(f) && d < 2.15) { this.struck.add(f); g.resolveHit(this, f, THRUST); } if (u >= 1 && this.state === 'attack') { this.free(); a.mode = 'rest'; a.t = 1.1 + Math.random() * .8; this.release(); } return;
  }
  if (this.state !== 'free') return; a.t -= dt; let fx = 0, sx = 0; const see = this.aimAt ||= chest(f);
  if (a.mode === 'circle') { // choose: close work, a shot, or a better position
    this.gunMode = 'ready'; this.face(f.pos, dt * 7); const token = this.ally || !atPlayer ? null : g.attackToken;
    if (d < 3.4 && a.t <= 0 && (!token || token === this || token.out)) { a.mode = 'close'; a.t = 1.4; if (!this.ally && atPlayer) g.attackToken = this; }
    else if (d > 4.2 && this.loaded <= 0 && a.t <= 0 && (!atPlayer || !g.shotToken || g.shotToken.out)) { a.mode = 'aim'; a.t = AIM + Math.random() * .3; this.aiming = true; if (atPlayer) g.shotToken = this; see.copy(chest(f)); see.x += (Math.random() - .5) * 2; }
    else { fx = d > this.range ? 1 : d < this.range * .55 && d > 3.4 ? -.75 : d < 2.2 ? -.8 : 0; sx = a.dir * .5; if (a.t <= -1.2) { a.t = .3 + Math.random() * .7; a.dir *= -1; } }
  } else if (a.mode === 'aim') {
    this.gunMode = 'aim'; const c = chest(f); if (a.t > LOCK) see.lerp(c, 1 - Math.exp(-dt * (2.2 + this.skill * 2.4))); this.face(see, dt * 9); const m = r.muzzle(), l = see.clone().sub(m).normalize(), near = 1 - Math.max(0, a.t) / AIM, L = this.aimLine;
    if (atPlayer) { const len = Math.min(40, m.distanceTo(see) + 2), hot = a.t < LOCK; L.visible = true; L.position.copy(m).addScaledVector(l, len / 2); L.scale.set(hot ? 2.4 : 1, len, hot ? 2.4 : 1); L.quaternion.setFromUnitVectors(V(0, 1, 0), l); L.material.opacity = hot ? .85 : .10 + .32 * near; if (hot) this.warnT = .1; }
    if (d < 2.4) { this.hush(); a.mode = 'circle'; a.t = 0; } else if (a.t <= 0) { this.fire(f, m, l); this.hush(); a.mode = 'reload'; a.t = 2.3 - this.skill * .5; }
  } else if (a.mode === 'reload') { this.gunMode = 'ready'; if (r.work <= 0) r.work = a.t; this.face(f.pos, dt * 5); fx = d < 6 && d > 3 ? -.8 : 0; if (d < 2.8 || a.t <= 0) { a.mode = 'circle'; a.t = d < 2.8 ? 0 : .3 + Math.random() * 1.4; r.work = 0; this.loaded = a.t; } }
  else if (a.mode === 'close') { this.gunMode = 'ready'; this.face(f.pos, dt * 8); fx = 1.4; if (d < 1.95) { a.mode = 'wind'; a.t = .42; if (atPlayer) g.telegraph(this); r.thrust = 0; } else if (a.t <= 0) { a.mode = 'circle'; a.t = .8; this.release(); } }
  else if (a.mode === 'wind') { this.face(f.pos, dt * 6); r.p.addScaledVector(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), -dt * 1.2); if (a.t <= 0) { this.state = 'attack'; this.jabT = 0; this.struck.clear(); this.move = { name: 'bayonet', phase: 'swing', hit: [0, 1] }; g.audio.whoosh(.8); } }
  else { this.face(f.pos, dt * 7); fx = d < 2.8 ? -.9 : 0; sx = a.dir * .4; if (a.t <= 0) { a.mode = 'circle'; a.t = .2 + Math.random() * .8; } }
  const s = 1.75, fw = [Math.sin(this.yaw), Math.cos(this.yaw)], vx = (fw[0] * fx + fw[1] * sx) * s, vz = (fw[1] * fx - fw[0] * sx) * s; this.vel.x += (vx - this.vel.x) * Math.min(1, dt * 8); this.vel.z += (vz - this.vel.z) * Math.min(1, dt * 8); this.ch.play(this.speed > .5 ? 'walk' : a.mode === 'aim' ? 'idle' : 'swordIdle', .22, fx < 0 ? -1.3 : 1.5);
}
/** One bullet. Everything solid stops it, so walls, boulders and folds in the ground are real cover. */
export function fireRifle(f, m, l) {
  const g = this.game, far = m.distanceTo(g.camera.position); this.rifle.kick = 1; this.ch.root.updateMatrixWorld(); g.war.muzzle(m, l, far); if (!f) return;
  const targets = this.ally ? g.foes : [g.player, ...g.allies.filter((x) => !x.out)]; let hit = null, best = 45; const q = V();
  for (const b of targets) { if (b.out) continue; chest(b, q); const t = q.clone().sub(m).dot(l); if (t < 1 || t > best) continue; const c = m.clone().addScaledVector(l, t), side = Math.hypot(c.x - q.x, c.z - q.z), up = Math.abs(c.y - q.y); if (side < (b.riding ? .5 : .30) && up < (b.riding ? .9 : .42) && !covered(g, m, c)) { hit = b; best = t; } }
  if (hit) g.resolveHit(this, hit, SHOT); else { for (let s = 2; s < 45; s += .5) { q.copy(m).addScaledVector(l, s); if (g.terrain.height(q.x, q.z) > q.y || g.collision.blocked(q.x, q.z, .02, q.y)) { g.fx.dust(q.x, q.y - .1, q.z, 5, .6); if (q.distanceTo(g.player.pos) < 5) { g.audio.ricochet(); g.fx.sparks(q, 5); } break; } } if (f === g.player && !f.out && f.pos.distanceTo(m) > 4) g.unlocked('dodgedShot'); }
}
export function armRifle(n, o) { makeRifleman(n, o); n.fire = fireRifle; return n; }
