import * as THREE from 'three';
import { wearOutfit } from '../characters/outfits.js';
import { hold, sabre, headwear, rifle, Trail } from '../characters/gear.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The valley floor north of the ridge, clear of the marching column. */
export const START = { x: 52, z: -224 },
  PASS = { x: -22, z: -226 };

/** Level Two, "The Road North": Belay marches with Gebre and meets a colonial patrol. */
export class LevelTwo {
  constructor(game, mission) {
    this.g = game;
    this.m = mission;
  }
  y(x, z, h) {
    return V(x, this.g.terrain.height(x, z) + h, z);
  }
  put(n, x, z, yaw) {
    n.dest = null;
    n.walking = false;
    n.hidden = false;
    n.pos.copy(this.y(x, z, 0));
    n.vel.set(0, 0, 0);
    n.yaw = yaw;
    n.sync();
  }

  async run() {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { gebre, alemu, tariku, kebede } = g.cast,
      A = START,
      B = PASS,
      west = -Math.PI / 2;
    wearOutfit(p, 'traveller');
    g.soundtrack.setMarching(true);
    g.finished = false;
    g.talking = true;
    p.control = false;
    g.input.enabled = true;
    g.input.release();
    g.setMarker(null);
    g.interact = null;
    ui.hint('');
    ui.objective('', '');
    ui.cine(true);
    ui.card(
      'ምዕራፍ ሁለት',
      'Level Two: The road north',
      'Weeks of marching lie behind them. Ahead are the mountains of Tigray, and the army of Italy.',
      null,
      true,
    );
    g.audio.mode = 'war';
    g.audio.drum(0.9, 55);
    const [patrol, horses] = await Promise.all([this.patrol(), g.stable(), g.wait(3.2)]),
      [koster, dama] = horses;
    const { zewde, worku, desta } = g.cast;
    kebede.hidden = true;
    g.host.start();
    g.setMood(0.7);
    p.free();
    p.crouch = false;
    p.ch.release(0.1);
    p.ch.play('idle');
    this.put(p, A.x, A.z, west);
    gebre.noLook = false;
    gebre.idle = 'idle';
    this.put(gebre, A.x - 2.2, A.z - 0.8, west);
    this.put(alemu, A.x + 2.4, A.z - 1.8, west);
    this.put(tariku, A.x + 2.8, A.z + 1.4, west);
    for (const n of [alemu, tariku]) n.idle = 'idle';
    this.standard(desta);
    koster.place(A.x + 1.4, A.z + 3.6, west + 0.2);
    dama.place(A.x - 1.2, A.z - 4.2, west - 0.1);
    koster.hold = dama.hold = true;
    {
      this.put(zewde, A.x + 5.4, A.z - 1.2, west);
      this.put(worku, A.x + 5.8, A.z + 1.6, west);
      this.put(desta, A.x + 7.6, A.z + 0.2, west);
      zewde.idle = 'idle';
    }
    g.rig.play({
      from: this.y(A.x + 9, A.z + 9, 5),
      to: this.y(A.x + 5, A.z + 5, 2.4),
      lookFrom: this.y(A.x - 20, A.z + 34, 2),
      lookTo: this.y(A.x - 3, A.z, 1.2),
      time: 6,
      fov: 46,
    });
    ui.hideCard();
    await g.wait(4.5);
    await this.m.talk(gebre, [
      [gebre, 'Your feet have earned a rest, Belay. Look behind you.', { mood: { smile: 0.6 } }],
      ['me', 'A horse? For me, Balambaras?', { mood: { browUp: 1, smile: 0.9, wide: 0.5 } }],
      [
        gebre,
        'His name is Koster. Speak to him softly and he will carry you to the end of the world. One day men may call you by his name: Abba Koster.',
        { mood: { smile: 0.7 } },
      ],
      ['me', 'Selam, Koster. I am only a goat-herd. Be patient with me.', { mood: { smile: 0.9 } }],
      [gebre, 'Our scouts saw strangers near the rocks ahead. Mount up. We ride first, beneath the flag.', { mood: { browDown: 0.5 } }],
    ]);
    /* Koster */
    koster.hold = dama.hold = false;
    koster.follow = false;
    dama.follow = true;
    ui.objective('Abba Koster', 'Walk to your horse and climb into the saddle.');
    g.audio.objective();
    g.setMarker(koster);
    ui.hint('[interact] beside Koster to ride', 9);
    await g.until(() => koster.rider === p);
    koster.follow = true;
    g.setMarker(null);
    dama.mount(gebre);
    await g.until(() => koster.k >= 1 && dama.k >= 1);
    ui.hint('[move] to ride. Hold [run] to gallop, [jump] to leap, [crouch] to walk', 9);
    g.after(11, () => {
      if (p.riding) ui.hint('[interact] when slow to get down. On foot, Koster walks with you. [call] tells him to stay or come', 9);
    });
    /* The ride to the rocks */
    ui.objective('The road north', 'Ride with Balambaras Gebre to the rocks ahead.');
    g.audio.objective();
    g.setMarker(gebre);
    const mid = { x: 16, z: -222 };
    gebre.leading = true;
    desta.follow([
      [A.x - 1, A.z + 0.4],
      [mid.x + 9, mid.z + 0.4],
      [B.x + 18, B.z + 0.6],
    ]);
    zewde.follow([
      [A.x, A.z - 1.6],
      [mid.x + 10, mid.z - 1.6],
      [B.x + 19, B.z - 1.6],
    ]);
    worku.follow([
      [A.x, A.z + 1.9],
      [mid.x + 11, mid.z + 2],
      [B.x + 19.5, B.z + 2.4],
    ]);
    alemu.follow([
      [A.x - 2, A.z - 3],
      [mid.x + 6, mid.z - 3],
      [B.x + 15, B.z - 4],
    ]);
    tariku.follow([
      [A.x - 1, A.z + 3],
      [mid.x + 7, mid.z + 3],
      [B.x + 16, B.z + 4],
    ]);
    await this.m.lead(gebre, [
      [mid.x + 14, mid.z - 1],
      [mid.x - 4, mid.z],
      [B.x + 10.5, B.z],
    ]);
    await g.until(() => p.distTo(gebre) < 7 && !g.talking);
    g.setMarker(null);
    gebre.leading = false;
    for (const h of horses) {
      h.dismount(true);
      h.hold = true;
      h.v = 0;
    }
    await this.sighting(patrol);
    await this.fight(patrol);
    await this.after(patrol);
  }

  /** Desta carries the lion flag on a tall pole beside his shoulder. */
  standard(n) {
    const g = this.g;
    if (n.flag) return;
    const f = (n.flag = g.host.banner.copy(g.scene, 3.7));
    n.idle = 'idle';
    g.bearers.push(() => {
      if (n.flag !== f) return;
      if (n.fallen) {
        f.rotation.x += (1.38 - f.rotation.x) * 0.035;
        return;
      }
      const s = n.ch.height * 0.19,
        h = n.ch.bones.hand_r.getWorldPosition(V());
      f.visible = !n.hidden && n.ch.root.visible;
      f.position.set(
        n.pos.x - Math.cos(n.yaw) * s + (h.x - n.pos.x) * 0.25,
        n.pos.y + 0.02 + Math.min(0.12, n.speed * 0.06),
        n.pos.z + Math.sin(n.yaw) * s + (h.z - n.pos.z) * 0.25,
      );
    });
  }

  /** Eritrean askari in Italian service made up much of the colonial army of 1895. */
  async patrol() {
    const g = this.g,
      out = [];
    for (const [k, sash, hp, skill] of [
      ['askari1', 0x9c2a22, 85, 0.42],
      ['askari2', 0x2d4a7a, 85, 0.42],
      ['shumbashi', 0x9c2a22, 125, 0.62],
    ]) {
      const n = await g.recruit(k, {
        kind: 'youth',
        name: k === 'shumbashi' ? 'Patrol leader' : 'Askari',
        title: 'Colonial patrol',
        x: PASS.x - 9,
        z: PASS.z,
        yaw: Math.PI / 2,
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
      const w = n.ch.attach('spine_03', rifle());
      w.position.fromArray(n.ch.meta.chest);
      n.weapon = hold(n.ch, sabre());
      n.trail = new Trail(g.scene);
      out.push(n);
    }
    return out;
  }

  async sighting(patrol) {
    this.g.soundtrack.setMarching(false); // the singing stops when the road is blocked
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { gebre } = g.cast,
      B = PASS,
      boss = patrol[2];
    g.talking = true;
    p.control = false;
    g.input.release();
    ui.cine(true);
    ui.hint('');
    p.free();
    p.ch.release(0.1);
    p.crouch = false;
    p.vel.set(0, 0, 0);
    p.ch.play('idle');
    this.put(p, B.x + 7.5, B.z + 1.2, -Math.PI / 2);
    this.put(gebre, B.x + 7.6, B.z - 1.4, -Math.PI / 2);
    {
      const [k, d] = g.horses;
      k.place(B.x + 12.5, B.z + 3.4, -Math.PI / 2 + 0.1);
      d.place(B.x + 12.8, B.z - 3.8, -Math.PI / 2 - 0.1);
    }
    patrol.forEach((n, i) => this.put(n, B.x - 6 - (i < 2 ? 1.2 : 0), B.z + [-2.4, 2.4, 0][i], Math.PI / 2));
    g.audio.drum(1, 48);
    g.rig.play({
      from: this.y(B.x - 1.5, B.z + 2.6, 1.0),
      to: this.y(B.x - 2.4, B.z + 1.6, 1.35),
      lookFrom: this.y(B.x - 7, B.z, 1.3),
      time: 6,
      fov: 42,
    });
    patrol.forEach((n) => n.walkTo(n.pos.x + 2, n.pos.z));
    await g.wait(1.6);
    const say = async (n, t) => {
      n.ch.talking = true;
      await ui.say(n === p ? 'Belay' : n.name, n === p ? 'በላይ' : n.title, t);
      n.ch.talking = false;
    };
    await say(boss, 'Halt! This road belongs to the King of Italy. Turn back.');
    p.ch.setMood({ browDown: 0.8 });
    g.rig.play({
      from: this.y(B.x + 4.6, B.z + 0.9, 1.05),
      to: this.y(B.x + 5.1, B.z + 0.8, 1.1),
      lookFrom: this.y(B.x + 8, B.z - 0.1, 1.25),
      time: 6,
      fov: 46,
    });
    await say(p, 'This road was here before any king of Italy. It belongs to the people who walk on it.');
    gebre.ch.setMood({ browDown: 0.8 });
    await say(gebre, 'You heard him. Beside me, Belay. Remember your feet!');
    ui.endSay();
  }

  async fight(patrol) {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { gebre, alemu, tariku } = g.cast;
    g.audio.mode = 'fight';
    ui.flash('FIGHT TOGETHER', 'በአንድነት!');
    g.audio.drum(1, 60);
    gebre.weapon.visible = true;
    for (const n of [alemu, tariku]) {
      n.dest = null;
      n.walking = false;
    }
    ui.cine(false);
    g.rig.yaw = Math.PI / 2;
    g.rig.pitch = 0.2;
    g.rig.end(0.7);
    p.control = true;
    g.talking = false;
    ui.objective('The patrol', 'Drive off the patrol. Gebre fights at your side.');
    const begin = () => {
      p.focusFoe = null;
      g.attackToken = null;
      g.foes = patrol;
      patrol.forEach((f) => {
        if (!f.beaten) f.spar(p);
      });
      g.combat = true;
      gebre.ally = true;
    };
    begin();
    g.onPlayerDown = async () => {
      patrol.forEach((f) => {
        f.beaten = f.out;
        if (!f.out) f.spar(p, false);
      });
      ui.hint('Down, but not beaten. Gebre holds them back.', 3);
      await g.wait(2.6);
      p.revive();
      await g.wait(1.4);
      begin();
    };
    ui.hint('[attack] Your sword strikes harder than the staff', 7);
    await g.until(() => patrol.every((f) => f.out));
    g.combat = false;
    g.attackToken = null;
    g.onPlayerDown = null;
    gebre.ally = false;
    gebre.foe = null;
    gebre.free();
    gebre.ch.release(0.3);
    ui.hint('');
    g.slowmo(0.3, 0.9);
    g.audio.objective();
    await g.wait(1.6);
    g.foes = [];
    g.audio.mode = 'war';
  }

  async after(patrol) {
    this.g.soundtrack.setMarching(true);
    const g = this.g,
      p = g.player,
      ui = g.ui,
      { gebre } = g.cast,
      B = PASS;
    ui.flash('THEY RUN');
    gebre.walking = true;
    p.ch.setMood({ smile: 0.4 });
    g.audio.drum(0.8, 58);
    patrol.forEach((f, i) => {
      f.foe = null;
      f.out = false;
      f.free();
      f.weapon.visible = false;
      f.ch.once('getUp', { speed: 1.4, fade: 0.3, out: 0.3 });
      g.after(1.5 + i * 0.3, () =>
        f
          .follow(
            [
              [f.pos.x - 14, f.pos.z + (i - 1) * 3],
              [B.x - 70, B.z + (i - 1) * 5],
            ],
            { run: true },
          )
          .then(() => {
            f.hidden = true;
          }),
      );
    });
    await g.wait(3.6);
    gebre.weapon.visible = false;
    g.horses.forEach((h) => {
      h.hold = false;
      h.follow = true;
    });
    this.put(gebre, p.pos.x - 1.5, p.pos.z - 0.9, Math.PI / 2);
    gebre.face(p.pos);
    await this.m.talk(
      gebre,
      [
        [gebre, 'Let them run. A frightened man carries news faster than a drum.', { mood: { smile: 0.5 } }],
        ['me', 'They were not Italians, Balambaras. They looked like us.', { mood: { browUp: 0.8, frown: 0.4 } }],
        [
          gebre,
          'Yes. Men from beyond the Mereb, paid to wear that coat. That is the saddest part of this war. Do not hate them.',
          { mood: { browUp: 0.4, frown: 0.4 } },
        ],
        [
          gebre,
          'Look what the leader dropped. A map. Their soldiers are digging in on a mountain ahead. Amba Alagi.',
          { mood: { browDown: 0.5 } },
        ],
        ['me', 'Then that is where we are going.', { mood: { browDown: 0.6 } }],
      ],
      { stay: true },
    );
    ui.endSay();
    p.tail.mesh.visible = p.weapon.visible = true;
    g.talking = true;
    p.control = false;
    g.rig.play({
      from: this.y(p.pos.x + 4, p.pos.z + 2.5, 1.8),
      to: this.y(p.pos.x + 9, p.pos.z + 5, 4.5),
      lookFrom: this.y(p.pos.x - 6, p.pos.z - 2, 2.5),
      lookTo: V(p.pos.x - 60, 14, p.pos.z - 60),
      time: 12,
      fov: 48,
    });
    await g.wait(2.5);
    ui.card('ወደ አምባ አላጌ', 'To Amba Alagi', 'Level Two is complete. The army turns toward the mountain where the Italians are waiting.', [
      ['Level Three: Amba Alagi', () => g.goLevel(5)],
      [
        'Keep exploring',
        () => {
          g.finished = false;
          g.talking = false;
          ui.hideCard();
          ui.cine(false);
          g.rig.end(1.5);
          p.control = true;
          g.input.capture();
          ui.objective('Free roam', 'Ride or walk the valley beside the marching army. Koster is yours.');
        },
      ],
      ['Return to title', () => location.reload()],
    ]);
    g.input.release();
    g.finished = true;
  }
}
