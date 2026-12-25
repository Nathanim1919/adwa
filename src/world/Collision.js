/** Lightweight 2D colliders with a top height, bucketed on a grid. Circles, oriented boxes and capsules (walls). */
export class Collision {
  constructor(cell = 8) {
    this.cell = cell;
    this.grid = new Map();
  }
  add(c, r) {
    const s = this.cell;
    for (let i = Math.floor((c.x - r) / s); i <= Math.floor((c.x + r) / s); i++)
      for (let j = Math.floor((c.z - r) / s); j <= Math.floor((c.z + r) / s); j++) {
        const k = i + ',' + j;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(c);
      }
    return c;
  }
  circle(x, z, r, top = 1e9) {
    return this.add({ t: 0, x, z, r, top }, r);
  }
  box(x, z, hw, hd, a, top = 1e9) {
    return this.add({ t: 1, x, z, hw, hd, c: Math.cos(a), s: Math.sin(a), top }, Math.hypot(hw, hd));
  }
  wall(ax, az, bx, bz, r, top) {
    return this.add({ t: 2, ax, az, bx, bz, r, x: (ax + bx) / 2, z: (az + bz) / 2, top }, Math.hypot(bx - ax, bz - az) / 2 + r);
  }
  /** Pushes a moving circle out of everything it overlaps; mutates p. Returns true on contact. */
  resolve(p, r, feet = 0, extra) {
    let hit = false;
    const near = this.grid.get(Math.floor(p.x / this.cell) + ',' + Math.floor(p.z / this.cell)) || [];
    for (let it = 0; it < 2; it++)
      for (const c of extra ? near.concat(extra) : near) {
        if (feet >= c.top || c.off) continue;
        let nx, nz, d;
        if (c.t === 1) {
          const dx = p.x - c.x,
            dz = p.z - c.z,
            lx = dx * c.c - dz * c.s,
            lz = dx * c.s + dz * c.c;
          const qx = Math.max(-c.hw, Math.min(c.hw, lx)),
            qz = Math.max(-c.hd, Math.min(c.hd, lz));
          let ex = lx - qx,
            ez = lz - qz;
          d = Math.hypot(ex, ez);
          if (d < 1e-5) {
            if (c.hw - Math.abs(lx) < c.hd - Math.abs(lz)) {
              ex = Math.sign(lx) || 1;
              ez = 0;
              d = -(c.hw - Math.abs(lx));
            } else {
              ex = 0;
              ez = Math.sign(lz) || 1;
              d = -(c.hd - Math.abs(lz));
            }
          } else {
            ex /= d;
            ez /= d;
          }
          if (d >= r) continue;
          nx = ex * c.c + ez * c.s;
          nz = -ex * c.s + ez * c.c;
          p.x += nx * (r - d);
          p.z += nz * (r - d);
          hit = true;
          continue;
        }
        let cx = c.x,
          cz = c.z;
        if (c.t === 2) {
          const vx = c.bx - c.ax,
            vz = c.bz - c.az,
            t = Math.max(0, Math.min(1, ((p.x - c.ax) * vx + (p.z - c.az) * vz) / (vx * vx + vz * vz)));
          cx = c.ax + vx * t;
          cz = c.az + vz * t;
        }
        nx = p.x - cx;
        nz = p.z - cz;
        d = Math.hypot(nx, nz) || 1e-4;
        if (d < r + c.r) {
          p.x += (nx / d) * (r + c.r - d);
          p.z += (nz / d) * (r + c.r - d);
          hit = true;
        }
      }
    return hit;
  }
  blocked(x, z, r = 0.1, y = 0) {
    const p = { x, z };
    return this.resolve(p, r, y);
  }
}
