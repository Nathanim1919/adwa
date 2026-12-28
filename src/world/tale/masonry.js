import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Assets } from '../../core/Assets.js';
import { NOISE } from '../../characters/materials.js';

/** Average brightness of each texture. Dividing by it leaves only the grain, so that `color` alone decides the colour. */
const BRIGHTNESS = { plaster: 0.105, rock: 0.154, ground: 0.196, soil: 0.07, drystone: 0.071, planks: 0.061, bark: 0.099 };

/**
 * Stone that has stood in the rain: dark streaks run down it, and lichen grows in patches.
 * `streaks` and `lichen` go from 0 to 1. `lichenFrom` is the height, in metres, above which lichen is at home.
 */
export function weatheredStone({
  texture = 'rock',
  color,
  streaks = 0.5,
  stain = 0x4a3a34,
  lichen = 0,
  lichenColor = 0xc9a227,
  lichenFrom = -100,
  vertexColors = false,
}) {
  const material = new THREE.MeshStandardMaterial({ ...Assets.pair(texture), color, roughness: 0.95, vertexColors });
  const uniforms = {
    uStain: { value: new THREE.Color(stain) },
    uLichen: { value: new THREE.Color(lichenColor) },
    uGrain: { value: 1 / BRIGHTNESS[texture] },
    uWeather: { value: new THREE.Vector3(streaks, lichen, lichenFrom) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRock;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vRock; uniform vec3 uStain, uLichen, uWeather; uniform float uGrain;${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec4 grain = texture2D(map, vMapUv);
        diffuseColor.rgb *= mix(vec3(dot(grain.rgb, vec3(.333))), grain.rgb, .12) * uGrain;
        float upright = 1. - .85 * abs(normalize(cross(dFdx(vRock), dFdy(vRock))).y); // rain runs down walls only
        vec3 at = vRock + 60.; // the noise is mirrored around zero
        float broad = vn3(at * .45);
        float fine = vn3(at * 5.);
        diffuseColor.rgb *= .8 + .4 * broad;
        float run = vn3(vec3(at.x * 2.6, at.y * .16, at.z * 2.6)) * .7 + fine * .3;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uStain * 2., smoothstep(.42, .78, run) * uWeather.x * upright);
        float patches = vn3(vec3(at.x * 2.1, at.y * .7, at.z * 2.1) + 9.) * .55 + vn3(at * vec3(6., 2.5, 6.)) * .3 + fine * .15;
        float home = smoothstep(uWeather.z, uWeather.z + 5., vRock.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLichen * (.55 + .7 * fine), smoothstep(.53, .66, patches) * uWeather.y * home);`,
      );
  };
  material.customProgramCacheKey = () => 'weatheredStone';
  return material;
}

/** Lays a texture on any shape by its position in space, so that every block of a building shows stone of one size. */
export function mapBySize(source, metresPerTile = 2) {
  const geometry = source.index ? source.toNonIndexed() : source;
  const { position } = geometry.attributes;
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    const [u, v] = ny > nx && ny > nz ? [x, z] : nx > nz ? [z, y] : [x, y];
    uv.set([u / metresPerTile, v / metresPerTile], i * 2);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Collects many carved blocks, sorted by material, and joins them into one mesh for each. */
export class Mason {
  constructor() {
    this.blocks = new Map();
    this.frame = new THREE.Matrix4();
  }

  /** The following blocks are measured from this point, facing `yaw`: x to the side, y up, z out of the wall. */
  face(x, z, yaw, y = 0) {
    this.frame.makeRotationY(yaw).setPosition(x, y, z);
    return this;
  }

  add(material, geometry) {
    const block = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(block.attributes)) if (name !== 'position') block.deleteAttribute(name);
    block.applyMatrix4(this.frame);
    if (!this.blocks.has(material)) this.blocks.set(material, []);
    this.blocks.get(material).push(block);
    return this;
  }

  /** A block standing on height `y`, centred on x; `z` is where its back begins. */
  box(material, width, height, depth, x, y, z = 0) {
    return this.add(material, new THREE.BoxGeometry(width, height, depth).translate(x, y + height / 2, z + depth / 2));
  }

  /** An outline cut out of a slab of stone. */
  slab(material, shape, depth, z = 0) {
    return this.add(material, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z));
  }

  /** `shapeWall(point)` may move every point, for walls that lean or narrow. */
  build(materials, { metresPerTile = 2, shapeWall } = {}) {
    const group = new THREE.Group();
    const point = new THREE.Vector3();
    for (const [name, blocks] of this.blocks) {
      const joined = mergeGeometries(blocks);
      const { position } = joined.attributes;
      if (shapeWall)
        for (let i = 0; i < position.count; i++) {
          shapeWall(point.fromBufferAttribute(position, i));
          position.setXYZ(i, point.x, point.y, point.z);
        }
      const mesh = new THREE.Mesh(mapBySize(joined, metresPerTile), materials[name]);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
