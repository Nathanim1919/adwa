import * as THREE from 'three';
import { Assets } from '../core/Assets.js';

/** Sun azimuth matches the sky photograph; elevation is lowered a little for longer, warmer shadows. */
export const SUN_DIR = new THREE.Vector3(Math.cos(0.595) * Math.cos(0.62), Math.sin(0.62), Math.sin(0.595) * Math.cos(0.62)).normalize();
const v = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;

/** The sun glows through the haze only by day. In the dark the haze itself is dark, which is how the shaders know the hour. */
const DAYLIGHT_IN = (haze) => `smoothstep(.015, .16, dot(${haze}, vec3(.333)))`;

/** Replaces three's fog with height haze that glows toward the sun. Must run before materials compile. */
export function installFog() {
  const S = THREE.ShaderChunk;
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif';
  S.fog_vertex = '#ifdef USE_FOG\n vFogRay = (inverse(viewMatrix) * mvPosition).xyz - cameraPosition;\n#endif';
  S.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogRay; uniform float fogDensity;\n#endif';
  S.fog_fragment = `#ifdef USE_FOG
    { float d = length(vFogRay); vec3 dir = vFogRay / max(d, .001); float s = pow(max(dot(dir, ${v(SUN_DIR.toArray())}), 0.), 5.);
      float y0 = cameraPosition.y, fall = .012; float hy = dir.y * d; float od = d * fogDensity * exp(-max(y0,0.)*fall) * (abs(hy) > .01 ? (1. - exp(-hy*fall)) / (hy*fall) : 1.);
      float f = 1. - exp(-max(od, 0.)); f *= .97;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, vec3(1.0,.74,.44)*1.05, s*.65*${DAYLIGHT_IN('fogColor')}), f); }
  #endif`;
}

export class Atmosphere {
  static async create(scene, renderer, q) {
    const [hdr, sky] = await Promise.all([Assets.hdr(), Assets.sky()]);
    return new Atmosphere(scene, renderer, q, hdr, sky);
  }
  constructor(scene, renderer, q, hdr, sky) {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(hdr).texture;
    scene.environmentIntensity = 0.55;
    hdr.dispose();
    pm.dispose();
    scene.fog = new THREE.FogExp2(0xa3b0bd, 0.00078);
    sky.colorSpace = THREE.SRGBColorSpace;
    sky.wrapS = THREE.RepeatWrapping;
    sky.generateMipmaps = false;
    sky.minFilter = THREE.LinearFilter;
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        fog: false,
        uniforms: { t: { value: sky }, uFog: { value: scene.fog.color }, uDrift: { value: 0 }, uNight: { value: 0 } },
        vertexShader:
          'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.); gl_Position = p.xyww; }',
        fragmentShader: `uniform sampler2D t; uniform vec3 uFog; uniform float uNight; varying vec3 d;
        float star(vec3 n){ vec3 g = n*170., i = floor(g); float h = fract(sin(dot(i, vec3(127.1,311.7,74.7)))*43758.5453); return step(.993, h) * smoothstep(.5, .1, length(g - i - .5)) * (.4 + .6*fract(h*917.)); }
        void main(){ vec3 n = normalize(d); float u = atan(n.z, n.x)*.15915494+.5, w = .5 - asin(clamp(n.y,-1.,1.))*.31830989;
          vec3 c = texture2D(t, vec2(u, 1. - clamp(w/.5625, 0., .99))).rgb; c = pow(c, vec3(.95))*1.12; c = mix(c, c*vec3(1.10,1.0,.86), .8);
          float s = max(dot(n, ${v(SUN_DIR.toArray())}), 0.); float day = ${DAYLIGHT_IN('uFog')}; vec3 hz = mix(uFog*1.06, vec3(1.,.74,.44)*1.05, pow(s,5.)*.65*day);
          float cloud = smoothstep(.25, .8, c.r); c = mix(c, c*vec3(.016,.028,.062) + star(n)*(1. - cloud)*vec3(1.6,1.9,2.4), uNight);
          c = mix(c, hz, exp(-max(n.y,0.)*7.5)*.97); c += vec3(1.,.72,.40)*(pow(s,900.)*6. + pow(s,60.)*.28 + pow(s,8.)*.10)*day;
          gl_FragColor = vec4(c, 1.); }`,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;
    scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xffdcae, 4.3);
    const c = this.sun.shadow.camera,
      e = q.shadowRange;
    Object.assign(c, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 190 });
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(q.shadowSize);
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.035;
    this.texel = (2 * e) / q.shadowSize;
    scene.add(this.sun, this.sun.target);
    this.bounce = new THREE.HemisphereLight(0xc4d4e8, 0xb08250, 0.95);
    scene.add(this.bounce);
    this.R = new THREE.Matrix4().lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    this.Ri = this.R.clone().invert();
  }
  update(focus) {
    // snap the shadow frustum to texels so shadow edges do not crawl
    const p = focus.clone().applyMatrix4(this.Ri);
    p.x = Math.round(p.x / this.texel) * this.texel;
    p.y = Math.round(p.y / this.texel) * this.texel;
    p.applyMatrix4(this.R);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(SUN_DIR, 95);
  }
}
