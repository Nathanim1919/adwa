import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { wind, speedAt, gustAt } from './Wind.js';

const STEP = 1 / 200,
  G = 9.81;
const AIR = 0.5 * 1.1,
  MASS = 0.17; // half the air density at altitude; heavy cotton in kg per square metre
const TO = new THREE.Vector3(),
  TIES = 4;
const OUT_OF_VIEW = 0.35; // cosine of the angle from the middle of the picture; wider than any lens in the game

/** The green, yellow and red flag with the crowned Lion of Judah: simulated cloth, tied to a pole and driven by air pressure. */
export class Flag {
  constructor(scene, terrain, x, z, { height = 9.6, length = 3.9, drop = 2.6, W = 30, H = 20, carried = false } = {}) {
    Object.assign(this, { W, H, N: (W + 1) * (H + 1), carried });
    if (carried) {
      Object.assign(this, { x, z, len: length, drop, top: 0, acc: 0, eddy: 0 });
      this.group = new THREE.Group();
      this.group.position.set(x, 0, z);
      this.build();
      for (let i = 0; i < 300; i++) this.step(STEP);
      this.sync();
      return;
    }
    Object.assign(this, { x, z, len: length, drop, top: height - 0.28, acc: 0, eddy: 0 });
    const g = (this.group = new THREE.Group());
    g.position.set(x, terrain.height(x, z), z);
    scene.add(g);
    const bark = new THREE.MeshStandardMaterial({ ...Assets.pair('bark', 1, 7), color: 0xb08a62, roughness: 0.85 }),
      iron = new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.9, roughness: 0.35 }),
      rope = new THREE.MeshStandardMaterial({ color: 0xcbb68c, roughness: 1 });
    const solid = (geo, m, y) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    };
    solid(new THREE.CylinderGeometry(0.045, 0.085, height, 10), bark, height / 2);
    const tip = new THREE.ConeGeometry(0.07, 0.42, 4);
    tip.scale(1, 1, 0.35);
    solid(tip, iron, height + 0.2);
    solid(new THREE.SphereGeometry(0.07, 12, 8), iron, height);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7,
        o = solid(
          new THREE.DodecahedronGeometry(0.17 + (i % 3) * 0.03, 1),
          new THREE.MeshStandardMaterial({ ...Assets.pair('rock', 1), roughness: 0.95 }),
          0.06,
        );
      o.position.x = Math.cos(a) * 0.3;
      o.position.z = Math.sin(a) * 0.3;
    }
    const line = solid(new THREE.CylinderGeometry(0.008, 0.008, height - 1.2, 5), rope, height / 2 + 0.5);
    line.position.x = 0.075;
    for (const b of [0, 5, 10, 15, 20]) {
      const k = solid(new THREE.TorusGeometry(0.066, 0.009, 5, 14), rope, this.top - (b / H) * drop);
      k.rotation.x = Math.PI / 2;
    }
    this.build();
    for (let i = 0; i < 500; i++) this.step(STEP);
    this.sync();
  }
  build() {
    const { W, H, N } = this,
      id = (a, b) => a * (H + 1) + b;
    const p = (this.p = new Float32Array(N * 3));
    this.v = new Float32Array(N * 3);
    this.q = new Float32Array(N * 3);
    this.f = new Float32Array(N * 3);
    this.w = new Float32Array(N).fill(1);
    const o0 = this.carried ? 0.03 : 0.09,
      dx = this.len / W,
      dy = this.drop / H,
      d = wind.uDir.value,
      uv = [],
      idx = [];
    for (let a = 0; a <= W; a++)
      for (let b = 0; b <= H; b++) {
        const i = id(a, b) * 3;
        p[i] = d.x * (o0 + a * dx);
        p[i + 1] = this.top - b * dy;
        p[i + 2] = d.y * (o0 + a * dx) + Math.sin(a * 0.5) * 0.03;
        uv.push(a / W, b / H);
        if (a === 0 && b % (H / TIES) === 0) this.w[id(a, b)] = 0;
      }
    for (let a = 0; a < W; a++)
      for (let b = 0; b < H; b++) {
        const k = id(a, b),
          r = id(a + 1, b);
        (a + b) & 1 ? idx.push(k, k + 1, r, k + 1, r + 1, r) : idx.push(k, k + 1, r + 1, k, r + 1, r);
      }
    // threads barely stretch, the weave shears a little, folds bend easily; ordered from the pole outward so tension reaches the free end
    const c = [],
      add = (i, j, soft) => c.push([i, j, soft]);
    for (let a = 0; a <= W; a++)
      for (let b = 0; b <= H; b++) {
        if (a < W) add(id(a, b), id(a + 1, b), 0);
        if (b < H) add(id(a, b), id(a, b + 1), 0);
        if (a < W && b < H) {
          add(id(a, b), id(a + 1, b + 1), 1);
          add(id(a, b + 1), id(a + 1, b), 1);
        }
        if (a < W - 1) add(id(a, b), id(a + 2, b), 2);
        if (b < H - 1) add(id(a, b), id(a, b + 2), 2);
      }
    this.n = c.length;
    this.ci = new Uint16Array(c.length);
    this.cj = new Uint16Array(c.length);
    this.cl = new Float32Array(c.length);
    this.ck = new Float32Array(c.length);
    c.forEach(([i, j, s], k) => {
      const da = ((i / (H + 1)) | 0) - ((j / (H + 1)) | 0),
        db = (i % (H + 1)) - (j % (H + 1));
      this.ci[k] = i;
      this.cj[k] = j;
      this.cl[k] = Math.hypot(da * dx, db * dy);
      this.ck[k] = [1, 0.3, 0.01][s];
    });
    this.idx = Uint16Array.from(idx);
    this.im = 1 / (MASS * dx * dy);
    const geo = (this.geo = new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new THREE.MeshStandardMaterial({
      map: Assets.tex('flag', { repeat: false }),
      normalMap: Assets.pair('linen', 9, 6).normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      color: 0x9c9c9c,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });
    m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping;
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
      { vec2 e = min(vMapUv, 1. - vMapUv) * vec2(${this.len.toFixed(2)}, ${this.drop.toFixed(2)}); float hem = min(e.x, e.y); diffuseColor.rgb *= .80 + .20*smoothstep(.0, .012, abs(hem - .05)); }`,
        ) // stitched hem
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight += diffuseColor.rgb * directionalLights[0].color * .11 * max(0., -dot(normal, directionalLights[0].direction));\n#include <opaque_fragment>',
        );
    }; // sun shining through from behind
    const o = (this.mesh = new THREE.Mesh(geo, m));
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    this.group.add(o);
  }
  step(h) {
    const { p, v, q, f, w, idx, im, N } = this,
      d = wind.uDir.value;
    const U = this.U ?? speedAt(this.x, this.z),
      eddy = (this.eddy += U * 0.75 * h);
    f.fill(0); // distance the air has travelled, so changing speed never makes the eddies jump
    /* Air: each triangle feels pressure along its normal and slight friction along its face. Eddies ride past the cloth with the wind. */
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3,
        b = idx[k + 1] * 3,
        c = idx[k + 2] * 3,
        cx = (p[a] + p[b] + p[c]) / 3,
        cy = (p[a + 1] + p[b + 1] + p[c + 1]) / 3,
        cz = (p[a + 2] + p[b + 2] + p[c + 2]) / 3,
        s = cx * d.x + cz * d.y,
        e = s - eddy;
      const side =
          U * (0.19 * Math.sin(e * 2.3 + cy * 0.9) + 0.2 * Math.sin(e * 4.7 - cy * 1.9 + 1.7) + 0.13 * Math.sin(e * 8.3 + cy * 3.1)),
        up = U * 0.09 * Math.sin(e * 3.4 + cy * 1.3 + 2);
      const rx = d.x * U - d.y * side - (v[a] + v[b] + v[c]) / 3,
        ry = up - (v[a + 1] + v[b + 1] + v[c + 1]) / 3,
        rz = d.y * U + d.x * side - (v[a + 2] + v[b + 2] + v[c + 2]) / 3;
      const ux = p[b] - p[a],
        uy = p[b + 1] - p[a + 1],
        uz = p[b + 2] - p[a + 2],
        vx = p[c] - p[a],
        vy = p[c + 1] - p[a + 1],
        vz = p[c + 2] - p[a + 2];
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1e-6,
        A = l / 2;
      nx /= l;
      ny /= l;
      nz /= l;
      const vn = rx * nx + ry * ny + rz * nz,
        sp = Math.hypot(rx, ry, rz),
        P = (AIR * A * sp * vn * 1.7) / 3,
        F = (AIR * A * sp * 0.075) / 3,
        fx = nx * P + (rx - nx * vn) * F,
        fy = ny * P + (ry - ny * vn) * F,
        fz = nz * P + (rz - nz * vn) * F;
      f[a] += fx;
      f[a + 1] += fy;
      f[a + 2] += fz;
      f[b] += fx;
      f[b + 1] += fy;
      f[b + 2] += fz;
      f[c] += fx;
      f[c + 1] += fy;
      f[c + 2] += fz;
    }
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      q[k] = p[k];
      q[k + 1] = p[k + 1];
      q[k + 2] = p[k + 2];
      if (!w[i]) continue;
      v[k] += f[k] * im * h;
      v[k + 1] += (f[k + 1] * im - G) * h;
      v[k + 2] += f[k + 2] * im * h;
      p[k] += v[k] * h;
      p[k + 1] += v[k + 1] * h;
      p[k + 2] += v[k + 2] * h;
    }
    this.solve();
    this.solve();
    const R0 = this.carried ? 0.022 : 0.075;
    for (let i = 0; i < N; i++) {
      const k = i * 3;
      if (!w[i]) continue;
      const r = Math.hypot(p[k], p[k + 2]);
      if (r < R0 && r > 1e-5) {
        p[k] *= R0 / r;
        p[k + 2] *= R0 / r;
      }
      v[k] = (p[k] - q[k]) / h;
      v[k + 1] = (p[k + 1] - q[k + 1]) / h;
      v[k + 2] = (p[k + 2] - q[k + 2]) / h;
    }
  }
  solve() {
    const { p, w, ci, cj, cl, ck, n } = this;
    for (let k = 0; k < n; k++) {
      const a = ci[k],
        b = cj[k],
        s = w[a] + w[b];
      if (!s) continue;
      const i = a * 3,
        j = b * 3,
        x = p[j] - p[i],
        y = p[j + 1] - p[i + 1],
        z = p[j + 2] - p[i + 2],
        l = Math.sqrt(x * x + y * y + z * z) || 1e-6,
        g = (((l - cl[k]) / l) * ck[k]) / s;
      const A = g * w[a],
        B = g * w[b];
      p[i] += x * A;
      p[i + 1] += y * A;
      p[i + 2] += z * A;
      p[j] -= x * B;
      p[j + 1] -= y * B;
      p[j + 2] -= z * B;
    }
  }
  /** Hands out another view of the same cloth, so a whole army can carry it for the price of one. */
  copy(scene, height) {
    const g = new THREE.Group(),
      pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.022, height, 7),
        new THREE.MeshStandardMaterial({ ...Assets.pair('bark', 1, 5), color: 0xa97e58, roughness: 0.85 }),
      ),
      c = new THREE.Mesh(this.geo, this.mesh.material),
      tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.03, 0.22, 4),
        new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.9, roughness: 0.35 }),
      );
    pole.position.y = height / 2;
    tip.position.y = height + 0.1;
    c.position.y = height - 0.08;
    pole.castShadow = c.castShadow = true;
    c.frustumCulled = false;
    g.add(pole, tip, c);
    scene.add(g);
    return g;
  }
  tick(dt) {
    this.acc = Math.min(this.acc + dt, STEP * 10);
    let k = 0;
    while (this.acc >= STEP) {
      this.step(STEP);
      this.acc -= STEP;
      k++;
    }
    if (k) this.sync();
  }
  sync() {
    this.geo.attributes.position.array.set(this.p);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
  update(dt, cam, audio, facing) {
    const far = cam ? cam.distanceTo(this.group.position) : 0;
    if (far > 170) return;
    if (cam && facing && far > 14 && facing.dot(TO.copy(this.group.position).sub(cam).normalize()) < OUT_OF_VIEW) return;
    this.acc = Math.min(this.acc + dt, STEP * 12);
    let k = 0;
    while (this.acc >= STEP) {
      this.step(STEP);
      this.acc -= STEP;
      k++;
    }
    if (k) this.sync();
    const g = gustAt(this.x, this.z);
    if (audio?.on && far < 28 && Math.random() < dt * (1 + 11 * g))
      audio.burst(170 + Math.random() * 260, 1.1, 0.055 * (1 - far / 28) * (0.25 + g), 0.006, 0.07); // cloth snapping
  }
}
