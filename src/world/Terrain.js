import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { fbm, noise, ridge, smooth, lerp } from '../core/noise.js';
import { PATHS, PLACES, TUKULS, HIDMOS, WORLD } from './layout.js';

export const SIZE = 560,
  CELLS = 280,
  STEP = SIZE / CELLS,
  HALF = SIZE / 2;

function segDist(x, z, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
/** 1 on the trodden centre of a path, fading to 0 at the verge. */
export function pathMask(x, z) {
  let m = 0;
  const wob = (noise(x * 0.35, z * 0.35) - 0.5) * 1.4;
  for (const { w, p } of PATHS)
    for (let i = 1; i < p.length; i++) {
      const d = segDist(x, z, p[i - 1], p[i]) + wob;
      if (d < w * 2) m = Math.max(m, 1 - smooth(w * 0.55, w * 1.7, d));
    }
  m = Math.max(
    m,
    WORLD === 'home' ? 1 - smooth(7.5, 12, Math.hypot(x, z) + wob) : 0,
    1 - smooth(6.5, 9.5, Math.hypot(x - PLACES.training.x, z - PLACES.training.z) + wob),
  );
  for (const t of TUKULS) m = Math.max(m, 0.85 * (1 - smooth(t.r + 0.4, t.r + 2.4, Math.hypot(x - t.x, z - t.z) + wob)));
  for (const t of HIDMOS) m = Math.max(m, 0.85 * (1 - smooth(t.w * 0.55, t.w * 0.55 + 2.4, Math.hypot(x - t.x, z - t.z) + wob)));
  return m;
}
const flat = (x, z, p, r0, r1) => 1 - smooth(r0, r1, Math.hypot(x - p.x, z - p.z));

/** Amba Alagi, much reduced: three terraces climbing to a saddle beneath the cliffs of the summit. */
function alagiHeight(x, z) {
  const up = (a, b) => smooth(a, b, z),
    side = Math.abs(x - 9 * Math.sin(z * 0.021)),
    flatT = Math.max(
      flat(x, z, { x: 0, z: 14 }, 20, 42),
      flat(x, z, { x: 0, z: -57 }, 18, 40),
      flat(x, z, { x: 0, z: -108 }, 14, 30),
      flat(x, z, PLACES.training, 10, 24),
      flat(x, z, PLACES.meadow, 16, 40),
      flat(x, z, PLACES.church, 13, 30),
      flat(x, z, { x: 40, z: 175 }, 12, 26),
    );
  let h = 2 + 14 * up(90, 32) + 18 * up(4, -40) + 17 * up(-66, -100);
  h += ((fbm(x * 0.03 + 9, z * 0.03, 4) - 0.48) * 9 + (fbm(x * 0.11, z * 0.11, 2) - 0.45) * 1.8) * (1 - flatT * 0.9) * smooth(1, 12, side);
  const wall = smooth(48, 118, side + (fbm(x * 0.02, z * 0.02 + 4, 3) - 0.5) * 40) * smooth(150, 70, z);
  h += wall * (26 + ridge(x * 0.012 + 4, z * 0.012, 4) * 62);
  h += smooth(110, 235, Math.hypot(x, z - 150)) * smooth(60, 150, z) * ridge(x * 0.01, z * 0.01, 4) * 34;
  const cliff = smooth(-124, -138, z + (noise(x * 0.06, 2) - 0.5) * 14);
  h += cliff * (46 + noise(x * 0.05, z * 0.05) * 16) + smooth(-138, -190, z) * 26 * cliff;
  return h;
}

/** The sharp mountains around Adwa: [x, z, radius, height]. They cut the Italian columns off from each other. */
const PEAKS = [
  [-112, -30, 66, 74],
  [-92, -128, 58, 92],
  [-18, -212, 70, 78],
  [66, -196, 52, 96],
  [104, -108, 62, 80],
  [112, 6, 60, 58],
  [-128, 70, 62, 50],
  [140, 92, 58, 44],
];
const LOOKOUT_HEIGHT = 13;
const GUN_HILL_HEIGHT = 13;

/** The valley of Adwa, much reduced: open ground between steep peaks, a lookout, and the hill where the guns stand. */
function adwaHeight(x, z) {
  const { training, meadow, church, home, lookout, gunHill, lastField } = PLACES;
  const level = Math.max(
    flat(x, z, training, 10, 24),
    flat(x, z, meadow, 16, 40),
    flat(x, z, church, 13, 30),
    flat(x, z, home, 14, 28),
    flat(x, z, gunHill, 18, 40),
    flat(x, z, lastField, 20, 44),
  );
  let h = 4 + ((fbm(x * 0.022 + 3, z * 0.022 + 7, 4) - 0.48) * 10 + (fbm(x * 0.1, z * 0.1, 2) - 0.45) * 1.6) * (1 - level * 0.9);
  h += LOOKOUT_HEIGHT * flat(x, z, lookout, 5, 38);
  h += GUN_HILL_HEIGHT * flat(x, z, gunHill, 22, 58);
  for (const [px, pz, radius, height] of PEAKS) h += peak(Math.hypot(x - px, z - pz) / radius, x, z) * height;
  const rim = smooth(170, 262, Math.max(Math.abs(x), Math.abs(z - 20)));
  return h + rim * ridge(x * 0.011, z * 0.011, 4) * 40;
}

/** One mountain from its foot (away = 1) to its top (0): a skirt of scree under a wall of rock. */
function peak(away, x, z) {
  const crest = ridge(x * 0.021 + 3, z * 0.021 + 5, 4);
  const near = 1 - away + (fbm(x * 0.03, z * 0.03, 4) - 0.5) * 0.75 + (crest - 0.5) * 0.3;
  if (near <= 0) return 0;
  const scree = Math.min(1, near) ** 1.5;
  const cliff = smooth(0.38, 0.72, near) * (0.55 + 0.6 * crest);
  return Math.min(1, smooth(0, 0.12, near)) * (0.6 * scree + 0.5 * cliff);
}

const CAMPAIGN_HEIGHT = { alagi: alagiHeight, adwa: adwaHeight };

function rawHeight(x, z) {
  const campaignHeight = CAMPAIGN_HEIGHT[WORLD];
  if (campaignHeight) {
    const e = HALF - Math.max(Math.abs(x), Math.abs(z));
    return lerp(-9, campaignHeight(x, z), smooth(0, 62, e + (noise(x * 0.03, z * 0.03) - 0.5) * 22 * smooth(0, 20, e)));
  }
  const d = Math.hypot(x, z);
  let h = (fbm(x * 0.011 + 5, z * 0.011 + 3, 5) - 0.47) * 26 + (fbm(x * 0.05, z * 0.05, 3) - 0.45) * 2.6;
  const hills = smooth(120, 270, d) * (ridge(x * 0.0085 + 2, z * 0.0085 + 8, 4) * 46);
  h += hills * (z < -110 && Math.abs(x - 20) < 150 ? 0.12 : 1);
  const village = smooth(30, 78, d);
  h = lerp(1.2 + (fbm(x * 0.04, z * 0.04, 2) - 0.4) * 2.2, h + 1.5, village);
  h = lerp(h, 11.5, flat(x, z, PLACES.church, 15, 46));
  h = lerp(h, 2.6, flat(x, z, PLACES.meadow, 12, 34));
  h = lerp(h, 1.6, flat(x, z, PLACES.training, 10, 22));
  // north overlook: a shoulder of land that breaks away to the valley where the host marches
  h = lerp(h, 13.5 + (noise(x * 0.1, z * 0.1) - 0.5), flat(x, z, PLACES.ridge, 9, 44));
  const drop = smooth(-119, -142, z) * (1 - smooth(110, 190, Math.abs(x - 24)));
  h = lerp(h, -13 + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 5, drop);
  return lerp(
    -9,
    h,
    smooth(
      0,
      62,
      HALF -
        Math.max(Math.abs(x), Math.abs(z)) +
        (noise(x * 0.03, z * 0.03) - 0.5) * 22 * smooth(0, 20, HALF - Math.max(Math.abs(x), Math.abs(z))),
    ),
  );
}

export class Terrain {
  constructor() {
    const N = CELLS + 1;
    this.h = new Float32Array(N * N);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = i * STEP - HALF,
          z = j * STEP - HALF;
        this.h[j * N + i] = rawHeight(x, z) - pathMask(x, z) * 0.1;
      }
    this.group = new THREE.Group();
    this.build();
  }
  /** Exact height of the rendered triangle under (x, z). */
  height(x, z) {
    const N = CELLS + 1,
      u = Math.min(CELLS - 1e-4, Math.max(0, (x + HALF) / STEP)),
      v = Math.min(CELLS - 1e-4, Math.max(0, (z + HALF) / STEP)),
      i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      H = this.h,
      k = j * N + i;
    const a = H[k],
      b = H[k + 1],
      c = H[k + N],
      d = H[k + N + 1];
    return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
  }
  normal(x, z, out = new THREE.Vector3()) {
    const e = 1;
    return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize();
  }
  build() {
    const N = CELLS + 1,
      C = 35,
      mat = terrainMaterial(),
      n = new THREE.Vector3();
    const H = (i, j) => this.h[Math.min(CELLS, Math.max(0, j)) * N + Math.min(CELLS, Math.max(0, i))];
    for (let cj = 0; cj < CELLS; cj += C)
      for (let ci = 0; ci < CELLS; ci += C) {
        const pos = [],
          nor = [],
          w = [],
          idx = [];
        for (let j = 0; j <= C; j++)
          for (let i = 0; i <= C; i++) {
            const a = ci + i,
              b = cj + j,
              x = a * STEP - HALF,
              z = b * STEP - HALF;
            pos.push(x, H(a, b), z);
            n.set(H(a - 1, b) - H(a + 1, b), 2 * STEP, H(a, b - 1) - H(a, b + 1)).normalize();
            nor.push(n.x, n.y, n.z);
            w.push(pathMask(x, z), smooth(0.38, 0.62, fbm(x * 0.03 + 40, z * 0.03, 3)), 1 - smooth(0.74, 0.93, n.y));
          }
        for (let j = 0; j < C; j++)
          for (let i = 0; i < C; i++) {
            const k = j * (C + 1) + i;
            idx.push(k, k + C + 1, k + 1, k + 1, k + C + 1, k + C + 2);
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 3));
        g.setIndex(idx);
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        this.group.add(m);
      }
    this.group.add(mountains());
  }
}

function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const T = (n, s = true) => ({ value: Assets.tex(n, { srgb: s }) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      tGrass: T('grass'),
      tSoil: T('soil'),
      tPath: T('path'),
      tRock: T('rock'),
      nPath: T('path_n', false),
      nRock: T('rock_n', false),
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aW; varying vec3 vW, vP, vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW; vP = position; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform sampler2D tGrass, tSoil, tPath, tRock, nPath, nRock; varying vec3 vW, vP, vN; vec3 gN;
      vec3 two(sampler2D t, vec2 p, float a, float b){ vec3 x = texture2D(t, p*a).rgb, y = texture2D(t, p.yx*b+.37).rgb; return sqrt(x*y)*.55 + x*.45; }`,
      )
      .replace(
        '#include <map_fragment>',
        `
        vec2 p = vP.xz; vec3 an = abs(vN);
        float macro = texture2D(tSoil, p*.011).r * 1.0 + texture2D(tGrass, p*.023).g*.7;
        vec3 soil = texture2D(tSoil, p*.33).rgb * vec3(1.15,.98,.82), grass = two(tGrass, p, .27, .06), path = texture2D(tPath, p*.30).rgb;
        soil = mix(soil, vec3(.42,.26,.145), .45);
        grass = mix(grass * vec3(.78,.64,.36), grass * vec3(.50,.55,.24), clamp(vW.y*.95, 0., 1.));
        path = mix(path * vec3(1.25,.98,.72), vec3(.50,.34,.21), .45);
        float detail = path.g;
        float pw = smoothstep(.25,.75, vW.x + (detail-.35)*.55);
        float sw = smoothstep(.55,.80, texture2D(tGrass, p*.047).r + (1.-vW.y)*.22 + vW.z*.6);
        vec3 c = mix(grass, soil, sw*.55); c = mix(c, path, pw);
        vec2 ru = (an.x > an.z ? vP.zy : vP.xy)*.12; vec3 rk = mix(texture2D(tRock, ru).rgb, texture2D(tRock, p*.12).rgb, smoothstep(.75,.95,an.y));
        float rw = smoothstep(.35,.75, vW.z + (rk.g-.3)*.8)*(1.-pw);
        c = mix(c, rk*vec3(1.0,.88,.74), rw);
        c *= mix(.80, 1.22, clamp(macro*.9,0.,1.));
        diffuseColor.rgb = c;
        vec3 nt = texture2D(nPath, p*.30).xyz*2.-1.; nt.xy *= .45+.55*pw; vec3 nr = texture2D(nRock, ru).xyz*2.-1.;
        nt = mix(nt, nr*1.3, rw); gN = normalize(vN + vec3(nt.x, 0., -nt.y)*.85);`,
      )
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);');
  };
  return m;
}

/** Distant peaks shaped after the country around Adwa: sheer plugs, broken teeth and flat-topped ambas. */
function mountains() {
  const A = 720,
    R = 74,
    pos = [],
    idx = [],
    col = [],
    c = new THREE.Color();
  for (let j = 0; j <= R; j++)
    for (let i = 0; i <= A; i++) {
      const a = (i / A) * Math.PI * 2,
        t = j / R,
        r = HALF * 0.97 + Math.pow(t, 1.7) * 3600,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      const k = smooth(420, 1300, r),
        nx = x * 0.0011,
        nz = z * 0.0011;
      const north = 0.55 + 0.75 * smooth(0.2, -0.9, Math.sin(a)); // the great peaks stand to the north
      let h = (fbm(x * 0.004, z * 0.004, 4) - 0.45) * 70 * smooth(280, 520, r) + 4;
      const mass = smooth(0.42, 0.72, fbm(nx + 11, nz + 4, 3));
      const teeth = Math.pow(ridge(nx * 2.6 + 3, nz * 2.6 + 9, 6), 1.2) * 620 * mass;
      const amba = smooth(0.56, 0.6, fbm(nx * 1.7 + 30, nz * 1.7 + 12, 2)) * (200 + 70 * noise(x * 0.01, z * 0.01));
      h += (Math.max(teeth, amba) + mass * 70) * k * north;
      h +=
        (ridge(x * 0.012, z * 0.012, 4) - 0.4) * 95 * k * smooth(20, 160, h) +
        (ridge(x * 0.035, z * 0.035, 3) - 0.4) * 26 * smooth(300, 600, r);
      h -= 30 * smooth(270, 330, r) * (1 - smooth(600, 900, r));
      const sq = Math.max(Math.abs(x), Math.abs(z)) - HALF;
      h = sq < 4 ? -14 : lerp(-9.4, h, smooth(4, 150, sq));
      if (z < -260 && Math.abs(x) < 620 && r < 1000) h = lerp(h, -10 + (fbm(x * 0.01, z * 0.01, 3) - 0.5) * 9, 1 - smooth(480, 1000, r));
      pos.push(x, h, z);
      const s = fbm(x * 0.006, h * 0.02, 3);
      c.setRGB(0.25 + s * 0.16, 0.195 + s * 0.12, 0.13 + s * 0.07).lerp(new THREE.Color(0.2, 0.21, 0.1), 0.5 * (1 - smooth(60, 260, h)));
      col.push(c.r, c.g, c.b);
    }
  for (let j = 0; j < R; j++)
    for (let i = 0; i < A; i++) {
      const k = j * (A + 1) + i;
      idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.tR = { value: Assets.tex('rock') };
    s.uniforms.tG = { value: Assets.tex('grass') };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP, vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tR, tG; varying vec3 vP, vN;')
      .replace(
        '#include <color_fragment>',
        `
      vec3 an = pow(abs(normalize(vN)), vec3(3.)); an /= an.x+an.y+an.z; vec3 q = vP*.0065, w = vP*.041;
      vec3 rk = (texture2D(tR, q.zy).rgb*an.x + texture2D(tR, q.xy).rgb*an.z + texture2D(tR, q.xz).rgb*an.y) * .6 + (texture2D(tR, w.zy).rgb*an.x + texture2D(tR, w.xy).rgb*an.z + texture2D(tR, w.xz).rgb*an.y)*.5;
      float strata = .84 + .22*sin(vP.y*.16 + 3.*rk.r*4.) * (1.-an.y); float flatness = smoothstep(.55,.86, normalize(vN).y);
      vec3 veg = mix(vec3(.23,.21,.075), vec3(.36,.29,.13), texture2D(tG, vP.xz*.004).r) * (.55 + texture2D(tG, vP.xz*.03).g); float scrub = smoothstep(.42,.36, texture2D(tG, vP.xz*.021+.4).g); veg = mix(veg, vec3(.09,.105,.035), scrub*.7);
      diffuseColor.rgb = mix(rk*rk*vec3(1.75,1.55,1.4)*strata, veg, flatness*.9);`,
      );
  };
  const m = new THREE.Mesh(g, mat);
  m.name = 'mountains';
  return m;
}
