import * as THREE from 'three';
import { PLACES } from '../world/layout.js';
import { hold, shotel } from '../characters/gear.js';
import { LevelTwo } from './LevelTwo.js';
import { LevelThree } from './LevelThree.js';
import { FiresideTale } from './FiresideTale.js';
import { RoyalCall } from './RoyalCall.js';
import { text } from '../text/index.js';
import { Audience } from './Audience.js';
import { LevelFour } from './LevelFour.js';
import { LevelSky } from './LevelSky.js';
import { Training } from './Training.js';
import { TRAINING } from '../data/levels.js';

const ADWA_CHAPTER = 7;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NEIGHBOURS = [
  [
    [
      ['woman2', 'They say the new well by the church is sweet this year.', { smile: 0.5 }],
      ['woman3', 'Everything is sweet after the rains. Even my husband.', { smile: 0.9 }],
      ['woman2', 'Hush, the boy is listening! Greet your mother for us, Belay.', { smile: 0.8 }],
    ],
    [
      ['woman3', 'A trader came from the north. He sold his salt cheaply and would not say why he hurried.', { browUp: 0.6 }],
      ['woman2', 'Traders always hurry. Let the child enjoy his morning.', { smile: 0.3 }],
    ],
  ],
  [
    [
      ['woman3', 'My brothers are sharpening their spears. All of them, even the youngest.', { browUp: 0.9, frown: 0.4 }],
      ['woman2', 'Then we grind grain until our hands break. An army walks on bread.', { browDown: 0.4 }],
    ],
  ],
];
/** Villager small talk: [peaceful conversations, conversations after the news]. */
const CHAT = {
  zewde: [
    [],
    [
      [['zewde', 'Forty days I have walked from Gojjam. My feet are finished. My heart is not.', { browUp: 0.4 }]],
      [['zewde', "This rifle was my father's ox, my mother's silver and two harvests. It must not miss.", { browDown: 0.5 }]],
    ],
  ],
  worku: [
    [],
    [
      [['worku', 'In Wello we say: the lion does not ask how many hyenas there are. He asks where.', { browDown: 0.4 }]],
      [['worku', 'My son is your age, little brother. He cried because I would not bring him.', { browUp: 0.8, frown: 0.4 }]],
    ],
  ],
  desta: [
    [],
    [
      [['desta', 'Look at them, Belay. Farmers, priests, singers. Yesterday they held ploughs.', { browUp: 0.5 }]],
      [['desta', 'When this is over I will sleep for a week and eat for two.', { smile: 0.9 }]],
    ],
  ],
  woman2: NEIGHBOURS,
  woman3: NEIGHBOURS,
  mother: [
    [[['mother', 'Your grandfather is waiting by the fire. Do not make an old man wait.', { smile: 0.5 }]]],
    [
      [
        ['mother', 'I will not tell you to stay. I will only tell you to come back.', { browUp: 0.8, frown: 0.5 }],
        ['me', 'I will come back, Emama.', { browDown: 0.3, browUp: 0.4 }],
      ],
    ],
  ],
  elder: [
    [
      [
        [
          'elder',
          'When I was young, the ruler of Egypt sent an army with new rifles. Emperor Yohannes met it at Gundet, and again at Gura.',
          { browDown: 0.3 },
        ],
        ['kidB', 'And they went home, Ababa?', { browUp: 0.8 }],
        ['elder', 'Those who could. Nobody gave us our freedom, children. Your people kept it.', { smile: 0.5 }],
      ],
      [
        ['kidA', 'Learn it. Share it. And... and...', { browUp: 0.8 }],
        ['elder', 'And?', { smile: 0.6 }],
        ['kidA', 'Stand in front of it!', { smile: 1 }],
        ['elder', 'She is six years old, Belay, and she is ahead of you.', { smile: 0.9 }],
      ],
      [
        ['kidC', 'Tell Dogali again, Ababa! Please!', { smile: 1 }],
        ['elder', 'Again? I told it yesterday, and the day before. Very well. Come close...', { smile: 0.9 }],
      ],
      [['elder', "My stories will still be here tomorrow. Gebre's patience will not.", { smile: 0.7 }]],
    ],
    [
      [
        ['elder', 'You have learned it, Belay, and you have shared it. Now comes the third way.', { browUp: 0.5, browDown: 0.3 }],
        ['me', 'To stand in front of it.', { browDown: 0.5 }],
      ],
      [['elder', 'Listen, Belay. No birds. Remember what it sounded like, and bring that sound home.', { browUp: 0.5, frown: 0.4 }]],
    ],
  ],
  gebre: [
    [[['gebre', 'Greet your elders first. Then come and find me, goat-herd.', { smile: 0.4 }]]],
    [[['gebre', "Steady hands. Steady breath. The rest is God's.", { browDown: 0.4 }]]],
  ],
  kidD: [
    [[['kidD', 'You cannot catch me, Belay! Nobody can!', { smile: 1 }]]],
    [
      [
        ['kidD', 'Will you come back and play when it is over?', { browUp: 1, frown: 0.5 }],
        ['me', 'I will. Practise your running.', { smile: 0.4 }],
      ],
    ],
  ],
  kidE: [
    [[['kidE', 'I am the fastest girl in the village. Bekele cries when I say it.', { smile: 1 }]]],
    [[['kidE', 'I am not scared. My hands are only cold.', { browUp: 0.8, frown: 0.4 }]]],
  ],
  kidG: [
    [[['kidG', 'Hit the ball, Belay! One good strike with your staff!', { smile: 1 }]]],
    [[['kidG', 'Take my ganna stick. It is lucky.', { browUp: 0.7 }]]],
  ],
  kidH: [
    [[['kidH', 'At Christmas the whole village plays ganna, even the priests!', { smile: 0.9 }]]],
    [[['kidH', 'Ababa says brave means you are afraid and you stand. So I am standing.', { browUp: 0.6 }]]],
  ],
  kidA: [
    [[['kidA', 'I will be brave like my ancestors. I have decided.', { smile: 0.9 }]]],
    [[['kidA', 'Ababa stopped the story in the middle. He never does that.', { browUp: 0.9, frown: 0.5 }]]],
  ],
  kidB: [
    [[['kidB', 'Did you know there were cannon at Dogali? Cannon! And still we won.', { smile: 0.9, wide: 0.4 }]]],
    [[['kidB', 'Now it is your turn to be in the story, Belay.', { browUp: 0.6 }]]],
  ],
  alemu: [
    [[['alemu', 'I was worse than you, once. Only once, and only for a day.', { smile: 0.8 }]]],
    [[['alemu', 'If we march, I want you on my left side.', { browDown: 0.4 }]]],
  ],
  tariku: [
    [[['tariku', 'Watch the shoulders, not the staff. The shoulders cannot lie.', { smile: 0.3 }]]],
    [[['tariku', 'I have never seen the sea. They crossed one to come here. Why?', { browUp: 0.7 }]]],
  ],
  kebede: [[], [[['kebede', 'I ran two days. In every market the drums were already beating.', { browUp: 0.6 }]]]],
};
/** "The Drum": the introductory mission, written as one readable sequence of beats. */
export class Mission {
  constructor(game) {
    this.g = game;
  }
  /** Over-the-shoulder conversation. Lines: [speaker, text, {mood, clip}]. 'me' is Belay. */
  async talk(npc, lines, { stay = false } = {}) {
    const g = this.g,
      p = g.player;
    g.talking = true;
    p.control = false;
    g.ui.cine(true);
    g.ui.hint('');
    g.input.release();
    p.vel.set(0, 0, 0);
    if (!npc.sitY) npc.face(p.pos);
    else {
      const x = npc.pos.x + Math.sin(npc.yaw) * 1.6,
        z = npc.pos.z + Math.cos(npc.yaw) * 1.6;
      p.pos.set(x, g.terrain.height(x, z), z);
    } // stand where a seated elder can see him
    p.face(npc.pos);
    for (const n of [npc, p]) {
      n.sync();
      n.ch.root.updateMatrixWorld(true);
    }
    /* bones must be current before framing */ g.ui.prompt('');
    p.crouch = false;
    if (p.state === 'free') p.ch.play('idle', 0.3);
    let n = 0;
    for (const [who, text, o = {}] of lines) {
      const sp = who === 'me' ? p : who,
        ot = who === 'me' ? npc : p,
        h = sp.ch.bones.Head.getWorldPosition(V()),
        q = ot.ch.bones.Head.getWorldPosition(V()),
        d = h.clone().sub(q).setY(0).normalize(),
        side = V(d.z, 0, -d.x).multiplyScalar(who === 'me' ? -1 : 1); // camera stays on one side of the line
      const wide = o.wide || n % 4 === 3,
        from = wide
          ? h
              .clone()
              .lerp(q, 0.5)
              .addScaledVector(side, 2.7)
              .add(V(0, 0.12, 0))
          : h
              .clone()
              .addScaledVector(d, -1.45)
              .addScaledVector(side, 0.62)
              .add(V(0, 0.05, 0)),
        look = wide
          ? h
              .clone()
              .lerp(q, 0.5)
              .add(V(0, -0.18, 0))
          : h
              .clone()
              .add(V(0, -0.05, 0))
              .addScaledVector(side, -0.06);
      g.rig.play({ from, to: from.clone().addScaledVector(d, 0.14), lookFrom: look, time: 7, fov: wide ? 38 : 33 });
      sp.ch.setMood(o.mood || {});
      p.weapon.visible = wide;
      p.tail.mesh.visible = wide || sp === p;
      const third = !wide && sp !== p && sp !== npc;
      p.ch.root.visible = !third;
      if (npc !== sp) npc.hidden = third;
      else npc.hidden = false;
      /* a bystander is speaking: Belay and the first speaker step out of the lens */ sp.ch.talking = true;
      if (o.clip) sp.ch.once(o.clip, { fade: 0.3, out: 0.4 });
      else if (!sp.sitY && sp.isNpc && !o.still) sp.ch.play('talk', 0.4);
      g.ui.onTyped = () => {
        sp.ch.talking = false;
      };
      await g.ui.say(who === 'me' ? 'Belay' : sp.name, who === 'me' ? 'በላይ' : sp.title, text);
      sp.ch.talking = false;
      if (sp.isNpc) sp.ch.play(sp.idle, 0.4);
      n++;
    }
    npc.hidden = false;
    p.ch.root.visible = true;
    if (!stay) this.endTalk();
  }
  endTalk() {
    const g = this.g;
    g.ui.endSay();
    g.ui.cine(false);
    g.rig.end(1);
    g.player.control = true;
    g.talking = false;
    g.player.weapon.visible = g.player.tail.mesh.visible = true;
    g.player.ch.setMood(g.player.baseMood || { browUp: 0.3, smile: 0.25 });
    g.audio.ui();
  }
  /** Set the current goal and wait for a condition. */
  async goal(title, text, target, done) {
    const g = this.g;
    g.ui.objective(title, text);
    g.audio.objective();
    g.setMarker(target);
    await g.until(done);
    g.setMarker(null);
  }
  /** Story conversations start when Belay walks up, so nobody can miss one; E works too. */
  meet(npc, title, text, label) {
    const g = this.g,
      p = g.player;
    g.interact = { npc, label: label || `Talk to ${npc.name}` };
    return this.goal(
      title,
      text,
      npc,
      () => npc.met || (p.control && !g.talking && !npc.walking && !npc.dest && p.state === 'free' && p.distTo(npc) < 2.5),
    ).then(() => {
      npc.met = false;
      g.interact = null;
    });
  }

  /** Called while the game loads: Level One opens with the Emperor's call, and in Level Four Belay stands before him. */
  async prepare() {
    if (this.g.level === ADWA_CHAPTER) {
      this.audience = new Audience(this.g);
      await this.audience.prepare();
    }
    if (this.g.level !== 0) return;
    this.royalCall = new RoyalCall(this.g);
    this.tale = new FiresideTale(this.g, this);
    await this.royalCall.prepare();
    await this.tale.prepare();
  }

  async run(from = 0) {
    if (from > 0) this.g.rig.end(0.1); // chapter links skip the opening shot, so release the title camera here
    if (from === 4) {
      this.arm();
      return new LevelTwo(this.g, this).run();
    }
    if (from === 5) {
      this.arm();
      return new LevelThree(this.g, this).run();
    }
    if (from === 6) return new LevelSky(this.g, this).run();
    if (from === TRAINING.chapter) {
      this.arm();
      return new Training(this.g, this).run();
    }
    if (from === ADWA_CHAPTER) {
      this.arm();
      return new LevelFour(this.g, this).run();
    }
    const g = this.g,
      { elder, mother, gebre, alemu, tariku, kebede } = g.cast,
      p = g.player,
      M = PLACES.meadow,
      T = PLACES.training,
      ui = g.ui,
      y = (x, z, h) => V(x, g.terrain.height(x, z) + h, z);
    if (from > 1) {
      g.children.hush();
      g.setMood(1);
      g.audio.mode = 'war';
      gebre.pos.set(T.x + 2.5, 0, T.z + 1);
      p.pos.set(T.x + 6, g.terrain.height(T.x + 6, T.z + 3), T.z + 3);
      p.control = true;
    }
    if (from < 1) {
      p.control = false;
      await this.royalCall.play();
      /* 1. Morning on the meadow */
      ui.cine(true);
      p.control = false;
      p.ch.setMood({ smile: 0.5 });
      g.rig.play({
        from: y(M.x + 9, M.z + 9, 6.5),
        to: y(M.x + 3.6, M.z + 2.6, 1.5),
        lookFrom: y(0, 0, 4),
        lookTo: y(M.x, M.z, 1.1),
        time: 7.5,
        fov: 40,
      });
      ui.card('መስከረም ፲፰፻፹፰', 'The Ethiopian highlands', 'September 1895. The rains have ended and the hills are gold with adey abeba.');
      await g.wait(5.6);
      ui.hideCard();
      await g.wait(0.6);
      await this.prologue();
      ui.cine(false);
      g.rig.yaw = p.yaw + Math.PI;
      g.rig.end(1.4);
      p.control = true;
      g.talking = false;
      ui.hint('[move] Walk &nbsp; [run] Run &nbsp; Follow the gold marker', 9);
      g.marks = {};
      /* 2. A village at peace: conversations begin by themselves when Belay walks up */
      this.practice();
      await this.meet(elder, 'Greet your grandfather', 'Follow the gold marker down the path to Ababa Tessema, by the fire.');
      await this.tale.tell(elder);
    } else if (from === 1) {
      p.pos.set(-26, g.terrain.height(-26, 14), 14);
      p.control = true;
    }
    if (from < 2) {
      /* 3. The veteran's lesson */
      await this.meet(gebre, 'The training yard', 'Balambaras Gebre teaches the village youths west of the fire.');
      await this.talk(gebre, [
        [gebre, 'So the goat-herd wants to be a lion.', { mood: { browDown: 0.4 } }],
        ['me', 'Balambaras, my grandfather says you have faced the Italians. Were you afraid?', { mood: { browUp: 0.7 } }],
        [
          gebre,
          'Only a fool is not. I was at Dogali. Their rifles spoke like thunder, and still we went forward, because our homes were behind us.',
          { mood: { browDown: 0.5 } },
        ],
        ['me', 'Then teach me. I want to stand where you stood.', { mood: { browDown: 0.5 } }],
        [gebre, 'Good. But a lion does not begin with his teeth. He begins with his feet.', { mood: { smile: 0.4 } }],
        [gebre, 'Alemu! Take a staff. Show our friend how the ground tastes.', { mood: { smile: 0.5 }, clip: 'call' }],
      ]);
      await alemu.walkTo(T.x + 1.5, T.z - 1.5, { stop: 0.5 });
      await this.duel(
        [alemu],
        'Spar with Alemu',
        'Lower his guard. No one is truly hurt in the training yard.',
        [
          ['[attack] Strike three times without stopping to land a finisher', () => p.finishers > 0, 9],
          ['[heavy] A heavy blow is slower and breaks a guard', () => g.marks.heavy, 8],
          ['[block] Raise your guard when the gold mark flashes', () => g.marks.block, 10],
          ['[block] Raise it just as the blow lands to parry', () => g.marks.parry, 9],
          ['[dodge] Roll clear of a strike', () => g.marks.dodge, 12],
        ],
        true,
      );
      await this.talk(
        gebre,
        [
          [gebre, 'Hm. The broom has become a staff.', { mood: { smile: 0.7 }, clip: 'yes' }],
          [
            gebre,
            'When your courage is full, do not hold it back. Let it out all at once, like the lion whose mane I wear.',
            { mood: { browDown: 0.3 } },
          ],
        ],
        { stay: true },
      );
      p.tail.mesh.visible = true;
      /* 4. The news */
      await this.news(kebede, elder, gebre, mother);
    }
    if (from < 3) {
      /* 5. The trial */
      await this.meet(gebre, 'Prove yourself', 'Gebre is choosing who will march. Ask to go with him.');
      await this.talk(gebre, [
        ['me', 'Take me with you, Balambaras. I can carry water, messages, anything.', { mood: { browUp: 0.7 } }],
        [gebre, 'You are young, Belay. War is not a song.', { mood: { browDown: 0.5 } }],
        ['me', 'Then test me. If I fall, I will stay with the goats.', { mood: { browDown: 0.9 } }],
        [gebre, 'Alemu! Tariku! Both of you. Do not be kind to him.', { mood: { browDown: 0.4 }, clip: 'call' }],
      ]);
      p.gain(100);
      alemu.walkTo(T.x + 2, T.z - 2.4, { stop: 0.5 });
      await tariku.walkTo(T.x - 2, T.z - 2.4, { stop: 0.5 });
      await this.duel([alemu, tariku], 'The trial', 'Stand against Alemu and Tariku together.', [
        ["[fury] Your courage is full: release Lion's Fury", () => g.marks.fury],
      ]);
      await this.giveSword(gebre);
    } else {
      this.arm();
      p.pos.set(14, g.terrain.height(14, -70), -70);
      gebre.pos.set(13, g.terrain.height(13, -74), -74);
      p.control = true;
    }
    /* 6. The ridge: Gebre leads the way */
    const R = PLACES.ridge;
    g.host.start();
    g.audio.mode = 'war';
    gebre.idle = 'idle';
    ui.objective('Walk with Gebre', 'Follow Balambaras Gebre north to the ridge.');
    g.audio.objective();
    g.setMarker(gebre);
    const way = [
      [-26, 14],
      [-14, 5],
      [-5, -5],
      [6, -18],
      [13, -34],
      [16, -54],
      [12, -78],
      [22, -98],
      [R.x - 1.6, R.z + 1],
    ];
    g.children.farewell();
    await this.lead(gebre, from === 3 ? way.slice(6) : way, () => Math.hypot(p.pos.x - R.x, p.pos.z - R.z - 1.5) < 3.2);
    await g.until(() => !g.talking && Math.hypot(p.pos.x - R.x, p.pos.z - R.z - 1.5) < 4.5);
    g.setMarker(null);
    gebre.noLook = true;
    gebre.idle = 'armsFolded';
    gebre.yaw = Math.PI;
    p.control = false;
    g.input.release();
    ui.cine(true);
    g.talking = true;
    p.vel.set(0, 0, 0);
    const EZ = R.z - 6.5;
    p.pos.set(R.x + 0.3, g.terrain.height(R.x + 0.3, EZ), EZ);
    gebre.pos.set(R.x - 1.3, 0, EZ + 0.2);
    p.yaw = Math.PI;
    p.crouch = false;
    p.free();
    p.ch.release(0.1);
    p.ch.play('idle');
    g.rig.play({
      from: y(R.x + 1.6, EZ + 7, 2.6),
      to: y(R.x + 0.6, EZ + 4.6, 3.3),
      lookFrom: y(R.x - 0.6, EZ, 1.2),
      lookTo: V(R.x - 4, -8, R.z - 52),
      time: 6,
      fov: 48,
    });
    await g.wait(3.5);
    await ui.say('Belay', 'በላይ', 'So many... The whole valley is walking.');
    g.rig.play({
      from: V(R.x + 6, 6, R.z - 22),
      to: V(R.x - 20, 3, R.z - 34),
      lookFrom: V(R.x - 10, -8, R.z - 62),
      lookTo: V(R.x - 40, -10, R.z - 70),
      time: 13,
      fov: 42,
    });
    await ui.say(
      'Gebre',
      gebre.title,
      'From Shewa and Gojjam, from Wello and Harar, from Tigray. They do not all speak one tongue, Belay. But they all heard the same drum.',
    );
    {
      const a = p.ch.bones.Head.getWorldPosition(V());
      g.rig.play({
        from: a.clone().add(V(0.75, 0.05, -1.35)),
        to: a.clone().add(V(0.45, 0.02, -1.15)),
        lookFrom: a.clone(),
        time: 7,
        fov: 32,
      });
      p.ch.setMood({ browDown: 0.35, browUp: 0.3 });
      p.weapon.visible = false;
    }
    p.ch.talking = true;
    await ui.say('Belay', 'በላይ', 'Then I will learn every one of their songs before we reach the end of the road.');
    p.ch.talking = false;
    p.weapon.visible = true;
    ui.endSay();
    g.rig.play({ from: y(R.x + 2, EZ + 6, 3.6), to: y(R.x + 5, EZ + 14, 11), lookFrom: V(R.x - 6, -2, R.z - 60), time: 16, fov: 48 });
    g.audio.drum(0.9, 55);
    await g.wait(2.2);
    g.save({ level: 2 });
    await new Promise((next) => {
      ui.card('ምዕራፍ አንድ ተፈጸመ', 'Level One complete', 'Belay leaves home with a sword at his side and Balambaras Gebre before him.', [
        [
          'Start Level Two',
          () => {
            ui.hideCard();
            g.input.capture();
            next();
          },
        ],
        ['Return to title', () => location.reload()],
      ]);
      g.input.release();
      g.finished = true;
    });
    await new LevelTwo(g, this).run();
  }

  /** Swap the herder's staff for a shotel. */
  arm() {
    const p = this.g.player;
    if (p.sword) return;
    p.weapon.removeFromParent();
    p.weapon = hold(p.ch, shotel());
    p.sword = true;
  }
  /** The veteran rewards the trial with his own first sword. */
  async giveSword(gebre) {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      T = PLACES.training,
      y = (x, z, h) => V(x, g.terrain.height(x, z) + h, z);
    p.pos.copy(y(T.x + 1, T.z + 1, 0));
    gebre.dest = null;
    gebre.pos.copy(y(T.x + 2.7, T.z + 0.6, 0));
    await this.talk(
      gebre,
      [
        [gebre, 'Two of them. And still you stand.', { mood: { browUp: 0.6, smile: 0.4 } }],
        ['me', 'My knees are shaking, Balambaras.', { mood: { browUp: 0.8, smile: 0.4 } }],
        [gebre, 'So were mine, the first time. Put down the staff, Belay. A herder carries a staff.', { mood: { smile: 0.4 } }],
        [
          gebre,
          'This was my first sword. My father placed it in my hand, as I place it in yours.',
          { mood: { browUp: 0.4, browDown: 0.2 } },
        ],
      ],
      { stay: true },
    );
    this.arm();
    ui.endSay();
    p.weapon.visible = p.tail.mesh.visible = true;
    p.face(gebre.pos);
    p.ch.play('swordIdle', 0.3);
    p.ch.setMood({ browUp: 0.5, smile: 0.5 });
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw),
      at = (f, r, h) => y(p.pos.x + s * f - c * r, p.pos.z + c * f + s * r, h);
    gebre.hidden = true;
    g.rig.play({ from: at(1.9, 0.9, 0.75), to: at(2.3, 0.5, 0.95), lookFrom: at(0, 0.1, 0.95), time: 5, fov: 42 });
    g.audio.parry();
    g.audio.drum(0.9, 55);
    ui.flash('THE SHOTEL', 'ሾተል');
    const tip = p.weapon.getWorldPosition(V());
    g.fx.sparks(tip, 16, true);
    await g.wait(3.4);
    gebre.hidden = false;
    await this.talk(gebre, [
      ['me', 'I will not shame it.', { mood: { browDown: 0.4 } }],
      [
        gebre,
        'I know. Come, walk with me. The army is passing below the northern ridge, and we are going with it.',
        { mood: { smile: 0.5 } },
      ],
    ]);
  }
  /** `npc` walks ahead along `pts`, waiting whenever Belay falls behind. */
  async lead(npc, pts, stop = () => false) {
    const g = this.g,
      p = g.player;
    npc.walking = true;
    for (const [x, z] of pts) {
      await g.until(() => stop() || (!g.talking && p.distTo(npc) < 9));
      if (stop()) break;
      let there = false;
      const t0 = g.time;
      npc.walkTo(x, z, { run: true, stop: 0.9 }).then(() => {
        there = true;
      });
      await g.until(() => there || stop() || g.time - t0 > 20);
      if (!there && !stop()) npc.pos.set(x, g.terrain.height(x, z), z);
      npc.dest = null;
      if (stop()) break;
    }
    npc.walking = false;
    npc.face(p.pos);
  }

  /** Opening story: who Belay is, what is coming, and his mother's errand. */
  async prologue() {
    const g = this.g,
      p = g.player,
      { mother } = g.cast,
      ui = g.ui,
      y = (x, z, h) => V(x, g.terrain.height(x, z) + h, z);
    g.talking = true;
    const tell = (text) => ui.say('The story', '', text);
    g.rig.play({ from: y(34, 38, 7), to: y(22, 26, 4.5), lookFrom: y(-6, -10, 3), lookTo: y(0, 0, 1.5), time: 14, fov: 46 });
    await tell('In a village of stone and thatch, the days are counted in harvests and feast days. No stranger has ever ruled here.');
    g.rig.play({ from: y(-13, 11.5, 1.5), to: y(-11.5, 8.5, 1.25), lookFrom: y(-5, 6, 0.9), lookTo: y(-3, 2, 0.9), time: 12, fov: 46 });
    await tell('The children run where they please, and nobody tells them to stop. This is what freedom feels like.');
    g.rig.play({ from: y(4.6, 17.5, 1.6), to: y(3.6, 15.6, 3.2), lookFrom: y(0.2, 8.2, 5.8), lookTo: y(0.6, 8.0, 6.9), time: 14, fov: 44 });
    await tell('Above them flies the flag of green, yellow and red, and on it walks the Lion of Judah.');
    {
      const e = g.cast.elder,
        s = Math.sin(e.yaw + 0.25),
        c = Math.cos(e.yaw + 0.25);
      g.rig.play({
        from: y(e.pos.x + s * 4, e.pos.z + c * 4, 1.5),
        to: y(e.pos.x + s * 3.1, e.pos.z + c * 3.1, 1.25),
        lookFrom: y(e.pos.x, e.pos.z, 0.85),
        time: 12,
        fov: 42,
      });
    }
    await tell('And every day the old man tells them how their ancestors kept this land free.');
    g.rig.play({ from: y(20, -96, 5), to: y(26, -108, 6), lookFrom: V(0, 20, -260), lookTo: V(10, 45, -300), time: 14, fov: 48 });
    await tell('But beyond the northern mountains, the army of Italy is marching inland from the Red Sea.');
    p.yaw = Math.PI + 0.2;
    g.rig.play({
      from: y(p.pos.x + 1.4, p.pos.z - 2.5, 1.2),
      to: y(p.pos.x + 0.9, p.pos.z - 1.9, 1.25),
      lookFrom: y(p.pos.x, p.pos.z, 1.05),
      time: 9,
      fov: 40,
    });
    await tell("This is Belay. He herds goats, and he dreams of the warriors in his grandfather's stories.");
    mother.pos.set(p.pos.x - 1.7, g.terrain.height(p.pos.x - 1.7, p.pos.z + 0.9), p.pos.z + 0.9);
    await this.talk(
      mother,
      [
        [mother, 'Belay! The goats came home an hour before you did. They have better manners.', { mood: { smile: 0.8 } }],
        ['me', 'I was training, Emama. One day I will carry a spear like Balambaras Gebre.', { mood: { smile: 0.6, browUp: 0.4 } }],
        [
          mother,
          'One day. Today you carry good wishes to your grandfather. He is by the fire. Go and greet him properly.',
          { mood: { smile: 0.6 } },
        ],
        ['me', 'Yes, Emama. I am going!', { mood: { smile: 0.9 } }],
      ],
      { stay: true },
    );
    p.tail.mesh.visible = p.weapon.visible = true;
    mother
      .follow([
        [60, 66],
        [44, 48],
        [34, 30],
        [20, 20],
        [17.6, 15.4],
      ])
      .then(() => {
        mother.yaw = 0.8;
      });
  }
  /** Optional practice on the straw men; never holds up the story. */
  async practice() {
    const g = this.g,
      p = g.player,
      near = () => g.posts.some((o) => Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < 3.4);
    await g.until(() => near() || p.finishers > 0 || g.combat);
    if (!g.combat && !g.talking && !p.finishers) g.ui.hint('[attack] Practise if you like: three strikes in a row land a finisher', 8);
    await g.until(() => p.finishers > 0 || g.combat);
    if (!g.combat) {
      g.ui.flash('WELL STRUCK', 'ጎበዝ!');
      g.ui.hint('[heavy] Heavy blow &nbsp; [jump] then [attack] Leaping slam', 7);
    }
  }
  /** Small talk for anyone who is not part of the current goal. */
  chatWith() {
    const g = this.g,
      p = g.player,
      c = g.cast,
      busy = g.interact?.npc;
    if (!p.control || g.talking || g.combat || p.state !== 'free' || g.time < (this.chatT || 0)) return null;
    let best = null,
      bd = 2.3;
    for (const k in CHAT) {
      const n = c[k];
      if (!n || n === busy || n.hidden || n.out || n.dest || n.walking || n.noLook) continue;
      const d = p.distTo(n);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best;
  }
  async chat(k) {
    const c = this.g.cast,
      set = CHAT[k][this.g.moodT > 0.5 ? 1 : 0],
      n = c[k];
    n.chats = (n.chats || 0) + 1;
    const lines = set[(n.chats - 1) % set.length];
    await this.talk(
      n,
      lines.map(([who, t, mood]) => [who === 'me' ? 'me' : c[who], t, { mood: mood || {} }]),
    );
    this.chatT = this.g.time + 0.6;
  }

  async news(kebede, elder, gebre, mother) {
    const g = this.g,
      p = g.player,
      ui = g.ui,
      y = (x, z, h) => V(x, g.terrain.height(x, z) + h, z);
    ui.endSay();
    g.children.hush();
    g.audio.mode = 'war';
    [0, 0.5, 1, 1.9, 2.4, 2.9].forEach((t) => g.after(t, () => g.audio.drum(0.75, 58)));
    kebede.pos.set(9, g.terrain.height(9, -26), -26);
    kebede.ch.root.visible = true;
    kebede.sync();
    const run = kebede.follow(
      [
        [6.2, -18],
        [2.4, -7],
        [0.4, 0.4],
      ],
      { run: true },
    );
    kebede.ch.setMood({ browUp: 1, mouthOpen: 0.4, wide: 0.6 });
    g.rig.play({ from: y(8.5, -12, 1.2), to: y(6.2, -5, 1.5), lookFrom: y(8.5, -24, 1.4), lookTo: y(3.2, -7, 1.4), time: 3.4, fov: 40 });
    await g.wait(3.3);
    p.weapon.visible = true;
    g.setMood(1);
    p.pos.set(-2.0, g.terrain.height(-2.0, 1.6), 1.6);
    p.free();
    p.ch.release(0.1);
    p.ch.play('idle');
    gebre.pos.set(-1.9, g.terrain.height(-1.9, -1.4), -1.4);
    mother.pos.set(2.7, g.terrain.height(2.7, -1.5), -1.5);
    mother.ch.setMood({ browUp: 0.9, frown: 0.5 });
    for (const n of [p, gebre, mother]) n.face(V(0.4, 0, 0.4));
    g.cast.alemu.pos.set(-3.4, 0, 0.1);
    g.cast.tariku.pos.set(0.6, 0, -3);
    for (const n of [g.cast.alemu, g.cast.tariku]) {
      n.face(V(0.4, 0, 0.4));
      n.ch.setMood({ browUp: 0.5 });
    }
    g.rig.play({ from: y(4.6, -4.4, 2.6), to: y(3.6, -3.4, 2.1), lookFrom: y(0.2, 0.2, 1.1), time: 6, fov: 44 });
    await run;
    kebede.face(elder.pos);
    const shot = (n, s = 1, dist = 1.55) => {
      const h = n.ch.bones.Head.getWorldPosition(V()),
        a = n.yaw + 0.42 * s,
        f = h.clone().add(V(Math.sin(a) * dist, 0.04, Math.cos(a) * dist));
      g.rig.play({ from: f, to: f.clone().lerp(h, 0.09), lookFrom: h.clone().add(V(0, -0.06, 0)), time: 7, fov: 33 });
    };
    const say = async (n, t, mood, s) => {
      const c = n.ch;
      await g.wait(0.05);
      shot(n, s);
      c.setMood(mood);
      c.talking = true;
      ui.onTyped = () => {
        c.talking = false;
      };
      await ui.say(n === p ? 'Belay' : n.name, n === p ? 'በላይ' : n.title, t);
      c.talking = false;
    };
    g.talking = true;
    p.control = false;
    ui.cine(true);
    kebede.ch.play('talk', 0.3);
    kebede.idle = 'talk';
    const W = { browUp: 1, wide: 0.5 },
      G = { browDown: 0.8 };
    await say(
      kebede,
      'People of the village! Hear me! I have run from the market road. The Italians have crossed the Mereb with soldiers and cannon!',
      W,
      1,
    );
    await say(mother, 'God protect us. How far have they come?', { browUp: 1, frown: 0.6 }, -1);
    await say(g.cast.kidA, 'Ababa, will they come here too?', { browUp: 1, frown: 0.7 }, 1);
    await say(elder, 'Not while there are hands to stop them, little one.', { browDown: 0.5 }, 1);
    await say(kebede, 'Deep into Tigray. They have taken towns and raised their flag there. They say the whole land is theirs.', W, 1);
    await say(p, 'Theirs? But we are here. We have always been here.', { browDown: 0.5, browUp: 0.6 }, 1);
    await say(gebre, 'What does the Emperor say? Speak, boy.', G, -1);
    [0, 0.45, 0.9].forEach((t) => g.after(t, () => g.audio.drum(0.6, 58)));
    await say(kebede, text.call.messenger.arrives, { browDown: 0.5, browUp: 0.4 }, -1);
    await say(kebede, text.call.messenger.asks, { browDown: 0.3 }, 1);
    await say(gebre, 'Then it has come. Every one who can march, to the training yard. We leave with the new moon.', G, 1);
    await say(p, 'The birds. Ababa... the birds have stopped.', { browUp: 1, frown: 0.4 }, -1);
    ui.endSay();
    ui.cine(false);
    g.rig.end(1.2);
    p.control = true;
    g.talking = false;
    p.ch.setMood({ browDown: 0.3 });
    kebede.idle = 'idle';
    const T = PLACES.training;
    gebre
      .follow([
        [-14, 6],
        [-26, 13],
        [T.x + 2.5, T.z + 1],
      ])
      .then(() => {
        gebre.yaw = 1.6;
      });
    g.cast.alemu.follow([
      [-15, 7],
      [-27, 14],
      [T.x + 1, T.z - 4],
    ]);
    g.cast.tariku.follow([
      [-13, 5],
      [-25, 12],
      [T.x - 2, T.z - 4],
    ]);
    mother.walkTo(3.6, 2.4);
    kebede.walkTo(2.2, 0.4);
  }

  /** Runs a sparring bout with optional sequential tips; losing simply restarts it. */
  async duel(foes, title, text, tips = [], lesson = false) {
    const g = this.g,
      p = g.player,
      T = PLACES.training,
      ui = g.ui,
      was = g.audio.mode;
    g.setMarker(null);
    p.control = false;
    ui.cine(true);
    p.pos.set(T.x + 0.2, g.terrain.height(T.x + 0.2, T.z + 2.2), T.z + 2.2);
    p.free();
    foes.forEach((f, i) => {
      f.dest = null;
      f.pos.x = T.x + (i - (foes.length - 1) / 2) * 3;
      f.pos.z = T.z - 1.9;
      f.face(p.pos);
      f.weapon && (f.weapon.visible = true);
      f.ch.play('swordIdle');
    });
    const watch = g.cast.gebre;
    if (!foes.includes(watch)) {
      watch.dest = null;
      watch.pos.x = T.x + 6;
      watch.pos.z = T.z + 1;
      watch.face(p.pos);
    }
    p.face(foes[0].pos);
    p.ch.play('swordIdle');
    p.ch.setMood({ browDown: 0.8 });
    g.rig.play({
      from: y(g, T.x + 5, T.z + 3.4, 1.0),
      to: y(g, T.x + 2.4, T.z + 5.6, 1.5),
      lookFrom: y(g, T.x, T.z, 1),
      time: 2.1,
      fov: 44,
    });
    ui.flash(title.toUpperCase());
    g.audio.drum(0.8, 60);
    await g.wait(2.0);
    ui.cine(false);
    g.rig.yaw = 0;
    g.rig.pitch = 0.2;
    g.rig.end(0.6);
    p.control = true;
    ui.objective(title, text);
    g.audio.mode = 'fight';
    const begin = () => {
      p.focusFoe = null;
      g.combat = true;
      g.attackToken = null;
      g.foes = foes;
      foes.forEach((f) => {
        f.maxHp = f.baseHp * (lesson ? 1.9 : 1);
        f.out && f.ch.release(0.3);
        f.spar(p);
      });
    };
    begin();
    g.onPlayerDown = async () => {
      foes.forEach((f) => f.spar(p, false));
      ui.hint('Down, but not beaten. Get up.', 3);
      await g.wait(2.6);
      p.revive();
      await g.wait(1.4);
      begin();
    };
    let live = true;
    (async () => {
      for (const [t, ok, max = 14] of tips) {
        if (!live) return;
        ui.hint(t);
        const t0 = g.time;
        await g.until(() => ok() || !live || g.time - t0 > max);
      }
      ui.hint('');
    })();
    await g.until(() => foes.every((f) => f.out));
    live = false;
    ui.hint('');
    g.combat = false;
    g.attackToken = null;
    g.onPlayerDown = null;
    g.slowmo(0.3, 0.9);
    g.audio.objective();
    await g.wait(1.7);
    ui.flash('THEY YIELD');
    g.foes = [];
    g.audio.mode = was === 'fight' ? 'calm' : was;
    await g.wait(1.3);
    p.ch.setMood({ smile: 0.4 });
    foes.forEach((f) => {
      f.foe = null;
      f.out = false;
      f.maxHp = f.hp = f.baseHp;
      f.free();
      if (f === g.cast.gebre) f.weapon.visible = false;
      f.ch.once('getUp', { speed: 1.3, fade: 0.3, out: 0.3 });
    });
    await g.wait(1.1);
  }
}
const y = (g, x, z, h) => V(x, g.terrain.height(x, z) + h, z);
