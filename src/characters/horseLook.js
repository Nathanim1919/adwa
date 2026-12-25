import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { NOISE, clothMaterial } from './materials.js';

/** Coats of the highland breeds. body/top/points/hair are colours; blaze and socks are white markings from 0 to 1. */
export const COATS = {
  bay: { body: 0x55331f, top: 0x2e1a11, points: 0x120c09, skin: 0x1d1613, hair: [0x0a0706, 0x1f140e], blaze: 0.9, socks: 1 },
  grey: { body: 0xa39c92, top: 0x77716a, points: 0x3b3836, skin: 0x2a2624, hair: [0x4b4642, 0xa9a298], blaze: 0, socks: 0, dapple: 1 },
};
/** Short glossy hair lying along the body, painted from three masks stored in the mesh: dark points, bare skin, hoof. */
export function coatMaterial(k) {
  const m = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.52,
      sheen: 0.28,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color(k.body).multiplyScalar(0.6),
      specularIntensity: 0.5,
    }),
    col = (c) => ({ value: new THREE.Color(c) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      cB: col(k.body),
      cT: col(k.top),
      cP: col(k.points),
      cS: col(k.skin),
      mk: { value: new THREE.Vector3(k.blaze, k.socks, k.dapple || 0) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 cB, cT, cP, cS, mk; varying vec3 vB; float grain; float downstep(float a, float b, float x) { return 1. - smoothstep(b, a, x); }' +
          NOISE,
      )
      .replace(
        '#include <color_fragment>',
        `
        vec3 q = vB; float n1 = vn3(q*7.), n2 = vn3(q*23.); bool leg = q.y < .75;
        grain = length(vViewPosition) < 7. ? vn3(leg ? q*vec3(520.,60.,520.) : q*vec3(420.,420.,70.)) : .5;
        vec3 co = mix(cB, cT, smoothstep(1.16, 1.40, q.y + (n1-.5)*.16) * step(q.z, .62) + .35*smoothstep(1.3,1.7,q.y)*step(.62,q.z));
        co = mix(co, cB*1.35, .5*downstep(1.0,.82,q.y+(n1-.5)*.1)*smoothstep(.70,.78,q.y));
        if (mk.z > .5) { float d = vn3(q*15.+3.); co = mix(co*.74, co*1.22, smoothstep(.35,.65,d)); }
        co = mix(co, cP, clamp(vColor.r*(.92+.3*(n2-.5)),0.,1.));
        float bl = downstep(.021,.013, abs(q.x) + .006*(n2-.5)) * smoothstep(1.0,1.03,q.z) * smoothstep(1.30,1.34,q.y) * mk.x; co = mix(co, vec3(.72,.69,.64), bl);
        float sk = downstep(.25,.225, q.y + (n1-.5)*.05) * step(q.z, 0.) * step(0., q.x) * mk.y; co = mix(co, vec3(.66,.62,.56), sk);
        co *= .74 + .52*grain; co = mix(co, cS*(.85+.4*n2), vColor.g);
        vec3 hf = mix(vec3(.050,.037,.028), vec3(.13,.10,.075), vn3(q*vec3(90.,14.,90.))) ; co = mix(co, hf, vColor.b);
        float dust = downstep(.55,.0,q.y)*.42*(.5+n1); co = mix(co, vec3(.30,.20,.12), dust); diffuseColor.rgb = co;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= .82 + .4*(1.-grain); roughnessFactor = mix(roughnessFactor, .62, vColor.g);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { float fd = smoothstep(7., 1.5, length(vViewPosition)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), hh = grain*.0011*fd; vec3 gr = sign(det)*(dFdx(hh)*r1 + dFdy(hh)*r2); normal = normalize(abs(det)*normal - clamp(gr, -abs(det)*.6, abs(det)*.6)); }`,
      );
  };
  m.customProgramCacheKey = () => 'coat';
  return m;
}
/** Mane and tail. uv = (lock tone, root to tip). */
export function furMaterial([dark, light]) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cD: { value: new THREE.Color(dark) }, cL: { value: new THREE.Color(light) } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLk = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLk; uniform vec3 cD, cL;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = mix(cD, cL, .15 + .55*vLk.x*vLk.x + .35*vLk.y) * (.55 + .5*vLk.y);');
  };
  m.customProgramCacheKey = () => 'mane';
  return m;
}
export function tackMaterials(master) {
  const fine = master?.isNpc,
    leather = (c, r = 6) => new THREE.MeshStandardMaterial({ ...Assets.pair('leather', r), color: c, roughness: 0.58 }),
    cloth = clothMaterial({ color: fine ? 0x7c1a16 : 0x8a2a1c, scale: 7, dirt: 0.15 });
  const base = cloth.onBeforeCompile;
  cloth.vertexColors = true;
  cloth.defines = { ...cloth.defines, USE_COLOR_ALPHA: '' };
  cloth.onBeforeCompile = (s) => {
    base(s);
    s.vertexShader = s.vertexShader.replace('attribute vec2 uv1;', '').replace('vEdge = uv1.x', 'vEdge = 1.');
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `{ float e = 1. - vColor.r, x = (abs(vRaw.x) > 0. ? vRaw.x + vRaw.y : 0.)*26.; float di = abs(fract(x)-.5)*2.; if (e < .92) { vec3 b = e > .62 ? vec3(.52,.30,.045) : e > .24 ? mix(vec3(.035,.13,.05), vec3(.55,.33,.05), step(di, .75-abs(e-.43)*3.2)) : vec3(.52,.30,.045); if (e > .16) diffuseColor.rgb = b*(.55+.45*cr); } }`,
    );
  };
  cloth.customProgramCacheKey = () => 'saddlecloth';
  return {
    blanket: cloth,
    saddle: leather(fine ? 0x8c3a26 : 0x9a5c3a, 4),
    straps: leather(0x6d3a26, 9),
    bridle: leather(0x6d3a26, 12),
    brass: new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 0.95, roughness: 0.3 }),
    wool: new THREE.MeshStandardMaterial({ color: 0x9c1c14, roughness: 0.95, side: THREE.DoubleSide }),
    eyes: new THREE.MeshPhysicalMaterial({ color: 0x0d0704, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
  };
}
