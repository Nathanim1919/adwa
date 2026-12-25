import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const BASE = import.meta.env.BASE_URL + 'assets/';

/** Loads and caches every external file; reports progress for the loading screen. */
class AssetStore {
  constructor() {
    this.manager = new THREE.LoadingManager();
    this.textures = new THREE.TextureLoader(this.manager);
    this.gltf = new GLTFLoader(this.manager);
    this.cache = new Map();
    this.anisotropy = 4;
  }
  tex(name, { srgb = true, repeat = true } = {}) {
    const key = name + srgb;
    if (!this.cache.has(key)) {
      const t = this.textures.load(`${BASE}textures/${name}.webp`);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.flipY = repeat; // non-tiling maps use glTF UV orientation
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = this.anisotropy;
      this.cache.set(key, t);
    }
    return this.cache.get(key);
  }
  /** Diffuse + normal pair, with an independent repeat. */
  pair(name, rx = 1, ry = rx) {
    const map = this.tex(name).clone(),
      normalMap = this.tex(name + '_n', { srgb: false }).clone();
    map.repeat.set(rx, ry);
    normalMap.repeat.set(rx, ry);
    return { map, normalMap };
  }
  model(name) {
    if (!this.cache.has('m:' + name)) this.cache.set('m:' + name, this.gltf.loadAsync(`${BASE}models/${name}.glb`));
    return this.cache.get('m:' + name);
  }
  hdr() {
    return new HDRLoader(this.manager).loadAsync(`${BASE}sky/sky.hdr`);
  }
  sky() {
    return this.textures.loadAsync(`${BASE}sky/sky.webp`);
  }
}
export const Assets = new AssetStore();
