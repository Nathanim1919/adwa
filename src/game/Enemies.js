import { hold, sabre, headwear, helmet, rifle, Trail } from '../characters/gear.js';
import { wearItalianKit } from '../characters/italianKit.js';
import { armRifle } from './Riflemen.js';

/** Eritrean askari in Italian service: white uniform, coloured sash, red tarbush. */
export async function askari(g, key, x, z, { sash = 0x9c2a22, hp = 85, skill = 0.42, gun = false, yaw = 0 } = {}) {
  const n = await g.recruit(key, {
    kind: 'youth',
    name: 'Askari',
    title: 'Colonial battalion',
    x,
    z,
    yaw,
    idle: 'idle',
    skill,
    hp,
    scale: 1.02,
    mood: { browDown: 0.6 },
    tint: { tunic: 0xf0e6cc, trousers: 0xe6dabd, sash },
  });
  n.ch.model.traverse((o) => {
    if (['netela', 'hair'].includes(o.name)) {
      o.visible = false;
      o.name = 'worn-' + o.name;
    }
  });
  headwear(n.ch);
  n.trail = new Trail(g.scene);
  n.isEnemy = true;
  if (gun) return armRifle(n);
  const w = n.ch.attach('spine_03', rifle());
  w.position.fromArray(n.ch.meta.chest);
  n.weapon = hold(n.ch, sabre());
  return n;
}
let made = 0;
const SKIN = [
  [0.9, 0.74, 0.62],
  [0.8, 0.63, 0.5],
  [0.95, 0.8, 0.69],
  [0.74, 0.57, 0.45],
];
/** Italian infantryman with a rifle. `late` gives the grey-green cloth of the 1930s. */
export async function soldato(g, key, x, z, { hp = 80, skill = 0.5, late = false, yaw = 0, range = 13 } = {}) {
  const n = await g.recruit(key, {
    kind: 'soldato',
    name: 'Italian soldier',
    title: 'Royal Italian Army',
    x,
    z,
    yaw,
    idle: 'idle',
    skill,
    hp,
    scale: 1.03 + (made % 4) * 0.02,
    mood: { browDown: 0.5 },
    tint: { skin: SKIN[made++ % 4], ...(late ? { tunic: 0x9d9a72, trousers: 0x8c8963 } : {}) },
  });
  helmet(n.ch);
  if (!late) wearItalianKit(n.ch, { bersagliere: made % 3 === 0 });
  n.trail = new Trail(g.scene);
  n.isEnemy = true;
  return armRifle(n, { range });
}
/** An officer with a sabre: guards well, answers fast, and duels only Belay. */
export async function capitano(g, key, x, z, { hp = 430, skill = 0.86, late = false, yaw = 0, name = 'Italian captain' } = {}) {
  const n = await g.recruit(key, {
    kind: 'capitano',
    name,
    title: 'Officer of the Royal Army',
    x,
    z,
    yaw,
    idle: 'armsFolded',
    skill,
    hp,
    mood: { browDown: 0.7 },
    tint: late ? { tunic: 0xa8a47c, trousers: 0x949068 } : undefined,
  });
  helmet(n.ch, true);
  n.weapon = hold(n.ch, sabre());
  n.trail = new Trail(g.scene);
  n.isEnemy = true;
  n.tempo = 1.1;
  n.duelist = true;
  return n;
}
