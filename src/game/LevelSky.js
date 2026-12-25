import * as THREE from 'three';
import { PLACES, TUKULS } from '../world/layout.js';
import { Squadron } from '../world/Planes.js';
import { Trail } from '../characters/gear.js';
import { Battle } from './Battle.js';
import { CapturedRifle } from './CapturedRifle.js';
import { wearOutfit } from '../characters/outfits.js';
import { askari, soldato, capitano } from './Enemies.js';
import { armRifle } from './Riflemen.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z),
  N = Math.PI,
  SAFE = { x: -40, z: -25 };
/**
 * Level Five, "The sky", 1936. Belay is an old man telling the children his story, as his grandfather told him.
 * We play his grandson, who carries his name. The aeroplanes belong here: there were none at Adwa in 1896.
 */
export class LevelSky extends Battle {
  async run() {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      c = g.cast,
      { elder, gebre, alemu, tariku, kebede, woman2, woman3, zewde, worku, desta, kidB } = c;
    wearOutfit(p, 'grandson');
    ui.cine(true);
    g.talking = true;
    p.control = false;
    g.input.release();
    g.audio.mode = 'calm';
    ui.card(
      '፲፱፻፳፰',
      'Level Five: The sky',
      'Forty years after Adwa. Spring 1936. Belay is a grandfather now, and Italy has come back.',
      null,
      true,
    );
    Object.assign(elder, { name: 'Ababa Belay', title: 'Your grandfather, who climbed Amba Alagi' });
    Object.assign(zewde, { name: 'Dejene', title: 'Neighbour, a patriot' });
    Object.assign(worku, { name: 'Abebe', title: 'Neighbour, a patriot' });
    Object.assign(kebede, { name: 'Kebede', title: 'Neighbour' });
    for (const n of [gebre, alemu, tariku, desta]) {
      n.hidden = true;
      n.dest = null;
      this.put(n, 200, 200, 0);
      n.hidden = true;
    }
    const [foes] = await Promise.all([
      Promise.all([
        soldato(g, 'f1', 14, -70, { late: true, skill: 0.55 }),
        soldato(g, 'f2', 18, -74, { late: true, skill: 0.55 }),
        askari(g, 'f3', 12, -76, { hp: 95, skill: 0.5 }),
        soldato(g, 'f4', 16, -79, { late: true }),
        capitano(g, 'f5', 14, -82, { late: true, hp: 320, name: 'Italian officer' }),
      ]),
      g.wait(2.6),
    ]);
    for (const f of foes) f.hidden = true;
    const sky = (this.sky = new Squadron(g, 3));
    g.systems.push(sky);
    this.put(worku, -7, -3, 0.6);
    this.put(zewde, 8, -4, -0.8);
    this.put(kebede, 7.5, 3, -1);
    this.put(woman2, -4.6, 1.6, 1);
    this.put(woman3, -3.4, 2.6, -2.2);
    zewde.idle = 'talk';
    worku.idle = 'idle';
    kebede.idle = 'idle';
    this.put(p, 1.0, 1.9, 0.9);
    p.yaw = Math.atan2(elder.pos.x - p.pos.x, elder.pos.z - p.pos.z);
    p.sync();
    zewde.backGun.visible = false;
    armRifle(zewde, { bayonet: false, range: 14 });
    zewde.skill = 0.7;
    worku.trail ||= new Trail(g.scene);
    g.rig.play({
      from: this.y(-14, 20, 7),
      to: this.y(-3, 11.5, 2.6),
      lookFrom: this.y(2, 0, 3),
      lookTo: this.y(2.6, 4, 1.1),
      time: 7,
      fov: 44,
    });
    ui.hideCard();
    await g.wait(6);
    await this.m.talk(
      elder,
      [
        [
          elder,
          '...and there on the summit I planted the flag that Desta had carried. And I wept like a child, because I was one.',
          { mood: { browUp: 0.5, frown: 0.2 } },
        ],
        [kidB, 'And then Adwa, Ababa? Tell us Adwa!', { mood: { browUp: 0.9, smile: 0.8 }, still: true }],
        [elder, 'And then Adwa. But the coffee is ready, and Adwa is a long story.', { mood: { smile: 0.8 } }],
        ['me', 'They say the Italians are back, Ababa. That they have carts of iron, and machines that fly.', { mood: { browUp: 0.7 } }],
        [elder, 'I have seen their guns, little Belay. I have never seen... Quiet. Listen.', { mood: { browDown: 0.5 } }],
      ],
      { stay: true },
    );
    ui.endSay();
    await this.raid();
    await this.grief();
    await this.revenge(foes);
    await this.end();
  }

  /** First they pass over. Then they turn round. */
  async raid() {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { elder, mother, kebede, woman2, woman3, zewde, worku, kidA, kidB, kidC } = g.cast,
      sky = this.sky,
      kids = g.children;
    p.weapon.visible = p.tail.mesh.visible = true;
    p.ch.root.visible = true;
    elder.hidden = false;
    g.audio.mode = 'silent';
    g.talking = true;
    sky.run([-34, -520], [26, 420], { h: 50, speed: 50, from: 190 });
    const track = {
      update: () => {
        const s = g.rig.shot;
        if (s?.track) {
          s.lookFrom.copy(sky.lead);
          s.lookTo.copy(sky.lead);
          if (s.low) s.lookFrom.y = s.lookTo.y = sky.lead.y * s.low;
        }
      },
    };
    g.systems.push(track);
    await g.wait(1.6);
    kids.playing = false;
    for (const n of [...kids.tag, ...kids.ganna, kids.runner])
      if (n) {
        n.dest = null;
        n.idle = 'cheer';
      }
    const eye = this.y(6.5, 8.5, 1.3);
    g.rig.play({
      from: eye,
      to: eye.clone().add(V(0.2, 0.1, 0.2)),
      lookFrom: V(-40, 52, -190),
      lookTo: V(-22, 58, -80),
      time: 5.5,
      fov: 40,
      track: 1,
    });
    await g.wait(5.6);
    await this.say(kidA || elder, 'Birds! Great iron birds!', { mood: { smile: 1, browUp: 1 } });
    elder.sitY = 0;
    elder.idle = 'idle';
    elder.ch.play('idle', 0.4);
    this.face(elder, 0.85, -0.35);
    await this.say(elder, 'Those are not birds. Belay! Take the children to the rocks by the church road. Run!', {
      mood: { browDown: 0.9, wide: 0.6 },
    });
    ui.endSay();
    for (const n of [kidA, kidB, kidC, ...kids.tag, ...kids.ganna, kids.runner])
      if (n) {
        n.sitY = 0;
        n.idle = 'idle';
        n.ch.setMood({ browUp: 1, wide: 0.8, frown: 0.6 });
      }
    /* the village scatters */ const lost = [kids.tag[0], kids.tag[1]].filter(Boolean),
      flee = (n, x, z) => {
        n.sitY = 0;
        n.pace = 4.4;
        n.walking = true;
        n.walkTo(x, z, { run: true });
      };
    let k = 0;
    for (const n of [kidA, kidB, kidC, kids.tag[2], ...kids.ganna, kids.runner])
      if (n) flee(n, SAFE.x - 2 + (k % 3) * 1.4, SAFE.z - 2 + ((k++ / 3) | 0) * 1.3);
    flee(mother, SAFE.x + 3, SAFE.z + 2);
    flee(elder, SAFE.x + 2, SAFE.z - 2);
    elder.pace = 2.6;
    flee(woman2, 1.5, -15);
    flee(kebede, 13, -18);
    flee(woman3, -16, -20);
    flee(zewde, -22, -13);
    flee(worku, 20, -4);
    for (const [i, n] of lost.entries()) {
      n.dest = null;
      this.put(n, [28, -19][i], [-22, 25][i], i);
      n.idle = 'crouchIdle';
      n.ch.setMood({ browUp: 1, frown: 1, wide: 1 });
    }
    const dead = [woman2, kebede, woman3];
    g.onBlast = (x, z, r) => {
      for (const n of dead)
        if (!n.out && Math.hypot(n.pos.x - x, n.pos.z - z) < r) {
          g.fell(n, { pos: V(x, 0, z) }, 999);
          n.dest = null;
          g.audio.scream(1 / (1 + n.distTo(p) * 0.05));
        }
      for (const n of [elder, mother, zewde, worku])
        if (Math.hypot(n.pos.x - x, n.pos.z - z) < r * 0.8) n.ch.once('hitHead', { fade: 0.06 });
    };
    /* the first bomb, seen whole: people running, the machine above them, and then nothing where they stood */
    this.put(woman2, 1.2, -3.5, N);
    woman2.dest = null;
    flee(woman2, 2.4, -17);
    this.put(kebede, 4.0, -4.5, N);
    flee(kebede, 4.6, -18);
    sky.run([22, 300], [-10, -400], {
      h: 40,
      speed: 48,
      from: 110,
      targets: [
        [2.2, -13.5, { r: 6 }],
        [6.5, -24, { r: 6 }],
      ],
    });
    g.rig.play({
      from: this.y(-2.6, -20.5, 1.1),
      to: this.y(-2.0, -21.2, 1.0),
      lookFrom: this.y(2.4, -8, 4.2),
      lookTo: this.y(2.2, -12, 2.6),
      time: 4.6,
      fov: 58,
    });
    const t1 = g.time;
    await g.until(() => woman2.out || g.time - t1 > 9);
    g.slowmo(0.35, 1.1);
    await g.wait(1.5);
    this.put(p, -1.5, 2.5, N - 0.3);
    p.ch.setMood({ browUp: 1, wide: 1, mouthOpen: 0.7, frown: 0.4 });
    this.face(p, 0.8, 0.35);
    await this.say(p, 'Tsehay! Kebede!', { mood: { browUp: 1, wide: 1, mouthOpen: 0.5, frown: 0.6 } });
    this.ignite(TUKULS[4]);
    g.rig.yaw = 0;
    this.cine(false);
    g.talking = false;
    ui.objective('Run', 'Two children are frozen with fear. Reach them, then get to the rocks.');
    g.audio.objective();
    ui.hint('Red rings show where bombs will fall. [run] and [dodge]', 7);
    g.audio.mode = 'fight';
    g.onPlayerDown = async () => {
      await g.wait(2.2);
      p.revive();
      p.invuln = 3;
    };
    const house = (i) => {
      const t = TUKULS[i];
      return [t.x + 1, t.z + 1, { r: 7, then: () => this.ignite(t) }];
    };
    let live = true;
    const wave = async (from, to, list) => {
      if (!live) return;
      await sky.run(from, to, { h: 58, speed: 50, targets: list, from: 300 });
    };
    (async () => {
      await wave([-40, -460], [20, 430], [house(8), [17, -27, {}], house(3), [9, -12, {}], [-8, -2, {}], house(6), [6, 14, {}]]);
      let n = 0;
      while (live && n++ < 6) {
        const q = [
          [p.pos.x + (Math.random() - 0.5) * 9, p.pos.z + (Math.random() - 0.5) * 9, {}],
          house(n % 2 ? 2 : 0),
          [-16 + Math.random() * 4, -20, {}],
          [Math.random() * 24 - 12, Math.random() * 24 - 12, {}],
        ];
        await wave(n % 2 ? [-40, -460] : [40, 460], n % 2 ? [20, 430] : [-20, -430], q);
      }
    })();
    for (const [i, n] of lost.entries()) {
      g.setMarker(n);
      const t0 = g.time;
      await g.until(() => p.distTo(n) < 2.3 || g.time - t0 > 60);
      n.ch.release?.(0.1);
      n.idle = 'idle';
      ui.hint(i ? 'Good. Now to the rocks!' : 'Go! Run to the rocks! One more child is by the houses', 4);
      g.audio.objective();
      flee(n, SAFE.x - 1 + i, SAFE.z + 3);
    }
    g.setMarker({ ...SAFE, h: 2.4 });
    ui.objective('To the rocks', 'Follow the church road west. Do not stop.');
    await g.until(() => Math.hypot(p.pos.x - SAFE.x, p.pos.z - SAFE.z) < 6);
    live = false;
    g.setMarker(null);
    g.onPlayerDown = null;
    if (p.out) p.revive();
    for (const n of dead)
      if (!n.out) {
        n.out = true;
        n.dest = null;
      }
    this.dead = dead;
  }
  ignite(t) {
    const g = this.g,
      y = g.terrain.height(t.x, t.z);
    if (t.lit) return;
    t.lit = true;
    g.war.burn(t.x, y + t.h, t.z, 2.2, { R: t.r + 0.7, H: t.r * 1.08 });
    g.war.burn(t.x + 1.4, y + 1.2, t.z + 1.2, 1);
    g.smoke = Math.min(0.0022, (g.smoke || 0) + 0.0006);
  }

  async grief() {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { elder, mother, kebede, woman2, woman3 } = g.cast;
    this.cine();
    g.audio.mode = 'silent';
    g.setMood(1);
    await g.wait(0.6);
    ui.card('', 'Afterwards', 'The machines turned home. It had taken nine minutes.', null, true);
    this.sky.on = false;
    this.sky.planes.forEach((q) => {
      q.visible = false;
    });
    for (const s of g.war.shells) {
      s.ring?.removeFromParent();
      s.bomb?.o.removeFromParent();
    }
    g.war.shells.length = 0;
    [4, 3, 6].forEach((i) => this.ignite(TUKULS[i]));
    g.smoke = 0.0026;
    await g.wait(3);
    const lay = (n, x, z, a) => {
      n.dest = null;
      n.walking = false;
      n.hidden = false;
      n.pos.copy(this.y(x, z, 0));
      n.yaw = a;
      n.out = true;
      n.state = 'down';
      n.ch.once('fall', { hold: true, start: 0.97, fade: 0 });
      n.ch.setMood({});
      n.sync();
    };
    lay(woman2, 1.6, -5.2, 0.6);
    lay(kebede, 6.2, -7.5, 2.2);
    lay(woman3, -4.8, -7.8, -1);
    this.put(elder, 3.4, -2.8, -2.6);
    elder.sitY = 0;
    elder.idle = 'idle';
    this.put(p, 0.7, -4.2, 2.3);
    p.posture = 'kneeling';
    p.ch.play('kneeling', 0);
    this.put(mother, -2.2, -2.4, 2.4);
    mother.ch.setMood({ browUp: 1, frown: 1 });
    g.rig.play({
      from: this.y(8, 6, 6),
      to: this.y(4.4, 0.6, 2.2),
      lookFrom: this.y(0, -16, 3),
      lookTo: this.y(1.2, -5, 0.5),
      time: 8,
      fov: 46,
    });
    ui.hideCard();
    await g.wait(6.8);
    await this.say(p, 'Tsehay? She only went back for the water jar.', { mood: { browUp: 1, frown: 1 } });
    this.face(mother, 0.95, 0.4);
    await this.say(mother, 'There were no soldiers here. Only us. They could see it was only us.', { mood: { browUp: 1, frown: 1 } });
    ui.endSay();
    /* two faces, one anger */ this.face(elder, 0.72, 0.3, 0, 6, 0.3);
    elder.ch.setMood({ browUp: 0.5, frown: 0.8 });
    await g.wait(1.8);
    elder.ch.setMood({ browDown: 1, frown: 0.8, wide: 0.3 });
    await g.wait(1.4);
    await this.say(
      elder,
      'At Amba Alagi I could see the face of the man I fought. What man is this, who kills from the sky and never looks down?',
      { mood: { browDown: 1, frown: 0.7 } },
    );
    p.posture = null;
    p.yaw = N + 0.2;
    p.sync();
    await g.wait(0.6);
    g.audio.heart = true;
    p.ch.setMood({ browUp: 0.6, frown: 1 });
    this.face(p, 0.6, 0.2, 0, 6, 0.32);
    await g.wait(1.8);
    p.ch.setMood({ browDown: 1, frown: 0.9, wide: 0.5, mouthOpen: 0.2 });
    await g.wait(1.8);
    await this.say(p, 'I want them to look at me.', { mood: { browDown: 1, frown: 0.9, wide: 0.5 } });
    this.put(elder, 1.7, -2.9, -2.4);
    p.yaw = 0.7;
    p.sync();
    g.rig.play({ from: this.y(4.2, -4.8, 1.4), to: this.y(3.7, -4.6, 1.4), lookFrom: this.y(1.2, -3.6, 1.2), time: 8, fov: 42 });
    await this.say(elder, 'Gebre gave me this sword when I was your age. He told me anger is a fire. Cook with it, Belay. Do not burn.', {
      mood: { browUp: 0.3, browDown: 0.4 },
    });
    this.m.arm();
    await this.say(elder, 'Soldiers on the north path. Dejene, Abebe! Stand with the boy!', { mood: { browDown: 0.9 } });
  }

  async revenge(foes) {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { elder, mother, zewde, worku } = g.cast;
    p.capturedRifle = new CapturedRifle(p);
    p.maxSpears = 3;
    p.spears = 3;
    foes.forEach((f, i) => {
      this.put(f, 8 + (i % 3) * 3.2, -30 - ((i / 3) | 0) * 4, 0);
      f.hidden = false;
    });
    this.put(zewde, -4, -2, N);
    this.put(worku, 5, -3, N);
    g.allies = [zewde, worku];
    this.put(p, 0.5, -4.5, N - 0.2);
    p.setRage(true);
    ui.flash('ANGER', 'ቁጣ');
    g.audio.fury();
    this.cine(false);
    g.rig.yaw = 0;
    mother.walkTo(-12, 8, { run: true });
    elder.walkTo(-10, 6);
    await this.fightOn(foes, 'They came to count the dead', 'Drive the soldiers out of the village.', {
      tips: [
        ['[throw] Spears reach the riflemen', () => g.marks.throw, 10],
        ['[fury] Your anger fills your courage quickly', () => g.marks.fury, 10],
      ],
    });
    p.setRage(false);
    g.audio.heart = false;
  }

  async end() {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { elder } = g.cast;
    this.cine();
    p.baseMood = { browUp: 0.4, frown: 0.3 };
    elder.dest = null;
    elder.arrive = null;
    this.put(p, 0.5, 9.6, -0.5);
    this.put(elder, -0.5, 11.6, 2.6);
    g.audio.mode = 'war';
    await this.m.talk(
      elder,
      [
        [elder, 'They will come again tomorrow, with more. We cannot stay in the village.', { mood: { browDown: 0.4 } }],
        ['me', 'Have we lost, Ababa?', { mood: { browUp: 0.9, frown: 0.6 } }],
        [
          elder,
          'They will take the towns and the roads. They will say the war is over. But who will tell the mountains?',
          { mood: { browDown: 0.4, smile: 0.2 } },
        ],
        ['me', 'Then I will be in the mountains.', { mood: { browDown: 0.7 } }],
        [
          elder,
          'My grandfather taught me by this same fire. A country is kept in three ways. Learn it. Share it. And if someone comes to take it...',
          { mood: { browUp: 0.5, frown: 0.2 } },
        ],
        ['me', 'Stand in front of it.', { mood: { browDown: 0.5 } }],
      ],
      { stay: true },
    );
    ui.endSay();
    g.save({ level: Math.max(g.store.level || 0, 5) });
    g.talking = true;
    p.control = false;
    const F = PLACES.flag;
    g.rig.play({
      from: this.y(F.x + 7, F.z + 7, 2),
      to: this.y(F.x + 9, F.z + 9, 5),
      lookFrom: this.y(F.x, F.z, 7),
      lookTo: this.y(F.x, F.z, 8.4),
      time: 14,
      fov: 48,
    });
    await g.wait(3);
    ui.card(
      'አርበኞች',
      'The patriots',
      'History: Italy used bombs and poison gas against soldiers, villages and Red Cross hospitals. The patriots, the Arbegnoch, fought on from the hills for five years, until Addis Ababa was free in 1941. Among them, in Gojjam, was the real Belay Zeleke. This game carries his name.',
      [
        [
          'Return to title',
          () => {
            location.search = '';
          },
        ],
        [
          'Walk the village',
          () => {
            g.finished = false;
            g.talking = false;
            ui.hideCard();
            ui.cine(false);
            g.rig.end(1.5);
            p.control = true;
            g.input.capture();
            ui.objective('', '');
          },
        ],
      ],
    );
    g.input.release();
    g.finished = true;
  }
}
