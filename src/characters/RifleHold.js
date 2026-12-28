import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);

/** Turns one bone so that its child lies along world direction `d`. */
export function aimBone(ch, bone, child, d, m = 1) {
  const B = ch.bones[bone],
    C = ch.bones[child];
  if (!B || !C || m <= 0) return;
  const o = B.getWorldPosition(V()),
    cur = C.getWorldPosition(V()).sub(o).normalize();
  const turn = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur, d.clone().normalize()), m);
  const parent = B.parent.getWorldQuaternion(new THREE.Quaternion()),
    own = B.getWorldQuaternion(new THREE.Quaternion());
  B.quaternion.copy(parent.invert().multiply(turn).multiply(own));
  B.updateMatrixWorld(true);
}
/** Bends a limb of two bones so that its end lies on `goal`; the joint between them points toward `pole`. */
export function bendLimb(ch, [upper, lower, end], goal, pole) {
  const u = ch.bones[upper].getWorldPosition(V()),
    e = ch.bones[lower].getWorldPosition(V()),
    h = ch.bones[end].getWorldPosition(V());
  const a = u.distanceTo(e),
    b = e.distanceTo(h),
    to = goal.clone().sub(u),
    l = Math.min(to.length(), (a + b) * 0.995);
  to.normalize();
  const c = Math.max(-1, Math.min(1, (a * a + l * l - b * b) / (2 * a * l))),
    side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
  const joint = u
      .clone()
      .addScaledVector(to, a * c)
      .addScaledVector(side, a * Math.sqrt(1 - c * c)),
    tip = u.clone().addScaledVector(to, l);
  aimBone(ch, upper, lower, joint.clone().sub(u));
  aimBone(ch, lower, end, tip.sub(ch.bones[lower].getWorldPosition(V())));
}
/** Puts the hand on `goal`, bending the elbow toward `pole`. */
export const reach = (ch, s, goal, pole) => bendLimb(ch, ['upperarm_' + s, 'lowerarm_' + s, 'hand_' + s], goal, pole);
/** Puts the ankle on `goal`, bending the knee toward `pole`. */
export const stepTo = (ch, s, goal, pole) => bendLimb(ch, ['thigh_' + s, 'calf_' + s, 'foot_' + s], goal, pole);

/** A long rifle held in both hands. The gun is posed first; the arms then follow it. */
export class RifleHold {
  constructor(scene, ch, gun) {
    this.ch = ch;
    this.gun = gun;
    this.p = V();
    this.d = V(0, 1, 0);
    this.first = true;
    this.thrust = 0;
    this.kick = 0;
    this.work = 0;
    scene.add(gun);
    gun.matrixAutoUpdate = true;
  }
  /** World position of the muzzle. */
  muzzle(out = V()) {
    return out.copy(this.p).addScaledVector(this.d, this.gun.userData.muzzle);
  }
  drop() {
    this.dropped = true;
    this.fall = 0;
  }
  take() {
    this.dropped = false;
    this.first = true;
  }
  /** mode: 'port' (at ease), 'ready' (bayonet forward) or 'aim' (at `at`). */
  update(dt, yaw, mode, at, ground) {
    const g = this.gun,
      ch = this.ch;
    g.visible = ch.root.visible && !this.gone;
    if (!g.visible) return;
    if (this.dropped) {
      this.fall = Math.min(1, this.fall + dt * 2.4);
      const y = ground(this.p.x, this.p.z) + 0.05;
      this.p.y = Math.max(y, this.p.y - dt * (1 + this.fall * 5));
      this.d.y += (0.02 - this.d.y) * Math.min(1, dt * 6);
      this.d.normalize();
      this.place();
      return;
    }
    ch.root.updateMatrixWorld(true);
    const F = V(Math.sin(yaw), 0, Math.cos(yaw)),
      L = V(Math.cos(yaw), 0, -Math.sin(yaw)),
      k = ch.height / 1.75,
      chest = ch.bones.spine_03.getWorldPosition(V()),
      sh = ch.bones.upperarm_r.getWorldPosition(V());
    let p, d;
    if (mode === 'aim' && at) {
      p = sh
        .clone()
        .addScaledVector(F, 0.27 * k)
        .addScaledVector(L, 0.075 * k);
      p.y += 0.07 * k;
      d = at.clone().sub(p).normalize();
    } else if (mode === 'ready') {
      p = chest
        .clone()
        .addScaledVector(F, 0.17 * k)
        .addScaledVector(L, -0.17 * k);
      p.y -= 0.24 * k;
      d = F.clone().multiplyScalar(0.92).addScaledVector(L, 0.16).addScaledVector(UP, 0.3).normalize();
    } else {
      p = chest
        .clone()
        .addScaledVector(F, 0.19 * k)
        .addScaledVector(L, -0.13 * k);
      p.y -= 0.22 * k;
      d = L.clone().multiplyScalar(0.52).addScaledVector(UP, 0.8).addScaledVector(F, 0.22).normalize();
    }
    if (this.thrust > 0) {
      p.addScaledVector(F, this.thrust * 0.46 * k);
      p.y += 0.05 * this.thrust;
      d.lerp(F, this.thrust * 0.9).normalize();
    }
    if (this.kick > 0) {
      this.kick = Math.max(0, this.kick - dt * 5);
      p.addScaledVector(d, -0.1 * this.kick);
      d.y += 0.16 * this.kick;
      d.normalize();
    }
    const q = this.first ? 1 : 1 - Math.exp(-dt * (this.thrust > 0 ? 34 : 12));
    this.first = false;
    if (this.p.distanceTo(p) > 2) this.p.copy(p);
    this.p.lerp(p, q);
    this.d.lerp(d, q).normalize();
    this.place();
    const back = V(0, -1, 0).addScaledVector(L, -0.55).addScaledVector(F, -0.25),
      bolt = this.work > 0 ? Math.abs(Math.sin(this.work * 7)) * 0.13 : 0;
    reach(
      ch,
      'r',
      this.p
        .clone()
        .addScaledVector(this.d, -0.035 + bolt)
        .addScaledVector(L, -0.02),
      back,
    );
    reach(
      ch,
      'l',
      this.p
        .clone()
        .addScaledVector(this.d, 0.36 * k)
        .addScaledVector(UP, -0.035),
      V(0, -1, 0).addScaledVector(L, 0.5),
    );
    aimBone(ch, 'hand_r', 'middle_01_r', this.d.clone().multiplyScalar(0.6).addScaledVector(L, 0.55).addScaledVector(UP, -0.15));
    aimBone(ch, 'hand_l', 'middle_01_l', this.d.clone().multiplyScalar(0.45).addScaledVector(L, -0.65).addScaledVector(UP, 0.35));
    if (mode === 'aim') aimBone(ch, 'neck_01', 'Head', UP.clone().addScaledVector(L, -0.22).addScaledVector(F, 0.3), 0.8);
  }
  place() {
    const y = this.d,
      x = y.clone().cross(UP);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize();
    const z = x.clone().cross(y);
    this.gun.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    this.gun.position.copy(this.p);
  }
}
