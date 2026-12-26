import * as THREE from 'three';
const V = THREE.Vector3,
  ease = (t) => t * t * (3 - 2 * t);
/** Aiming a rifle: the camera comes close over the shoulder, narrows its view, and turns more slowly. */
const AIM = { distance: 1.75, fov: 36, side: 0.5, turning: 0.55, seconds: 0.18 };
const mix = (a, b, k) => a + (b - a) * k;
/** Third-person orbit camera with collision, combat framing, shake, and a small cinematic director. */
export class CameraRig {
  constructor(cam, terrain, col) {
    Object.assign(this, { cam, terrain, col });
    this.yaw = 0;
    this.pitch = 0.16;
    this.dist = 3.5;
    this.cur = 3.5;
    this.focus = new V();
    this.shakeP = 0;
    this.shot = null;
    this.idle = 0;
    this.fov = 52;
    this.blend = 1;
    this.fp = new V();
    this.fq = new THREE.Quaternion();
    this.t = 0;
    this.aiming = 0; // 0 is the usual view, 1 the view along the rifle
  }
  snap(p) {
    this.focus.copy(p);
  }
  shake(a) {
    this.shakeP = Math.max(this.shakeP, a);
  }
  /** Play a shot: {from,to,lookFrom,lookTo,time,fov}. Stays on the last frame until the next shot or end(). */
  play(s) {
    this.shot = { t: 0, time: 1, ...s, to: s.to || s.from, lookTo: s.lookTo || s.lookFrom };
    if (this.waiter) this.waiter();
    return new Promise((r) => {
      this.waiter = r;
    });
  }
  end(time = 1) {
    if (!this.shot) return;
    this.fp.copy(this.cam.position);
    this.fq.copy(this.cam.quaternion);
    this.ffov = this.cam.fov;
    this.shot = null;
    this.blend = 0;
    this.bt = time;
    this.waiter?.();
    this.waiter = null;
  }
  clear(p) {
    const y = this.terrain.height(p.x, p.z);
    return p.y > y + 0.18 && !this.col.blocked(p.x, p.z, 0.16, p.y);
  }
  update(dt, player, input) {
    this.t += dt;
    const c = this.cam;
    if (this.shot) {
      const s = this.shot;
      s.t += dt;
      const u = ease(Math.min(1, s.t / s.time));
      c.position.lerpVectors(s.from, s.to, u);
      const l = new V().lerpVectors(s.lookFrom, s.lookTo, u);
      c.position.x += Math.sin(this.t * 0.7) * 0.012;
      c.position.y += Math.sin(this.t * 0.9 + 1) * 0.01;
      c.position.y = Math.max(c.position.y, this.terrain.height(c.position.x, c.position.z) + 0.25);
      c.lookAt(l);
      this.setFov(s.fov || 42, 1);
      if (s.t >= s.time && this.waiter) {
        const w = this.waiter;
        this.waiter = null;
        w();
      }
      this.shakeIt(dt);
      return;
    }
    const moved = Math.abs(input.lookX) + Math.abs(input.lookY);
    this.aiming += ((player.state === 'aim' ? 1 : 0) - this.aiming) * Math.min(1, dt / AIM.seconds);
    const sens = input.sens * mix(1, AIM.turning, this.aiming);
    this.yaw -= input.lookX * sens;
    this.pitch = Math.max(-0.62, Math.min(1.15, this.pitch + input.lookY * sens));
    this.idle = moved > 0.0005 ? 0 : this.idle + dt;
    const sp = player.speed,
      tgt = player.state === 'aim' ? null : player.target; // while aiming, only the player turns the view
    if (tgt) {
      const a = Math.atan2(player.pos.x - tgt.pos.x, player.pos.z - tgt.pos.z),
        d = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw));
      if (this.idle > 0.5) this.yaw += d * Math.min(1, dt * 1.6);
    } else if (this.idle > 1.4 && sp > 1) {
      const a = player.yaw + Math.PI,
        d = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw));
      if (Math.abs(d) < 2.4) this.yaw += d * Math.min(1, dt * 0.75);
      this.pitch += (0.15 - this.pitch) * dt * 0.6;
    }
    const h = player.ch.height * (player.crouch ? 0.62 : 0.9),
      want = player.pos.clone();
    want.y += h + (player.riding ? player.riding.k * 0.62 : 0);
    if (tgt) want.lerp(new V(tgt.pos.x, tgt.pos.y + h, tgt.pos.z), 0.22);
    this.focus.x += (want.x - this.focus.x) * Math.min(1, dt * 13);
    this.focus.z += (want.z - this.focus.z) * Math.min(1, dt * 13);
    this.focus.y += (want.y - this.focus.y) * Math.min(1, dt * 8);
    const usual = tgt
        ? 3.9
        : player.crouch
          ? 2.7
          : 3.15 + Math.min(1, sp / 6) * 0.55 + (player.riding ? player.riding.k * (1.7 + Math.min(1, sp / 11) * 0.9) : 0),
      goal = mix(usual, AIM.distance, this.aiming),
      cp = Math.cos(this.pitch),
      dir = new V(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp),
      side = new V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(mix(tgt ? 0.25 : 0.34, AIM.side, this.aiming)),
      o = this.focus.clone().add(side.clone().multiplyScalar(0.5));
    let d = goal;
    const p = new V();
    for (let k = 0.4; k <= goal + 0.01; k += 0.18) {
      p.copy(o)
        .addScaledVector(dir, k)
        .addScaledVector(side, (k / goal) * 0.5);
      if (!this.clear(p)) {
        d = Math.max(0.55, k - 0.22);
        break;
      }
    }
    this.cur += (d - this.cur) * Math.min(1, dt * (d < this.cur ? 22 : 3.2));
    c.position
      .copy(o)
      .addScaledVector(dir, this.cur)
      .addScaledVector(side, (this.cur / goal) * 0.5);
    c.lookAt(this.focus.clone().add(side).addScaledVector(dir, -2));
    const usualFov = 52 + Math.min(14, Math.max(0, sp - 4) * (player.riding ? 1.1 : 2.6));
    this.setFov(mix(usualFov, AIM.fov, this.aiming), Math.min(1, dt * mix(4, 14, this.aiming)));
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / this.bt);
      const e = ease(this.blend);
      c.position.lerpVectors(this.fp, c.position.clone(), e);
      c.quaternion.slerpQuaternions(this.fq, c.quaternion.clone(), e);
    }
    this.shakeIt(dt);
  }
  setFov(f, k) {
    const c = this.cam;
    f = c.aspect < 1 ? Math.min(80, f * 1.35) : f;
    if (Math.abs(c.fov - f) > 0.02) {
      c.fov += (f - c.fov) * k;
      c.updateProjectionMatrix();
    }
  }
  shakeIt(dt) {
    if (this.shakeP < 0.001) return;
    const a = this.shakeP,
      t = this.t * 60;
    this.cam.position.add(new V(Math.sin(t * 0.9) * a * 0.09, Math.sin(t * 1.3 + 2) * a * 0.09, Math.sin(t * 1.1 + 4) * a * 0.05));
    this.cam.rotateZ(Math.sin(t * 0.7) * a * 0.012);
    this.shakeP *= Math.exp(-dt * 7);
  }
}
