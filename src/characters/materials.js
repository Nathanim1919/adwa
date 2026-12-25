import * as THREE from 'three';
import { Assets } from '../core/Assets.js';

const shared = { uTime: { value: 0 } };
export const characterUniforms = shared;
export const NOISE = `
  float vh(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/** Real skin: photographed pores as relief, uneven oil and warm light bleeding through at grazing angles. */
export function skinMaterial(map, tint, roughness = 0.6) {
  const m = new THREE.MeshPhysicalMaterial({
    map: Assets.tex(map, { repeat: false }),
    normalMap: Assets.tex(map + '_n', { srgb: false, repeat: false }),
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: new THREE.Color(...tint),
    roughness,
    specularIntensity: 0.5,
    sheen: 0.12,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0x8a6a52),
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSk;' + NOISE)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        bool close = length(vViewPosition) < 9.; float blotch = close ? vn3(vSk * 34.) * .6 + vn3(vSk * 90.) * .4 : .5; float lum = dot(diffuseColor.rgb, vec3(.33));
        diffuseColor.rgb = mix(vec3(lum), diffuseColor.rgb, .90) * mix(vec3(.88,.86,.86), vec3(1.10,1.07,1.04), blotch);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= close ? .82 + .36 * vn3(vSk * 60.) : 1.;',
      )
      .replace(
        '#include <opaque_fragment>',
        `
        float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        outgoingLight += diffuseColor.rgb * vec3(1.0,.55,.38) * rim * .18 * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) ;
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}

/** Hand-woven cotton. uv1.x carries distance to the garment edge, used to weave the tibeb border. */
export function clothMaterial({ color = 0xe9e0cc, border = null, borderWidth = 0.03, scale = 9, dirt = 0.25, roughness = 0.94 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    side: THREE.DoubleSide,
    ...Assets.pair('linen', scale),
    normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const c = (border || [0xffffff, 0xffffff, 0xffffff]).map((x) => new THREE.Color(x));
  m.defines = { USE_EDGE: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uB: { value: c }, uBW: { value: border ? borderWidth : 0 }, uDirt: { value: dirt } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 uv1;\nvarying float vEdge; varying vec3 vBind; varying vec2 vRaw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = uv1.x; vBind = position; vRaw = uv;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uB[3]; uniform float uBW, uDirt; varying float vEdge; varying vec3 vBind; varying vec2 vRaw;' +
          NOISE +
          `
        // soft creases that run with the hang of the cloth, plus the ribs of a hand loom
        float crease(vec3 p){ float w = vn3(p*vec3(9.,5.,9.)); float a = vn3(p*vec3(30.,8.,30.) + w*3.), b = vn3(p*vec3(62.,26.,62.) + w*5.); return (1.-abs(a*2.-1.))*.68 + (1.-abs(b*2.-1.))*.32; }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float dist = length(vViewPosition), far = 1. - smoothstep(2., 7., dist), cr = .62, slub = .5; /* fine detail only where it can be seen */
        if (dist < 16.) cr = mix(crease(vBind), .62, smoothstep(10., 16., dist)); if (dist < 7.) slub = vn3(vec3(vRaw.x*900., vRaw.y*26., 1.))*.5 + vn3(vec3(vRaw.x*30., vRaw.y*800., 7.))*.5;
        diffuseColor.rgb *= .60 * (.80 + .28*cr) * (1. + (slub-.5)*.34*far);
        if (uBW > 0.0 && vEdge < uBW) {
          float e = vEdge / uBW, x = vRaw.x * 46.0;
          float dia = abs(fract(x) - .5) * 2.0;
          vec3 b = uB[0];
          if (e > .30 && e < .72) b = mix(uB[1], uB[2], step(dia, 1.0 - abs(e - .51) / .21));
          if (e > .90) b = mix(uB[1], diffuseColor.rgb, .35);
          if (e < .06) b = diffuseColor.rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, b * (.72 + .28 * diffuseColor.g), .94);
        }
        float grime = (1. - smoothstep(.0, .75, vBind.y)) * uDirt + uDirt * .35 * smoothstep(.1, .9, sin(vBind.x*31.+sin(vBind.y*23.)*2.)*sin(vBind.y*17.+vBind.z*29.));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.68,.52,.36), clamp(grime,0.,1.));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), hh = cr*.0085; vec3 gr = sign(det)*(dFdx(hh)*r1 + dFdy(hh)*r2); normal = normalize(abs(det)*normal - clamp(gr, -abs(det)*1.2, abs(det)*1.2)); }`,
      );
  };
  m.customProgramCacheKey = () => 'cloth';
  return m;
}

/** Tight coils grown as concentric shells; reads as real afro-textured hair at gameplay distance. */
export function hairMaterial(color = 0x15100d, cell = 0.0021, gray = 0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCell: { value: cell }, uGray: { value: gray } });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aShell; varying float vH; varying vec3 vRoot; varying float vDen;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vH = aShell; vRoot = position; vDen = uv.x;
        float clump = .80 + .20 * sin(position.x*230. + 2.*sin(position.y*210.)) * sin(position.z*225. + position.y*110.);
        float hLen = (1.0 - uv.y) * (.35 + .65 * uv.x) * clump;
        transformed += (normalize(objectNormal + vec3(0., .25, 0.)) ) * hLen * aShell;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uCell, uGray;` +
          NOISE +
          `varying float vH; varying vec3 vRoot; varying float vDen;
        float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }`,
      )
      .replace(
        '#include <map_fragment>',
        `
        vec3 q = vRoot / uCell + 1.1*vec3(sin(vH*17.+vRoot.y*400.), cos(vH*15.+vRoot.x*420.), sin(vH*13.+vRoot.z*410.));
        vec3 id = floor(q), f = fract(q) - .5; float r = h31(id);
        float solid = step(vH, .02);
        if (solid < .5) { if (r < vH*vH*.55 + pow(1.-vDen, 1.4)*1.02 || length(f) > mix(.95,.50,vH)) discard; }
        else if (h31(id*1.7) > vDen*1.15) discard;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40,.38,.35), (1. - smoothstep(uGray - .2, uGray + .2, r)) * step(.001, uGray));
        float coil = length(vViewPosition) < 6. ? vn3(vRoot*320.)*.6 + vn3(vRoot*760.)*.4 : .5; diffuseColor.rgb *= mix(.22, 1.5, vH) * smoothstep(.22, .78, coil) * 1.9 + .12;`,
      );
  };
  m.customProgramCacheKey = () => 'hair';
  return m;
}

export function furMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = uv.x;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vT;')
      .replace(
        '#include <map_fragment>',
        'diffuseColor.rgb = mix(vec3(.030,.015,.007), mix(vec3(.12,.052,.017), vec3(.33,.175,.065), smoothstep(.45,1.,vT)), smoothstep(.05,.6,vT));',
      );
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}

let eyeTex;
export function eyeMaterial() {
  if (!eyeTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#cbbdab';
    g.fillRect(0, 0, 256, 256);
    let r = g.createRadialGradient(128, 128, 40, 128, 128, 128);
    r.addColorStop(0, 'rgba(203,189,171,0)');
    r.addColorStop(1, 'rgba(110,56,40,.8)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    r = g.createRadialGradient(128, 128, 6, 128, 128, 42);
    r.addColorStop(0, '#5a3216');
    r.addColorStop(0.6, '#3a1d0c');
    r.addColorStop(0.88, '#1c0d06');
    r.addColorStop(1, 'rgba(28,13,6,0)');
    g.fillStyle = r;
    g.beginPath();
    g.arc(128, 128, 42, 0, 7);
    g.fill();
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * 6.283;
      g.strokeStyle = `rgba(150,92,46,${0.1 + (0.18 * ((i * 7919) % 10)) / 10})`;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 16, 128 + Math.sin(a) * 16);
      g.lineTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
      g.stroke();
    }
    g.fillStyle = '#050302';
    g.beginPath();
    g.arc(128, 128, 16, 0, 7);
    g.fill();
    eyeTex = new THREE.CanvasTexture(c);
    eyeTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshPhysicalMaterial({ map: eyeTex, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
}
export function browMaterial(name, color) {
  const m = new THREE.MeshStandardMaterial({
    map: Assets.tex(name, { repeat: false }),
    color,
    transparent: true,
    depthWrite: false,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.a = min(1., diffuseColor.a * 1.7);',
    );
  };
  m.customProgramCacheKey = () => 'brow';
  return m;
}
export const teethMaterial = () => new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.35 });
export const leatherMaterial = () =>
  new THREE.MeshStandardMaterial({ ...Assets.pair('leather', 6), color: 0x8a5c3c, roughness: 0.62, side: THREE.DoubleSide });
