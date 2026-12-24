import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

/** Turns one bone so that its child lies along world direction `d`. */
export function aimBone(ch, bone, child, d, m = 1) {
  const B = ch.bones[bone], C = ch.bones[child]; if (!B || !C || m <= 0) return;
  const o = B.getWorldPosition(V()), cur = C.getWorldPosition(V()).sub(o).normalize();
  const turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur, d.clone().normalize()), m);
  const parent = B.parent.getWorldQuaternion(new THREE.Quaternion()), own = B.getWorldQuaternion(new THREE.Quaternion());
  B.quaternion.copy(parent.invert().multiply(turn).multiply(own)); B.updateMatrixWorld(true);
}
/** Two-bone arm: puts the hand on `goal`, bending the elbow toward `pole`. */
export function reach(ch, s, goal, pole) {
  const u = ch.bones['upperarm_' + s].getWorldPosition(V()), e = ch.bones['lowerarm_' + s].getWorldPosition(V()), h = ch.bones['hand_' + s].getWorldPosition(V());
  const a = u.distanceTo(e), b = e.distanceTo(h), to = goal.clone().sub(u), l = Math.min(to.length(), (a + b) * .995); to.normalize();
  const c = Math.max(-1, Math.min(1, (a * a + l * l - b * b) / (2 * a * l))), side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
  const elbow = u.clone().addScaledVector(to, a * c).addScaledVector(side, a * Math.sqrt(1 - c * c)), end = u.clone().addScaledVector(to, l);
  aimBone(ch, 'upperarm_' + s, 'lowerarm_' + s, elbow.clone().sub(u)); aimBone(ch, 'lowerarm_' + s, 'hand_' + s, end.sub(ch.bones['lowerarm_' + s].getWorldPosition(V())));
}

/** A long rifle held in both hands. The gun is posed first; the arms then follow it. */
export class RifleHold {
  constructor(scene, ch, gun) { this.ch = ch; this.gun = gun; this.p = V(); this.d = V(0, 1, 0); this.first = true; this.thrust = 0; this.kick = 0; this.work = 0; scene.add(gun); gun.matrixAutoUpdate = true; }
  /** World position of the muzzle. */
  muzzle(out = V()) { return out.copy(this.p).addScaledVector(this.d, this.gun.userData.muzzle); }
  drop() { this.dropped = true; this.fall = 0; }
  take() { this.dropped = false; this.first = true; }
  /** mode: 'port' (at ease), 'ready' (bayonet forward) or 'aim' (at `at`). */
  update(dt, yaw, mode, at, ground) {
    const g = this.gun, ch = this.ch; g.visible = ch.root.visible && !this.gone; if (!g.visible) return;
    if (this.dropped) { this.fall = Math.min(1, this.fall + dt * 2.4); const y = ground(this.p.x, this.p.z) + .05; this.p.y = Math.max(y, this.p.y - dt * (1 + this.fall * 5)); this.d.y += (.02 - this.d.y) * Math.min(1, dt * 6); this.d.normalize(); this.place(); return; }
    ch.root.updateMatrixWorld(true); const F = V(Math.sin(yaw), 0, Math.cos(yaw)), L = V(Math.cos(yaw), 0, -Math.sin(yaw)), k = ch.height / 1.75, chest = ch.bones.spine_03.getWorldPosition(V()), sh = ch.bones.upperarm_r.getWorldPosition(V()); let p, d;
    if (mode === 'aim' && at) { p = sh.clone().addScaledVector(F, .27 * k).addScaledVector(L, .075 * k); p.y += .07 * k; d = at.clone().sub(p).normalize(); }
    else if (mode === 'ready') { p = chest.clone().addScaledVector(F, .17 * k).addScaledVector(L, -.17 * k); p.y -= .24 * k; d = F.clone().multiplyScalar(.92).addScaledVector(L, .16).addScaledVector(UP, .30).normalize(); }
    else { p = chest.clone().addScaledVector(F, .19 * k).addScaledVector(L, -.13 * k); p.y -= .22 * k; d = L.clone().multiplyScalar(.52).addScaledVector(UP, .80).addScaledVector(F, .22).normalize(); }
    if (this.thrust > 0) { p.addScaledVector(F, this.thrust * .46 * k); p.y += .05 * this.thrust; d.lerp(F, this.thrust * .9).normalize(); }
    if (this.kick > 0) { this.kick = Math.max(0, this.kick - dt * 5); p.addScaledVector(d, -.10 * this.kick); d.y += .16 * this.kick; d.normalize(); }
    const q = this.first ? 1 : 1 - Math.exp(-dt * (this.thrust > 0 ? 34 : 12)); this.first = false; if (this.p.distanceTo(p) > 2) this.p.copy(p); this.p.lerp(p, q); this.d.lerp(d, q).normalize(); this.place();
    const back = V(0, -1, 0).addScaledVector(L, -.55).addScaledVector(F, -.25), bolt = this.work > 0 ? Math.abs(Math.sin(this.work * 7)) * .13 : 0;
    reach(ch, 'r', this.p.clone().addScaledVector(this.d, -.035 + bolt).addScaledVector(L, -.02), back); reach(ch, 'l', this.p.clone().addScaledVector(this.d, .36 * k).addScaledVector(UP, -.035), V(0, -1, 0).addScaledVector(L, .5));
    aimBone(ch, 'hand_r', 'middle_01_r', this.d.clone().multiplyScalar(.6).addScaledVector(L, .55).addScaledVector(UP, -.15)); aimBone(ch, 'hand_l', 'middle_01_l', this.d.clone().multiplyScalar(.45).addScaledVector(L, -.65).addScaledVector(UP, .35));
    if (mode === 'aim') aimBone(ch, 'neck_01', 'Head', UP.clone().addScaledVector(L, -.22).addScaledVector(F, .30), .8);
  }
  place() { const y = this.d, x = y.clone().cross(UP); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const z = x.clone().cross(y); this.gun.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); this.gun.position.copy(this.p); }
}
