import * as THREE from 'three';
import { Assets } from '../core/Assets.js';
import { NOISE } from '../characters/materials.js';

const BREATHS_PER_SECOND = 0.28;
const HEAD_PIVOT = new THREE.Vector3(0, 0.78, 0.4); // the neck, where the head turns
const HEAD_PARTS = ['head'];

/** Colours of the coat, shared by the body and the face. All positions are in the metres of lion.glb. */
const COAT = `
  vec3 coat(vec3 p) {
    float broad = vn3(p * 6.), hair = vn3(p * vec3(260., 260., 60.));
    vec3 tawny = mix(vec3(.25, .125, .046), vec3(.35, .19, .075), broad);
    tawny = mix(tawny, vec3(.26, .13, .05), smoothstep(.5, .75, p.y) * .45);                  // darker along the back
    tawny = mix(tawny, vec3(.46, .31, .165), (1. - smoothstep(.02, .2, p.y)) * .55);           // pale paws and belly
    float underMane = smoothstep(.12, .3, p.z) * smoothstep(.26, .42, p.y) * step(p.z, .66);
    tawny = mix(tawny, vec3(.10, .048, .020), underMane);
    return tawny * (.74 + .5 * hair);
  }`;

const FACE = `
  vec3 face(vec3 p, out float wet) {
    float x = abs(p.x), n = vn3(p * 40.) - .5;
    float inFace = 1. - smoothstep(.86, 1.10, length(vec2(x / .150, (p.y - .955) / .205)) + n * .16);
    inFace *= smoothstep(.60, .66, p.z);
    vec3 skin = coat(p) * 1.12;
    float muzzle = 1. - smoothstep(.75, 1.15, length(vec2(x / .085, (p.y - .855) / .060)) + n * .2);
    skin = mix(skin, vec3(.70, .56, .38), muzzle * .75);
    skin = mix(skin, vec3(.66, .50, .31), (1. - smoothstep(.016, .034, length(vec2(x - .078, (p.y - .965) * 1.6)))) * .7);  // pale under the eyes
    skin = mix(skin, vec3(.20, .105, .045), (1. - smoothstep(.0, .035, x)) * smoothstep(1.0, 1.05, p.y) * .45);
    vec2 grid = fract(vec2(x * 85., p.y * 85.)) - .5;                                          // whisker spots
    skin *= 1. - .6 * (1. - smoothstep(.12, .26, length(grid))) * step(.030, x) * step(x, .075) * step(.852, p.y) * step(p.y, .885);

    float outer = clamp(length(vec2(x, p.y - .95)) * 2.4 - .25, 0., 1.), strand = vn3(p * vec3(150., 60., 150.));
    vec3 mane = mix(vec3(.32, .155, .050), vec3(.075, .035, .015), smoothstep(.05, .75, outer + (.85 - p.y) * .9)) * (.55 + .9 * strand);
    vec3 color = mix(mane, skin, inFace);

    vec2 nose = vec2(x / .044, (p.y - .897) / .021);
    float onNose = (1. - smoothstep(.75, 1.05, length(nose))) * step(.79, p.z);
    color = mix(color, vec3(.055, .028, .022), onNose);
    float eye = length(vec2(x - .083, (p.y - .994) * 1.12)), front = step(.67, p.z);
    color = mix(color, vec3(.022, .014, .010), (1. - smoothstep(.020, .030, eye)) * front);    // dark rim
    float ball = (1. - smoothstep(.0165, .0185, eye)) * front;
    vec3 iris = mix(vec3(.80, .43, .07), vec3(.38, .16, .02), smoothstep(.006, .0165, eye));
    color = mix(color, mix(vec3(.004), iris, smoothstep(.0052, .0066, eye)), ball);
    wet = max(ball, onNose * .6);
    return color;
  }`;

/** A coat painted by position, so the lion needs no colour texture. */
function hideMaterial(isHead) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.82 });
  if (isHead) {
    material.normalMap = Assets.tex('lion_n', { srgb: false, repeat: false });
    material.aoMap = Assets.tex('lion_ao', { srgb: false, repeat: false });
    material.aoMapIntensity = 1.2;
  }
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLion;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLion = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLion;\nfloat wetness = 0.;\n${NOISE}${COAT}${isHead ? FACE : ''}`)
      .replace(
        '#include <map_fragment>',
        isHead
          ? 'diffuseColor.rgb = face(vLion, wetness) * mix(.35, 1., texture2D(aoMap, vAoMapUv).r);'
          : 'diffuseColor.rgb = coat(vLion);',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, wetness);',
      );
  };
  material.customProgramCacheKey = () => (isHead ? 'lion-head' : 'lion-body');
  return material;
}

/** uv = (shade from dark to golden, root to tip). */
function maneMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLock;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLock = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLock;').replace(
      '#include <map_fragment>',
      `
        vec3 dark = vec3(.050, .024, .012), brown = vec3(.22, .105, .038), gold = vec3(.50, .29, .11);
        vec3 lock = vLock.x < .5 ? mix(dark, brown, vLock.x * 2.) : mix(brown, gold, vLock.x * 2. - 1.);
        diffuseColor.rgb = lock * (.35 + .85 * vLock.y);`,
    );
  };
  material.customProgramCacheKey = () => 'lion-mane';
  return material;
}

/** A lion at rest: it breathes, and now and then looks from side to side. */
export class Lion {
  static async create() {
    return new Lion((await Assets.model('lion')).scene.clone());
  }

  constructor(model) {
    this.time = Math.random() * 20;
    this.group = new THREE.Group();
    this.neck = new THREE.Group();
    this.neck.position.copy(HEAD_PIVOT);
    this.body = new THREE.Group();
    this.group.add(this.body, this.neck);

    const materials = { head: hideMaterial(true), body: hideMaterial(false), mane: maneMaterial() };
    for (const mesh of [...model.children]) {
      mesh.material = materials[mesh.name];
      mesh.castShadow = mesh.receiveShadow = true;
      const turns = HEAD_PARTS.includes(mesh.name);
      if (turns) mesh.position.sub(HEAD_PIVOT);
      (turns ? this.neck : this.body).add(mesh);
    }
  }

  update(dt) {
    this.time += dt;
    const breath = Math.sin(this.time * BREATHS_PER_SECOND * Math.PI * 2);
    this.body.scale.set(1 + breath * 0.008, 1 + breath * 0.006, 1);
    this.neck.rotation.y = Math.sin(this.time * 0.31) * Math.sin(this.time * 0.13) * 0.16;
    this.neck.rotation.x = breath * 0.008;
  }
}

export const createLion = () => Lion.create();

/** The lion's head cast in gold, for the arms of a throne. */
export async function goldenLionHead(material, size) {
  const head = (await Assets.model('lion')).scene.getObjectByName('head').clone();
  head.material = material;
  const box = new THREE.Box3().setFromObject(head);
  const centre = box.getCenter(new THREE.Vector3());
  const scale = size / (box.max.y - box.min.y);
  const group = new THREE.Group();
  head.position.copy(centre).multiplyScalar(-scale);
  head.scale.setScalar(scale);
  group.add(head);
  return group;
}
