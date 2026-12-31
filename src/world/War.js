import * as THREE from 'three';
import { wind, gustAt } from './Wind.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  R = (a = 1) => (Math.random() - 0.5) * 2 * a;
/** Gun smoke, shells, bombs, craters and burning houses. Every blast is announced before it lands. */
export class War {
  constructor(game) {
    this.g = game;
    this.shells = [];
    this.fires = [];
    this.craters = [];
    this.volley = 0;
    this.vT = 0;
    this.flashT = 0;
    this.light = new THREE.PointLight(0xffb060, 0, 40, 1.6);
    game.scene.add(this.light);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'),
      a = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    a.addColorStop(0, 'rgba(14,10,7,.95)');
    a.addColorStop(0.45, 'rgba(24,17,11,.85)');
    a.addColorStop(0.75, 'rgba(40,28,18,.35)');
    a.addColorStop(1, 'rgba(40,28,18,0)');
    x.fillStyle = a;
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 46; i++) {
      const q = (i / 46) * 6.283 + R(0.1),
        l = 34 + Math.random() * 28;
      x.strokeStyle = 'rgba(18,12,8,.35)';
      x.lineWidth = 1 + Math.random() * 3;
      x.beginPath();
      x.moveTo(64 + Math.cos(q) * 20, 64 + Math.sin(q) * 20);
      x.lineTo(64 + Math.cos(q) * l, 64 + Math.sin(q) * l);
      x.stroke();
    }
    this.scorch = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.ringGeo = new THREE.RingGeometry(0.93, 1, 48);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.9, 0.42, 0.16),
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
  }
  /** Lays a disc on the slope of the ground. */
  lay(mesh, x, z, up = 0.06) {
    const T = this.g.terrain;
    mesh.position.set(x, T.height(x, z) + up, z);
    mesh.quaternion.setFromUnitVectors(V(0, 0, 1), T.normal(x, z, V()));
    this.g.scene.add(mesh);
    return mesh;
  }
  muzzle(p, d, far = 0, big = 1) {
    const fx = this.g.fx;
    for (let i = 0; i < 4 * big; i++)
      fx.emit({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: d.x * (2 + i * 2),
        vy: d.y * 4,
        vz: d.z * (2 + i * 2),
        life: 0.07 + i * 0.015,
        s0: 0.2 * big,
        s1: 0.05,
        a: 1,
        r: 4,
        gr: 2.4,
        b: 0.9,
      });
    for (let i = 0; i < 9 * big; i++)
      fx.emit({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: d.x * (3 + Math.random() * 4) * big + R(0.5),
        vy: d.y * 3 + 0.2 + Math.random() * 0.5,
        vz: d.z * (3 + Math.random() * 4) * big + R(0.5),
        drag: 2.6,
        life: 1.6 + Math.random() * 1.8,
        s0: 0.16 * big,
        s1: 1.2 * big,
        a: 0.34,
        r: 0.86,
        gr: 0.84,
        b: 0.8,
      });
    this.g.audio.shot(far, big);
  }
  /** A shell or bomb will land at (x, z) after `fuse` seconds. The ring on the ground shrinks to the moment it hits. */
  shell(x, z, { fuse = 2, r = 4.2, dmg = 46, from = null, bomb = null, hush = false, by = null } = {}) {
    const s = { x, z, t: fuse, T: fuse, r, dmg, from, bomb, by };
    if (!hush) {
      s.ring = this.lay(new THREE.Mesh(this.ringGeo, this.ringMat.clone()), x, z, 0.12);
      s.ring.scale.setScalar(r * 1.6);
    }
    this.g.audio.whistleDown(fuse, V(x, 0, z).distanceTo(this.g.player.pos));
    this.shells.push(s);
    return new Promise((ok) => {
      s.ok = ok;
    });
  }
  blast(x, z, r = 4.2, dmg = 0, by = null) {
    const g = this.g,
      y = g.terrain.height(x, z),
      fx = g.fx,
      p = g.player,
      d = Math.hypot(x - p.pos.x, z - p.pos.z),
      k = r / 4.2,
      cam = Math.hypot(x - g.camera.position.x, z - g.camera.position.z);
    for (let i = 0; i < 16; i++)
      fx.emit({
        x: x + R(0.6),
        y: y + 0.4,
        z: z + R(0.6),
        vx: R(5) * k,
        vy: 2 + Math.random() * 7 * k,
        vz: R(5) * k,
        drag: 3,
        life: 0.16 + Math.random() * 0.22,
        s0: 0.9 * k,
        s1: 1.7 * k,
        a: 0.6,
        r: 2.6,
        gr: 1.15,
        b: 0.4,
      });
    for (let i = 0; i < 34; i++)
      fx.emit({
        x: x + R(0.8),
        y: y + 0.3,
        z: z + R(0.8),
        vx: R(4.5) * k,
        vy: 3 + Math.random() * 9 * k,
        vz: R(4.5) * k,
        g: -5,
        drag: 1.1,
        life: 1.4 + Math.random() * 1.4,
        s0: 0.5 * k,
        s1: 2.4 * k,
        a: 0.62,
        r: 0.3,
        gr: 0.22,
        b: 0.15,
      });
    for (let i = 0; i < 26; i++)
      fx.emit({
        x,
        y: y + 0.5,
        z,
        vx: R(9) * k,
        vy: 5 + Math.random() * 10 * k,
        vz: R(9) * k,
        g: -17,
        life: 1.2 + Math.random(),
        s0: 0.1 + Math.random() * 0.12,
        s1: 0.08,
        a: 1,
        r: 0.2,
        gr: 0.14,
        b: 0.09,
      });
    for (let i = 0; i < 14; i++)
      fx.emit({
        x: x + R(1.5),
        y: y + 1,
        z: z + R(1.5),
        vx: wind.uDir.value.x + R(0.6),
        vy: 0.8 + Math.random() * 1.2,
        vz: wind.uDir.value.y + R(0.6),
        life: 5 + Math.random() * 4,
        s0: 1.4 * k,
        s1: 6 * k,
        a: 0.3,
        r: 0.22,
        gr: 0.19,
        b: 0.16,
      });
    this.light.position.set(x, y + 1.6, z);
    this.light.intensity = 160 * k;
    g.audio.boom(cam, k);
    g.rig.shake(Math.max(0, 2.1 * k * (1 - cam / (46 * k))));
    const m = this.lay(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.scorch), x, z, 0.05);
    m.scale.setScalar(r * 1.05);
    m.rotateZ(Math.random() * 6);
    this.craters.push(m);
    if (this.craters.length > 26) this.craters.shift().removeFromParent();
    const src = { pos: V(x, y, z), ch: p.ch };
    if (dmg && d < r && !p.out && !g.collisionShield?.(x, z)) {
      const f = 1 - (0.55 * d) / r;
      if (p.hurt(src, { name: 'blast', dmg: dmg * f, big: 1, knock: 1 })) {
        g.stopT = 0.05;
      }
    }
    if (dmg)
      for (const n of [...g.foes, ...g.allies])
        if (!n.out && n !== by && Math.hypot(n.pos.x - x, n.pos.z - z) < r * 0.9) g.fell(n, src, dmg * 1.4);
    g.battlefield?.blast(x, z, r);
    g.onBlast?.(x, z, r);
  }
  /** A house or cart that keeps burning, with a leaning column of smoke. */
  burn(x, y, z, size = 1, roof = null) {
    const f = { x, y, z, size, t: 0, roof };
    this.fires.push(f);
    return f;
  }
  update(dt) {
    const g = this.g,
      fx = g.fx,
      cam = g.camera.position;
    this.light.intensity *= Math.exp(-dt * 9);
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t -= dt;
      const u = Math.max(0, s.t / s.T);
      if (s.ring) {
        s.ring.scale.setScalar(s.r * (1 + 0.6 * u));
        s.ring.material.opacity = 0.35 + 0.6 * (1 - u);
      }
      if (s.bomb) {
        const y1 = g.terrain.height(s.x, s.z),
          t = s.T - s.t,
          b = s.bomb;
        b.o.position.set(b.p.x + (s.x - b.p.x) * (t / s.T), b.p.y + (y1 - b.p.y) * (t / s.T) ** 2, b.p.z + (s.z - b.p.z) * (t / s.T));
        b.o.rotation.x = b.o.userData.tilt * Math.max(0, 1 - (t / s.T) * 1.25);
      }
      if (s.t <= 0) {
        s.ring?.removeFromParent();
        s.ring?.material.dispose();
        s.bomb?.o.removeFromParent();
        this.shells.splice(i, 1);
        this.blast(s.x, s.z, s.r, s.dmg, s.by);
        s.ok();
      }
    }
    for (const f of this.fires) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z);
      if (d > 130) continue;
      f.t += dt;
      const rate = (0.055 * (d > 60 ? 2.4 : 1)) / Math.sqrt(f.size);
      while (f.t > rate) {
        f.t -= rate;
        let ax = R(f.size),
          ay = Math.random() * 0.4,
          az = R(f.size);
        if (f.roof) {
          const q = Math.random() * 6.283,
            h = Math.random() ** 1.3 * 0.95,
            rr = f.roof.R * (1 - h) * 1.12 + 0.15;
          ax = Math.sin(q) * rr;
          az = Math.cos(q) * rr;
          ay = h * f.roof.H + 0.1;
        }
        const w = 0.3 + 0.9 * gustAt(f.x, f.z),
          ox = wind.uDir.value.x,
          oz = wind.uDir.value.y;
        fx.emit({
          x: f.x + ax,
          y: f.y + ay,
          z: f.z + az,
          vx: ox * w,
          vy: 1.8 + Math.random() * 1.6,
          vz: oz * w,
          life: 0.55 + Math.random() * 0.45,
          s0: 1.0 * f.size ** 0.5,
          s1: 0.25,
          a: 0.85,
          r: 3.2,
          gr: 1.25,
          b: 0.28,
        });
        if (Math.random() < 0.32)
          fx.emit({
            x: f.x + R(f.size * 0.7),
            y: f.y + 1.6,
            z: f.z + R(f.size * 0.7),
            vx: ox * w * 2,
            vy: 2.0,
            vz: oz * w * 2,
            life: 5 + Math.random() * 3,
            s0: 1.1,
            s1: 6.5,
            a: 0.3,
            r: 0.13,
            gr: 0.115,
            b: 0.1,
          });
      }
    }
    /* the rest of the battle, heard and seen on the flanks */
    if (this.volley && (this.vT -= dt) < 0) {
      this.vT = (0.12 + Math.random() * 0.8) / this.volley;
      const a = this.flank?.() || [cam.x + R(80), cam.z - 60 + R(40)],
        y = g.terrain.height(...a) + 1.4,
        d = Math.hypot(a[0] - cam.x, a[1] - cam.z);
      if (d > 24) this.muzzle(V(a[0], y, a[1]), V(R(), 0.1, R()).normalize(), d);
    }
  }
}
