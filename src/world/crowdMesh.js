import * as THREE from 'three';
import { COATS } from '../characters/horseLook.js';
import { LOOKS } from '../characters/Character.js';

/** Moments of one stride that are stored; the graphics card blends between them. */
export const FRAMES = 16;

/** Which tint of a person colours a point: the shade of the skin, the tone of the cotton, or the coat of the horse. */
const TINT = { skin: 0, cloth: 1, coat: 2 };
const CLOTHES = new Set(['tunic', 'netela', 'trousers', 'sash', 'turban']);
const TOO_SMALL_TO_SEE = new Set(['teeth', 'lashes', 'brows']);
const FAR_COARSENESS = 2.1;

/** How far apart, in metres, the points of each part may lie. */
const PERSON_DETAIL = { skin: 0.038, eyes: 0.012, turban: 0.024, fur: 0.05, hair: 0.024, beard: 0.024, whiskers: 0.024 };
const HEAD_DETAIL = 0.017;
const CLOTH_DETAIL = 0.046;
const HORSE_DETAIL = { coat: 0.047, hair: 0.075, blanket: 0.05, saddle: 0.05, straps: 0.045, bridle: 0.036, wool: 0.07 };
const HORSE_COLORS = { blanket: 0x7c1a16, saddle: 0x7a3a24, straps: 0x4c2819, bridle: 0x4c2819, wool: 0x9c1c14 };

/** One small mesh for a whole marcher. Close points of a detailed model fall together, but keep their bones and colours. */
export class CrowdMesh {
  position = [];
  normal = [];
  color = [];
  tint = [];
  bones = [];
  weights = [];
  index = [];
  skeletons = [];

  get size() {
    return this.tint.length;
  }

  /** Bones of several bodies share one list; returns where this body's bones begin. */
  addSkeleton(skeleton) {
    const start = this.skeletons.reduce((sum, { bones }) => sum + bones.length, 0);
    this.skeletons.push(skeleton);
    return start;
  }

  addPoint(position, normal, color, tint, bones, weights) {
    this.position.push(position.x, position.y, position.z);
    this.normal.push(normal.x, normal.y, normal.z);
    this.color.push(color.r, color.g, color.b);
    this.tint.push(tint);
    this.bones.push(...bones);
    this.weights.push(...weights);
    return this.size - 1;
  }

  /** `cellAt(i)` is the distance under which points fall together, `colorAt(i)` the colour of a point. */
  addSkin(mesh, { firstBone, tint, cellAt, colorAt }) {
    const { position, normal, uv, skinIndex, skinWeight, aShell } = mesh.geometry.attributes;
    const known = new Map();
    const place = new Int32Array(position.count).fill(-1);
    const point = new THREE.Vector3();
    const direction = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      if (aShell && aShell.getX(i) > 0) continue; // the outer layers of hair
      point.fromBufferAttribute(position, i);
      direction.fromBufferAttribute(normal, i);
      if (aShell) point.addScaledVector(direction, (1 - uv.getY(i)) * 0.8);
      const cell = cellAt(i);
      const key = `${Math.round(point.x / cell)},${Math.round(point.y / cell)},${Math.round(point.z / cell)}`;
      if (!known.has(key)) {
        const bones = [0, 1, 2, 3].map((k) => skinIndex.getComponent(i, k) + firstBone);
        const weights = [0, 1, 2, 3].map((k) => skinWeight.getComponent(i, k));
        known.set(key, this.addPoint(point, direction, colorAt(i), tint, bones, weights));
      }
      place[i] = known.get(key);
    }
    const corners = mesh.geometry.index;
    for (let i = 0; i < corners.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => place[corners.getX(i + k)]);
      if (a >= 0 && b >= 0 && c >= 0 && a !== b && b !== c && a !== c) this.index.push(a, b, c);
    }
  }

  /** A stiff thing that one bone carries: a rifle, a shield, a basket. */
  addLoad(geometry, color, bone, { x, y, z, tiltX = 0, tiltZ = 0 }) {
    geometry.rotateX(tiltX).rotateZ(tiltZ).translate(x, y, z);
    const { position, normal } = geometry.attributes;
    const first = this.size;
    const shade = new THREE.Color(color);
    const point = new THREE.Vector3();
    const direction = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      direction.fromBufferAttribute(normal, i);
      this.addPoint(point, direction, shade, TINT.skin, [bone, 0, 0, 0], [1, 0, 0, 0]);
    }
    for (const corner of geometry.index.array) this.index.push(corner + first);
  }

  /**
   * Bakes one stride into two small textures, so that the graphics card can move hundreds of people by itself.
   * `pose(frame)` puts the bodies into that moment and returns how far they have moved from the origin.
   */
  bake(pose) {
    const places = new Uint16Array(this.size * FRAMES * 4);
    const directions = new Uint16Array(this.size * FRAMES * 4);
    const matrix = new THREE.Matrix4();
    const part = new THREE.Vector3();
    const point = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const half = THREE.DataUtils.toHalfFloat;
    for (let frame = 0; frame < FRAMES; frame++) {
      const moved = pose(frame);
      const matrices = this.skeletons.flatMap((skeleton) => {
        skeleton.update();
        return Array.from(skeleton.boneMatrices.subarray(0, skeleton.bones.length * 16));
      });
      for (let i = 0; i < this.size; i++) {
        point.set(0, 0, 0);
        direction.set(0, 0, 0);
        let total = 0;
        for (let k = i * 4; k < i * 4 + 4; k++) {
          const weight = this.weights[k];
          if (!weight) continue;
          matrix.fromArray(matrices, this.bones[k] * 16);
          point.addScaledVector(part.fromArray(this.position, i * 3).applyMatrix4(matrix), weight);
          direction.addScaledVector(part.fromArray(this.normal, i * 3).transformDirection(matrix), weight);
          total += weight;
        }
        point.divideScalar(total || 1).sub(moved);
        direction.normalize();
        const at = (frame * this.size + i) * 4;
        places.set([half(point.x), half(point.y), half(point.z), half(1)], at);
        directions.set([half(direction.x), half(direction.y), half(direction.z), 0], at);
      }
    }
    return { places: this.texture(places), directions: this.texture(directions) };
  }

  texture(data) {
    const texture = new THREE.DataTexture(data, this.size, FRAMES, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.needsUpdate = true;
    return texture;
  }
}

/** Adds a dressed character. Returns the numbers of the bones that can carry something. */
export function addPerson(crowd, person, isFar) {
  const firstBone = crowd.addSkeleton(person.skel);
  const boneNumber = (name) => person.skel.bones.indexOf(person.bones[name]);
  const head = boneNumber('Head');
  const coarseness = isFar ? FAR_COARSENESS : 1;
  person.model.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || TOO_SMALL_TO_SEE.has(mesh.name) || (isFar && mesh.name === 'eyes')) return;
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    const isHead = (i) => skinIndex.getX(i) === head && skinWeight.getX(i) > 0.5;
    const detail = PERSON_DETAIL[mesh.name] ?? CLOTH_DETAIL;
    crowd.addSkin(mesh, {
      firstBone,
      tint: CLOTHES.has(mesh.name) ? TINT.cloth : TINT.skin,
      cellAt: (i) => coarseness * (mesh.name === 'skin' && isHead(i) ? HEAD_DETAIL : detail),
      colorAt: personColors(mesh, LOOKS[person.kind]),
    });
  });
  return { head: firstBone + head, back: firstBone + boneNumber('spine_03') };
}

function personColors(mesh, look) {
  const plain = (color) => () => color;
  if (mesh.name === 'skin') return skinColors(mesh);
  if (mesh.name === 'eyes') return plain(new THREE.Color(0x1b100a));
  if (mesh.name === 'belt') return plain(new THREE.Color(0x4a2c1a));
  if (mesh.name === 'brass') return plain(new THREE.Color(0xb98d3a));
  if (mesh.name === 'boots') return plain(new THREE.Color(look.boots));
  if (mesh.name === 'fur') {
    const [dark, light] = [new THREE.Color(0x3a2110), new THREE.Color(0x8d6030)];
    return (i) => (i % 5 < 2 ? dark : light);
  }
  if (mesh.geometry.attributes.aShell) return plain(new THREE.Color(look[mesh.name][0]));
  if (!look[mesh.name]) throw new Error(`No colour for ${mesh.name}`);
  const color = new THREE.Color(look[mesh.name].color);
  return plain(CLOTHES.has(mesh.name) ? color.multiplyScalar(0.95) : color);
}

/** Reads the painted skin, because the small mesh has colours only at its points. */
function skinColors(mesh) {
  const SIZE = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(mesh.material.map.image, 0, 0, SIZE, SIZE);
  const pixels = pen.getImageData(0, 0, SIZE, SIZE).data;
  const { uv } = mesh.geometry.attributes;
  const color = new THREE.Color();
  const pixel = (share) => Math.min(SIZE - 1, Math.floor(share * SIZE));
  return (i) => {
    const at = (pixel(uv.getY(i)) * SIZE + pixel(uv.getX(i))) * 4;
    color.setRGB(pixels[at] / 255, pixels[at + 1] / 255, pixels[at + 2] / 255, THREE.SRGBColorSpace);
    return color.multiply(mesh.material.color).multiplyScalar(1.35);
  };
}

/** Adds a saddled horse. */
export function addHorse(crowd, model, isFar) {
  const coarseness = isFar ? FAR_COARSENESS : 1;
  const firstBones = new Map();
  model.traverse((mesh) => {
    const detail = HORSE_DETAIL[mesh.name];
    if (!mesh.isSkinnedMesh || !detail) return;
    if (!firstBones.has(mesh.skeleton)) firstBones.set(mesh.skeleton, crowd.addSkeleton(mesh.skeleton));
    const color = new THREE.Color(HORSE_COLORS[mesh.name] ?? COATS.bay.hair[1]);
    crowd.addSkin(mesh, {
      firstBone: firstBones.get(mesh.skeleton),
      tint: mesh.name === 'coat' ? TINT.coat : TINT.skin,
      cellAt: () => detail * coarseness,
      colorAt: mesh.name === 'coat' ? coatColors(mesh) : () => color,
    });
  });
}

/** The mesh stores where the coat is dark, where the skin is bare and where the hooves begin. */
function coatColors(mesh) {
  const { color: masks, position } = mesh.geometry.attributes;
  const { body, top, points, skin } = Object.fromEntries(Object.entries(COATS.bay).map(([part, value]) => [part, new THREE.Color(value)]));
  const color = new THREE.Color();
  return (i) => {
    const overBack = THREE.MathUtils.smoothstep(position.getY(i), 1.16, 1.4) * 0.6;
    color.copy(body).lerp(top, overBack).lerp(points, masks.getX(i));
    return color.lerp(skin, Math.max(masks.getY(i), masks.getZ(i)));
  };
}

/** One instanced mesh for up to `limit` people who share a body and a movement. `pose` is described at `bake`. */
export function createCrowd(parent, crowd, pose, limit) {
  const geometry = new THREE.BufferGeometry();
  const perPoint = (name, values, count) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, count));
  perPoint('position', crowd.position, 3);
  perPoint('normal', crowd.normal, 3);
  perPoint('color', crowd.color, 3);
  perPoint('aTint', crowd.tint, 1);
  perPoint('aPoint', [...crowd.tint.keys()], 1);
  geometry.setIndex(crowd.index);
  const perPerson = (name, count) => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(limit * count), count);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const stride = perPerson('aStride', 2);
  const tone = perPerson('aTone', 3);
  const coat = perPerson('aCoat', 3);

  const baked = crowd.bake(pose);
  const mesh = new THREE.InstancedMesh(geometry, crowdMaterial(baked), limit);
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(mesh);
  return { mesh, limit, stride, tone, coat, baked };
}

/** Moves every person by the baked stride, and gives each their own skin, cotton and horse. */
function crowdMaterial({ places, directions }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tPlaces = { value: places };
    shader.uniforms.tDirections = { value: directions };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2D tPlaces, tDirections;
        attribute float aPoint, aTint;
        attribute vec2 aStride; // moment of the stride, shade of the skin
        attribute vec3 aTone, aCoat;
        vec3 baked(sampler2D frames) {
          float moment = fract(aStride.x) * ${FRAMES}.;
          int from = int(moment), to = (from + 1) % ${FRAMES};
          return mix(texelFetch(frames, ivec2(int(aPoint), from), 0).xyz, texelFetch(frames, ivec2(int(aPoint), to), 0).xyz, fract(moment));
        }`,
      )
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.rgb *= aTint > 1.5 ? aCoat : mix(vec3(aStride.y), aTone, aTint);',
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = baked(tDirections);')
      .replace('#include <begin_vertex>', 'vec3 transformed = baked(tPlaces);');
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
    );
  };
  return material;
}
