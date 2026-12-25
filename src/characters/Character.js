import * as THREE from 'three';
import { deinterleaveAttribute } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Assets } from '../core/Assets.js';
import * as M from './materials.js';
import { strandMaterial } from './strands.js';

const JANO = [0x8e1b16, 0xc99a2e, 0x1f5a34]; // deep red band with gold and green: woven tibeb
/** Wardrobe per body. Values are art direction only; shapes come from the GLB. */
export const LOOKS = {
  boy: {
    skin: ['skin_young', [1.66, 1.78, 1.86]],
    tunic: { color: 0xe8dcc2, dirt: 0.45 },
    trousers: { color: 0xd8c9aa, dirt: 0.7 },
    sash: { color: 0x7d2f1f, scale: 14 },
    netela: { color: 0xf6f0e2, border: JANO, borderWidth: 0.03, dirt: 0.12 },
    hair: [0x17110d, 0],
  },
  warrior: {
    skin: ['skin_old', [1.02, 1.32, 1.62]],
    tunic: { color: 0xe2d6bd, dirt: 0.4 },
    trousers: { color: 0xd5c8aa, dirt: 0.6 },
    sash: { color: 0x6b1a14, scale: 14 },
    netela: { color: 0xefe6d2, border: [0x8a1713, 0x8a1713, 0xb98a2a], borderWidth: 0.05, dirt: 0.2 },
    beard: [0x120d0a, 0.06],
  },
  youth: {
    skin: ['skin_young', [1.42, 1.52, 1.6]],
    tunic: { color: 0xddd0b2, dirt: 0.6 },
    trousers: { color: 0xc9b993, dirt: 0.9 },
    sash: { color: 0x3a4a34, scale: 14 },
    netela: { color: 0xeee4cd, border: [0x24452f, 0xb58a2e, 0x7d1c17], borderWidth: 0.026, dirt: 0.35 },
    hair: [0x14100c, 0],
    beard: [0x14100c, 0],
  },
  elder: {
    skin: ['skin_old', [1.22, 1.62, 2.1]],
    tunic: { color: 0xeee5d0, dirt: 0.2 },
    trousers: { color: 0xe2d6bd, dirt: 0.4 },
    sash: { color: 0xc9b88f, scale: 14 },
    netela: { color: 0xf4edde, border: [0xd8c9a4, 0x8e1b16, 0xd8c9a4], borderWidth: 0.03, dirt: 0.1 },
    turban: { color: 0xf3ecdc, dirt: 0 },
    beard: [0x6b6259, 0.6],
  },
  woman: {
    skin: ['skin_woman', [1.5, 1.88, 1.9]],
    tunic: { color: 0xf1e8d5, border: [0x9a2018, 0xc99a2e, 0x24603a], borderWidth: 0.024, dirt: 0.2 },
    turban: { color: 0x8a2c20, dirt: 0 },
    sash: { color: 0xa6331f, scale: 14 },
    netela: { color: 0xf8f2e4, border: [0x9a2018, 0xc99a2e, 0x24603a], borderWidth: 0.035, dirt: 0.08 },
    hair: [0x120d0a, 0],
  },
  fighter: {
    skin: ['skin_old', [1.14, 1.5, 1.86]],
    tunic: { color: 0xd8c39a, dirt: 0.8 },
    trousers: { color: 0xcdb78c, dirt: 1 },
    sash: { color: 0x6e3a22, scale: 14 },
    netela: { color: 0xe6d8b8, border: [0x7d1c17, 0xb58a2e, 0x24452f], borderWidth: 0.022, dirt: 0.6 },
    turban: { color: 0xeadfc4, dirt: 0.15 },
    beard: [0x120d0a, 0.1],
  },
  guard: {
    skin: ['skin_old', [0.94, 1.22, 1.5]],
    tunic: { color: 0xb9a57c, dirt: 0.8 },
    trousers: { color: 0xc2ad84, dirt: 1 },
    sash: { color: 0x7a2a1c, scale: 14 },
    netela: { color: 0xdccba6, border: [0x24452f, 0xb58a2e, 0x24452f], borderWidth: 0.02, dirt: 0.7 },
    hair: [0x15100d, 0.05],
    beard: [0x15100d, 0.05],
  },
  // the Emperor and the Empress wear other people's bodies; royals.js dresses them
  menelik: {
    skin: ['skin_old', [1.28, 1.56, 1.8]],
    tunic: { color: 0x7a1218, border: [0xc8922c, 0x7a1218, 0xe3b955], borderWidth: 0.05, dirt: 0 },
    trousers: { color: 0xe9e2d2, dirt: 0.1 },
    sash: { color: 0x7a1218, scale: 14 },
    netela: { color: 0xf4edde, dirt: 0 },
    turban: { color: 0xf3ecdc, dirt: 0 },
    whiskers: { dark: 0x1b1714, middle: 0x5a534c, light: 0xb3aba0, strandsPerCard: 5 },
    brows: 0x2a221d,
  },
  tewodros: {
    skin: ['skin_old', [1.3, 1.62, 1.9]],
    tunic: { color: 0xf1e9d8, dirt: 0.15 },
    trousers: { color: 0xe9e2d2, dirt: 0.25 },
    sash: { color: 0xf1e9d8, scale: 14 },
    netela: { color: 0xf6f0e2, border: [0x8e1b16, 0x8e1b16, 0x8e1b16], borderWidth: 0.04, dirt: 0.05 },
    whiskers: { dark: 0x070504, middle: 0x15100d, light: 0x2c231d, strandsPerCard: 5 },
  },
  taytu: {
    skin: ['skin_woman', [1.72, 2.06, 2.0]],
    tunic: { color: 0x4a0d12, border: [0xc8922c, 0x6b3423, 0xe3b955], borderWidth: 0.05, dirt: 0 },
    turban: { color: 0xf3ecdc, dirt: 0 },
    sash: { color: 0x4a0d12, scale: 14 },
    netela: { color: 0xf8f2e4, dirt: 0 },
    hair: [0x120d0a, 0],
  },
  soldato: {
    skin: ['skin_recruit', [0.98, 0.84, 0.74]],
    tunic: { color: 0xcdb784, dirt: 0.45, scale: 14 },
    trousers: { color: 0xc0aa78, dirt: 0.8, scale: 14 },
    boots: 0x2a1a10,
    sash: { color: 0x3a2413, scale: 20 },
    hair: [0x21150d, 0],
    beard: [0x24170e, 0],
    brows: 0x23160d,
  },
  capitano: {
    skin: ['skin_italian', [0.88, 0.73, 0.62]],
    tunic: { color: 0xd9c798, dirt: 0.25, scale: 14 },
    trousers: { color: 0xcbb888, dirt: 0.5, scale: 14 },
    boots: 0x1c110a,
    sash: { color: 0x2f5fa0, scale: 16 },
    hair: [0x1a110b, 0.08],
    beard: [0x1e140d, 0.12],
    brows: 0x1c120b,
  },
  kid: {
    skin: ['skin_young', [1.6, 1.72, 1.8]],
    tunic: { color: 0xe8dcc2, dirt: 0.55 },
    trousers: { color: 0xcfbf9c, dirt: 0.8 },
    sash: { color: 0x7d2f1f, scale: 14 },
    netela: { color: 0xf3ead8, border: JANO, borderWidth: 0.026, dirt: 0.3 },
    hair: [0x17110d, 0],
  },
  girl: {
    skin: ['skin_young', [1.72, 1.84, 1.95]],
    tunic: { color: 0xf1e8d5, border: [0x9a2018, 0xc99a2e, 0x24603a], borderWidth: 0.024, dirt: 0.35 },
    trousers: { color: 0xd8c9aa, dirt: 0.5 },
    turban: { color: 0xb78a2e, dirt: 0 },
    sash: { color: 0x2f5a3c, scale: 14 },
    netela: { color: 0xf8f2e4, border: [0x9a2018, 0xc99a2e, 0x24603a], borderWidth: 0.028, dirt: 0.15 },
    hair: [0x120d0a, 0],
  },
};

function shells(mesh, count) {
  const g = mesh.geometry,
    n = g.attributes.position.count,
    out = new THREE.BufferGeometry(),
    idx = g.index.array,
    I = new Uint32Array(idx.length * count);
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const src = g.attributes[k],
      a = src.isInterleavedBufferAttribute ? deinterleaveAttribute(src) : src,
      A = new a.array.constructor(a.array.length * count);
    for (let s = 0; s < count; s++) A.set(a.array, s * a.array.length);
    out.setAttribute(k, new THREE.BufferAttribute(A, a.itemSize, a.normalized));
  }
  const sh = new Float32Array(n * count);
  for (let s = 0; s < count; s++) {
    sh.fill(s / (count - 1), s * n, (s + 1) * n);
    for (let i = 0; i < idx.length; i++) I[s * idx.length + i] = idx[i] + s * n;
  }
  out.setAttribute('aShell', new THREE.BufferAttribute(sh, 1));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  mesh.geometry = out;
}

/** The clip `kneel` goes down and gets up again; between these frames (30 each second) the knee stays on the ground. */
const KNEELING_FRAMES = [42, 114, 30];

const protos = new Map();
async function prototype(kind) {
  if (!protos.has(kind))
    protos.set(
      kind,
      (async () => {
        const look = LOOKS[kind],
          [g, anims] = await Promise.all([Assets.model(look.model || kind), Assets.model('anims')]);
        const root = clone(g.scene),
          meta = root.userData; // a copy, because two kinds may share one model
        const make = {
          skin: () => M.skinMaterial(...look.skin),
          tunic: () => M.clothMaterial(look.tunic),
          trousers: () => M.clothMaterial(look.trousers),
          sash: () => M.clothMaterial(look.sash),
          netela: () => M.clothMaterial(look.netela),
          turban: () => M.clothMaterial(look.turban),
          fur: () => M.furMaterial(),
          belt: () => M.leatherMaterial(),
          boots: () => {
            const m = M.leatherMaterial();
            m.color.set(look.boots);
            return m;
          },
          brass: () => new THREE.MeshStandardMaterial({ color: 0xb98d3a, metalness: 0.85, roughness: 0.38 }),
          eyes: () => M.eyeMaterial(),
          teeth: () => M.teethMaterial(),
          hair: () => M.hairMaterial(look.hair[0], 0.0021, look.hair[1]),
          beard: () => M.hairMaterial(look.beard[0], look.boots ? 0.001 : 0.0017, look.beard[1]),
          whiskers: () => strandMaterial(look.whiskers),
          brows: () => M.browMaterial('brows', kind === 'elder' ? 0x8a7f74 : look.brows || 0x1a120d),
          lashes: () => M.browMaterial('lashes', 0x0c0806),
        };
        root.traverse((o) => {
          if (!o.isMesh) return;
          const part = o.name;
          if (part === 'hair') shells(o, kind === 'kid' ? 7 : kind === 'girl' ? 4 : 12);
          if (part === 'beard') shells(o, 10);
          o.material = make[part]();
          o.castShadow = ['skin', 'tunic', 'turban', 'fur', 'trousers', 'boots'].includes(part);
          o.receiveShadow = true;
          o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, meta.height * 0.5, 0), meta.height * 1.1);
          if (part === 'lashes' || part === 'brows') o.renderOrder = 2;
        });
        const clips = {};
        for (const c of anims.animations) {
          const k = c.clone();
          clips[c.name] = k;
          for (const t of k.tracks) if (t.name === 'pelvis.position') t.values = t.values.map((v) => v * meta.hip);
        }
        clips.kneeling = THREE.AnimationUtils.subclip(clips.kneel, 'kneeling', ...KNEELING_FRAMES);
        return { root, meta, clips };
      })(),
    );
  return protos.get(kind);
}

/** A rigged, dressed person: animation cross-fading, layered actions and facial expression. */
/** People who are out of sight do not need their bones placed in every frame. `getWorldPosition` still finds them. */
class CharacterRoot extends THREE.Group {
  updateMatrixWorld(force) {
    if (this.visible) super.updateMatrixWorld(force);
  }
}

export class Character {
  static async create(kind, opts = {}) {
    const p = await prototype(kind);
    return new Character(kind, p, opts);
  }
  constructor(kind, proto, { tint, scale = 1 } = {}) {
    this.kind = kind;
    this.meta = proto.meta;
    this.root = new CharacterRoot();
    this.model = clone(proto.root);
    this.root.add(this.model);
    this.model.scale.setScalar(scale);
    this.height = proto.meta.height * scale;
    this.bones = {};
    this.faces = [];
    let skel = null;
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
    });
    this.model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (!skel) skel = o.skeleton;
      else o.bind(skel, o.bindMatrix);
      this.skel = skel;
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, proto.meta.height * 0.5, 0), proto.meta.height * 1.1);
      if (o.morphTargetInfluences) this.faces.push(o);
      if (tint?.[o.name]) {
        const src = o.material;
        o.material = src.clone();
        o.material.onBeforeCompile = src.onBeforeCompile;
        o.material.customProgramCacheKey = src.customProgramCacheKey;
        Array.isArray(tint[o.name]) ? o.material.color.setRGB(...tint[o.name]) : o.material.color.set(tint[o.name]);
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips = proto.clips;
    this.actions = {};
    this.current = null;
    this.oneShot = null;
    this.mood = { browDown: 0, browUp: 0, smile: 0, frown: 0, wide: 0 };
    this.face = { blink: 0, mouthOpen: 0, browDown: 0, browUp: 0, smile: 0, frown: 0, wide: 0 };
    this.talking = false;
    this.blinkT = 1 + Math.random() * 3;
    this.t = Math.random() * 10;
    this.look = null;
    this.lookW = 0;
  }
  action(name) {
    return (this.actions[name] ||= this.mixer.clipAction(this.clips[name]));
  }
  /** Looping base state. */
  play(name, fade = 0.22, speed = 1) {
    const a = this.action(name);
    a.timeScale = speed;
    if (this.current === a) return a;
    a.reset().setLoop(THREE.LoopRepeat).setEffectiveWeight(1).play();
    if (this.oneShot) a.setEffectiveWeight(0);
    else if (this.current) this.current.crossFadeTo(a, fade, false);
    this.prev = this.current;
    if (this.oneShot && this.current) this.current.stop();
    this.current = a;
    return a;
  }
  /** Full-body action that returns to the base state unless `hold`. Resolves its end through `done`. */
  once(name, { fade = 0.1, speed = 1, start = 0, end = 1, hold = false, out = 0.2, done } = {}) {
    const a = (this.actions['1:' + name + (this.flip = !this.flip)] ||= this.mixer.clipAction(this.clips[name].clone()));
    const from = this.oneShot?.a || this.current;
    a.reset().setLoop(THREE.LoopOnce);
    a.clampWhenFinished = true;
    a.timeScale = speed;
    a.time = start * a.getClip().duration;
    a.setEffectiveWeight(1).play();
    if (from && from !== a) from.crossFadeTo(a, fade, false);
    this.oneShot = { a, name, end: end * a.getClip().duration, hold, out, done };
    return a;
  }
  release(out = 0.2) {
    const s = this.oneShot;
    if (!s) return;
    this.oneShot = null;
    if (this.current) {
      this.current.enabled = true;
      this.current.setEffectiveWeight(1).play();
      s.a.crossFadeTo(this.current, out, false);
    } else s.a.fadeOut(out);
  }
  get actionTime() {
    return this.oneShot ? this.oneShot.a.time / this.oneShot.a.getClip().duration : 0;
  }
  setMood(m = {}) {
    for (const k in this.mood) this.mood[k] = m[k] || 0;
  }
  update(dt) {
    this.mixer.update(dt);
    this.t += dt;
    const s = this.oneShot;
    if (s && s.a.time >= s.end - 1e-3) {
      const d = s.done;
      if (!s.hold) this.release(s.out);
      s.done = null;
      d?.();
    }
    if (this.look) this.aimHead(dt);
    else this.lookW = Math.max(0, this.lookW - dt * 3);
    this.updateFace(dt);
  }
  aimHead(dt) {
    this.lookW = Math.min(1, this.lookW + dt * 3);
    const h = this.bones.Head;
    h.updateWorldMatrix(true, false);
    const p = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld),
      d = this.look.clone().sub(p),
      yaw = Math.atan2(d.x, d.z) - this.root.rotation.y,
      w = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const y = THREE.MathUtils.clamp(w, -1, 1) * 0.75 * this.lookW,
      x = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.5, 0.5) * 0.6 * this.lookW;
    const pq = h.parent.getWorldQuaternion(new THREE.Quaternion()),
      up = new THREE.Vector3(0, 1, 0),
      right = new THREE.Vector3(1, 0, 0).applyAxisAngle(up, this.root.rotation.y + y);
    const dq = new THREE.Quaternion().setFromAxisAngle(right, x).multiply(new THREE.Quaternion().setFromAxisAngle(up, y));
    h.quaternion.premultiply(pq.clone().invert().multiply(dq).multiply(pq));
  }
  /** Far away, drop detail nobody can see: the skin texture already has painted hair roots. */
  setDetail(near) {
    if (this.near === near) return;
    this.near = near;
    this.model.traverse((o) => {
      if (o.isMesh && ['hair', 'beard', 'brows', 'lashes', 'teeth'].includes(o.name)) o.visible = near;
    });
  }
  updateFace(dt) {
    this.blinkT -= dt;
    if (this.blinkT < -0.16) this.blinkT = 1.6 + Math.random() * 3.6;
    const f = this.face,
      k = 1 - Math.exp(-dt * 7);
    f.blink = this.blinkT < 0 ? Math.sin((-this.blinkT / 0.16) * Math.PI) : 0;
    const talk = this.talking ? Math.max(0, 0.34 * Math.sin(this.t * 13) + 0.28 * Math.sin(this.t * 8.3 + 1) + 0.22) : 0;
    f.mouthOpen += (talk - f.mouthOpen) * Math.min(1, dt * 18);
    for (const m in this.mood)
      f[m] += (this.mood[m] + (this.talking && m === 'browUp' ? 0.25 * Math.max(0, Math.sin(this.t * 2.1)) : 0) - f[m]) * k;
    for (const o of this.faces) for (const n in o.morphTargetDictionary) o.morphTargetInfluences[o.morphTargetDictionary[n]] = f[n] || 0;
  }
  /** Attach a prop to a bone using model-space offsets measured in the bind pose. */
  attach(bone, obj) {
    const g = new THREE.Group(),
      q = this.meta.bind[bone];
    if (q) g.quaternion.fromArray(q).invert();
    g.add(obj);
    this.bones[bone].add(g);
    return g;
  }
}
