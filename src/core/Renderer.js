import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export const QUALITY = {
  low: {
    label: 'Low',
    pixel: 0.8,
    msaa: 0,
    bloom: false,
    shadowSize: 1024,
    shadowRange: 24,
    grass: 170,
    blades: 6,
    grassRange: 30,
    leaf: 0.6,
    rocks: 45,
    shrubs: 30,
  },
  medium: {
    label: 'Medium',
    pixel: 1,
    msaa: 2,
    bloom: true,
    shadowSize: 2048,
    shadowRange: 30,
    grass: 430,
    blades: 8,
    grassRange: 44,
    leaf: 0.85,
    rocks: 75,
    shrubs: 60,
  },
  high: {
    label: 'High',
    pixel: 1,
    msaa: 4,
    bloom: true,
    shadowSize: 4096,
    shadowRange: 46,
    grass: 640,
    blades: 10,
    grassRange: 58,
    leaf: 1,
    rocks: 90,
    shrubs: 90,
  },
  ultra: {
    label: 'Ultra',
    pixel: 1.5,
    msaa: 4,
    bloom: true,
    shadowSize: 4096,
    shadowRange: 52,
    grass: 800,
    blades: 11,
    grassRange: 58,
    leaf: 1.2,
    rocks: 110,
    shrubs: 110,
  },
};
const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    uSun: { value: new THREE.Vector3(0.5, 0.5, 0) },
    uT: { value: 0 },
    uHurt: { value: 0 },
    uFade: { value: 1 },
    uExp: { value: 1.08 },
    uWarm: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uSun; uniform float uT,uHurt,uFade,uExp,uWarm; uniform vec2 uRes; varying vec2 vUv;
    vec3 aces(vec3 v){ v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, b=v*(.983729*v+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 px = 1./uRes; vec3 n = texture2D(tDiffuse, vUv+vec2(px.x,0.)).rgb + texture2D(tDiffuse, vUv-vec2(px.x,0.)).rgb + texture2D(tDiffuse, vUv+vec2(0.,px.y)).rgb + texture2D(tDiffuse, vUv-vec2(0.,px.y)).rgb; c = max(c + clamp(c - n*.25, -.12, .12)*.45, 0.);
      if (uSun.z > .01) { vec2 d = (uSun.xy - vUv) / 8.; float j = fract(sin(dot(vUv, vec2(12.9898,78.233)))*43758.5); vec3 r = vec3(0.); for (int i=0;i<8;i++) { vec2 p = vUv + d*(float(i)+j)*.85; vec3 s = min(texture2D(tDiffuse, p).rgb, vec3(4.)); float l = dot(s, vec3(.333)); r += s*smoothstep(1.0,2.6,l)*(1.-float(i)/8.); } c += r/8.*uSun.z*vec3(1.,.78,.5); }
      c *= uExp; c = mix(c, c*vec3(1.13,.97,.78), uWarm); c = aces(c*1.12);
      c = pow(c, vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), .22);
      float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.07); c = mix(c*vec3(.97,.99,1.05), c*vec3(1.035,1.0,.94), smoothstep(.1,.75,l));
      vec2 q = vUv-.5; float v = dot(q,q); c *= 1. - v*.42; c = mix(c, vec3(.42,.03,.01), uHurt*smoothstep(.08,.55,v)*.8);
      c += (fract(sin(dot(vUv*uRes + uT, vec2(12.9898,78.233)))*43758.5)-.5)*.016; gl_FragColor = vec4(c*uFade, 1.); }`,
};
export class Renderer {
  constructor(canvas, q) {
    this.q = q;
    const r = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    this.scale = Math.min(q.pixel, window.devicePixelRatio * Math.min(1, q.pixel));
    this.avg = 16;
    this.hold = 3000;
    this.shed = 0;
    this.n = 0;
  }
  setup(scene, camera) {
    this.camera = camera;
    const w = innerWidth,
      h = innerHeight;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa });
    this.composer = new EffectComposer(this.gl, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    if (this.q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.2, 0.55, 1.15);
      const b = this.bloom,
        size = b.setSize.bind(b);
      b.setSize = (x, y) => size(x / 2, y / 2);
      /* quarter-resolution start: soft glow only */ this.composer.addPass(b);
    }
    this.grade = new ShaderPass(Grade);
    this.composer.addPass(this.grade);
    this.u = this.grade.uniforms;
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.gl.setPixelRatio(this.scale);
    this.gl.setSize(w, h, false);
    this.composer.setPixelRatio(this.scale);
    this.composer.setSize(w, h);
    this.u.uRes.value.set(w * this.scale, h * this.scale);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  /** Dynamic resolution: trade pixels for a steady frame rate on weaker GPUs. */
  adapt(ms) {
    this.avg += (Math.min(ms, 100) - this.avg) * 0.04;
    this.hold -= ms;
    if (this.hold > 0 || document.hidden) return;
    const lo = this.q.pixel * 0.55;
    if (this.avg > 30 && this.scale <= lo && this.shed < 2) {
      this.shed++;
      if (this.shed === 1 && this.bloom) this.bloom.enabled = false;
      if (this.shed === 2) this.gl.shadowMap.autoUpdate = false;
      this.hold = 4000;
    } else if (this.avg > 25 && this.scale > lo) {
      this.scale = Math.max(lo, this.scale * 0.88);
      this.resize();
      this.hold = 2200;
    } else if (this.avg < 14 && this.scale < this.q.pixel) {
      this.scale = Math.min(this.q.pixel, this.scale * 1.07);
      this.resize();
      this.hold = 5000;
    }
  }
  render(dt, sunDir) {
    const p = sunDir.clone().multiplyScalar(500).add(this.camera.position).project(this.camera),
      f = this.camera.getWorldDirection(new THREE.Vector3()).dot(sunDir);
    this.u.uSun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, this.q.bloom ? Math.max(0, f - 0.25) * 0.55 : 0);
    this.u.uT.value = (this.u.uT.value + dt) % 10;
    this.gl.info.reset();
    if (this.shed > 1) this.gl.shadowMap.needsUpdate = (this.n++ & 1) === 0;
    this.composer.render(dt);
  }
}
