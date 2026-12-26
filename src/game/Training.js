import { hold, dula } from '../characters/gear.js';
import { text } from '../text/index.js';
import { PLACES } from '../world/layout.js';
import { Battle } from './Battle.js';
import { CapturedRifle } from './CapturedRifle.js';
import { armRifle } from './Riflemen.js';

const WORDS = text.training;
const YARD = PLACES.training;
const SOUTH = 0; // toward the straw men
const NORTH = Math.PI;

const SAFE_HEALTH = 45; // nobody falls in training
const FULL_SPEARS = 3;
const ROUNDS = 3;
const FULL_COURAGE = 100;
const STAFF_LENGTH = 1.3;

const WALK_METRES = 4;
const RUN_SPEED = 5.5;
const GALLOP_SPEED = 7;
const PRAISE_SECONDS = 0.9;

const inYard = (x, z) => ({ x: YARD.x + x, z: YARD.z + z });
const RIFLE_PLACE = inYard(2.5, 0);
const SECOND_RIFLE_PLACE = inYard(3, -4);
const HORSE_PLACE = inYard(6.5, -5);

/** Most moves leave a mark in `game.marks` when they succeed. */
const did = (mark) => ({ g }) => g.marks[mark];

/**
 * The steps of every lesson, in order. Their words are in text.training.lessons, under the same names.
 * `isDone` ends a step, `start` prepares it, and `target` is where the gold marker floats.
 */
const LESSONS = {
  moving: [
    {
      id: 'walk',
      start: (training) => training.rememberPlace(),
      isDone: (training) => training.metresWalked() > WALK_METRES,
    },
    { id: 'run', isDone: ({ g }) => g.input.running && g.player.speed > RUN_SPEED },
    { id: 'jump', isDone: did('jump') },
    { id: 'crouch', isDone: ({ g }) => g.marks.crouch && !g.player.crouch },
    { id: 'roll', isDone: did('dodge') },
    { id: 'slide', isDone: did('slide') },
  ],
  striking: [
    {
      id: 'finisher',
      start: ({ g }) => {
        g.player.finishers = 0;
      },
      isDone: ({ g }) => g.player.finishers > 0,
      target: (training) => training.strawMan(),
    },
    { id: 'heavy', isDone: did('heavy') },
    { id: 'kick', isDone: did('kickTried') },
    { id: 'whirl', isDone: did('whirl') },
    { id: 'cleave', isDone: did('cleave') },
    { id: 'rush', isDone: ({ g }) => g.player.move?.name === 'dash' },
    { id: 'slam', isDone: did('slam') },
  ],
  defending: [
    { id: 'guard', start: (training) => training.faceAlemu(), isDone: did('guarded') },
    { id: 'parry', isDone: did('parry') },
    { id: 'counter', isDone: did('counter') },
    { id: 'evade', isDone: did('perfectDodge') },
    { id: 'openGuard', isDone: did('kick') },
    { id: 'disarm', isDone: did('disarm') },
    {
      id: 'fury',
      start: ({ g }) => {
        g.player.courage = FULL_COURAGE;
      },
      isDone: did('fury'),
    },
  ],
  weapons: [
    { id: 'throwSpear', isDone: did('throw'), target: (training) => training.strawMan() },
    {
      id: 'spearBack',
      start: (training) => training.countSpears(),
      isDone: (training) => training.hasSpearBack(),
      target: ({ g }) => g.spears.down.at(-1)?.o.position,
    },
    {
      id: 'takeRifle',
      start: (training) => training.layOutFirstRifle(),
      isDone: ({ rifle }) => rifle.owned,
      target: () => ({ ...RIFLE_PLACE, h: 1 }),
    },
    { id: 'focus', isDone: ({ rifle }) => rifle.isAiming && rifle.steadiness === 1, target: (training) => training.strawMan() },
    {
      id: 'fire',
      start: ({ rifle }) => {
        if (rifle.owned) rifle.rounds = ROUNDS;
      },
      isDone: did('rifleShot'),
      target: (training) => training.strawMan(),
    },
    {
      id: 'moreRounds',
      start: (training) => training.layOutSecondRifle(),
      isDone: ({ secondRifle }) => secondRifle.gone,
      target: () => ({ ...SECOND_RIFLE_PLACE, h: 1 }),
    },
    { id: 'dodgeShot', start: (training) => training.faceZewde(), isDone: did('dodgedShot') },
  ],
  riding: [
    {
      id: 'mount',
      start: (training) => training.bringKoster(),
      isDone: ({ koster, g }) => koster.rider === g.player && koster.k >= 1,
      target: ({ koster }) => koster,
    },
    { id: 'gallop', isDone: ({ koster }) => koster.rider && koster.v > GALLOP_SPEED },
    { id: 'leap', isDone: ({ koster }) => koster.rider && !koster.onGround },
    {
      id: 'saddleCut',
      start: (training) => training.meetAlemuOnHorseback(),
      isDone: did('cavalry'),
      target: ({ g }) => g.cast.alemu,
    },
    { id: 'dismount', start: (training) => training.stopFight(), isDone: ({ koster }) => !koster.rider },
    {
      id: 'stay',
      start: ({ koster }) => {
        koster.follow = true;
      },
      isDone: ({ koster }) => !koster.follow,
      target: ({ koster }) => koster,
    },
    { id: 'come', isDone: ({ koster }) => koster.follow },
  ],
};
const FREE_PRACTICE = 'free';
const LESSON_NAMES = [...Object.keys(LESSONS), FREE_PRACTICE];

/** Lessons in Gebre's yard, outside the story. The player picks one, and each step waits until it has been done. */
export class Training extends Battle {
  constructor(game, mission) {
    super(game, mission);
    this.finished = new Set(game.store.lessons);
    this.isLeaving = false;
    this.isSkipping = false;
    this.tireless = []; // opponents who never fall during a lesson
  }

  async run() {
    await this.prepare();
    for (;;) {
      const name = await this.chooseLesson();
      if (name === FREE_PRACTICE) await this.practiseFreely();
      else await this.teach(name);
      await this.cleanUp();
    }
  }

  async prepare() {
    const { g } = this;
    const { player, cast } = g;
    g.training = this;
    g.systems.push(this);
    this.m.chatT = Infinity; // no small talk in the yard: the same key takes the rifle
    this.rifle = player.capturedRifle = new CapturedRifle(player);
    player.maxSpears = player.spears = FULL_SPEARS;

    this.placeInYard(player, 3.6, -0.2, NORTH / 2);
    if (this.finished.size) return;
    await this.m.talk(cast.gebre, [[cast.gebre, WORDS.gebreWelcome, { mood: { smile: 0.4 } }]]);
  }

  placeInYard(person, x, z, yaw) {
    this.put(person, YARD.x + x, YARD.z + z, yaw);
  }

  /** Every frame: nobody gets hurt, nothing runs out, and the marker follows its target. */
  update() {
    const { player } = this.g;
    if (!player.out) player.hp = Math.max(player.hp, SAFE_HEALTH);
    for (const opponent of this.tireless) opponent.hp = opponent.maxHp;
    if (player.spears === 0) player.spears = FULL_SPEARS;
    if (this.rifle.owned && this.rifle.rounds === 0) this.rifle.rounds = ROUNDS;
    this.g.setMarker(this.step?.target?.(this) ?? null);
  }

  /* ---------------------------------------------------------------- choosing */

  /** Shows the list of lessons, and resolves with the name of the chosen one. */
  async chooseLesson() {
    const { g } = this;
    const { ui, input } = g;
    this.cine(true);
    this.shot([YARD.x + 11, YARD.z - 6, 4.5], [YARD.x + 9, YARD.z - 5, 3.6], [YARD.x - 2, YARD.z + 2, 1], { time: 12 });
    const name = await new Promise((choose) => {
      const lessons = LESSON_NAMES.map((lesson) => [this.labelOf(lesson), () => choose(lesson)]);
      ui.card('ልምምድ', WORDS.menu.name, this.advice(), [
        ...lessons,
        [WORDS.choose.story, () => g.goLevel(0)],
        [WORDS.choose.toTitle, () => location.reload()],
      ]);
      input.enabled = false; // the keyboard belongs to the buttons
      g.finished = true; // nothing to pause here
    });
    ui.hideCard();
    input.enabled = true;
    g.finished = false;
    this.isLeaving = this.isSkipping = false;
    this.cine(false);
    return name;
  }

  labelOf(lesson) {
    const { name } = WORDS.lessons[lesson];
    return this.finished.has(lesson) ? `✓ ${name}` : name;
  }

  advice() {
    if (!this.finished.size) return WORDS.choose.first;
    const next = Object.keys(LESSONS).find((lesson) => !this.finished.has(lesson));
    return next ? WORDS.choose.next(WORDS.lessons[next].name) : WORDS.choose.allDone;
  }

  /** Extra lines for the pause menu. */
  pauseChoices() {
    const { g } = this;
    const skip = () => {
      this.isSkipping = true;
      g.resume();
    };
    const leave = () => {
      this.isLeaving = true;
      g.resume();
    };
    const choices = [[WORDS.pause.lessons, leave]];
    return this.step ? [[WORDS.pause.skip, skip], ...choices] : choices;
  }

  /* ---------------------------------------------------------------- teaching */

  async teach(name) {
    const { g } = this;
    const words = WORDS.lessons[name];
    const steps = LESSONS[name];
    this.placeInYard(g.player, -2, 2.5, SOUTH);
    g.rig.yaw = SOUTH + Math.PI;

    for (const [index, step] of steps.entries()) {
      const [title, reason, instruction] = words.steps[step.id];
      this.rearm(g.cast.alemu);
      await step.start?.(this);
      g.marks = {};
      this.isSkipping = false;
      this.step = step;
      this.setObjective([WORDS.step(title, index + 1, steps.length), reason]);
      g.ui.instruct(instruction);
      await g.until(() => step.isDone(this) || this.isSkipping || this.isLeaving);
      this.step = null;
      g.ui.instruct('');
      if (this.isLeaving) return;
      g.audio.ui();
      await g.wait(PRAISE_SECONDS);
    }
    this.finished.add(name);
    g.save({ lessons: [...this.finished] });
    g.ui.flash(...WORDS.lessonDone);
    await g.wait(PRAISE_SECONDS);
  }

  async practiseFreely() {
    const { g } = this;
    const { alemu, tariku } = g.cast;
    const { objective, spar } = WORDS.lessons.free;
    if (!this.rifle.owned) this.rifle.equip(ROUNDS);
    this.placeInYard(g.player, -2, 2.5, SOUTH);
    await this.bringKoster();
    while (!this.isLeaving) {
      this.setObjective(objective);
      alemu.met = false;
      g.interact = { npc: alemu, label: spar };
      await g.until(() => alemu.met || this.isLeaving);
      g.interact = null;
      if (!this.isLeaving) await this.friendlyBout([alemu, tariku]);
    }
  }

  /** A real fight: here the opponents do fall, and get up again afterwards. */
  async friendlyBout(opponents) {
    const { g } = this;
    this.setObjective(WORDS.lessons.free.bout);
    for (const opponent of opponents) this.rearm(opponent);
    this.fight(opponents, { tireless: false });
    await g.until(() => opponents.every(({ out }) => out) || this.isLeaving);
    await this.stopFight();
  }

  async cleanUp() {
    const { g } = this;
    const { player, cast } = g;
    this.step = null;
    g.interact = null;
    if (this.rifle.raised) this.rifle.lower();
    await this.stopFight();
    if (this.koster) {
      await g.until(() => !this.koster.busy);
      if (this.koster.rider) this.koster.dismount(true);
      this.parkKoster();
    }
    if (player.crouch) player.crouch = false;
    if (cast.zewde.rifle) cast.zewde.hidden = true;
    this.placeInYard(cast.alemu, -1, -4, SOUTH);
    this.placeInYard(cast.tariku, -3, -1.6, SOUTH);
  }

  /* ---------------------------------------------------------------- opponents */

  fight(opponents, { tireless = true } = {}) {
    for (const opponent of opponents) opponent.wounded = false;
    this.tireless = tireless ? opponents : [];
    this.startFight(opponents);
  }

  async stopFight() {
    const { g } = this;
    this.tireless = [];
    g.cavalry = false;
    if (!g.combat) return;
    const opponents = g.foes;
    await this.endFight();
    g.audio.mode = 'calm';
    for (const opponent of opponents) {
      const hasFallen = opponent.out;
      opponent.spar(null, false);
      if (hasFallen) opponent.ch.once('getUp', { speed: 1.3, fade: 0.3, out: 0.3 });
    }
  }

  /** Gives back a weapon that was kicked away. */
  rearm(opponent) {
    if (!opponent.disarmed) return;
    opponent.disarmed = opponent.fists = false;
    if (opponent.rifle) return; // a rifleman picks up his own rifle
    const staff = hold(opponent.ch, dula(STAFF_LENGTH));
    staff.userData.staff = staff.children[0];
    opponent.weapon = staff;
  }

  faceAlemu() {
    const { alemu } = this.g.cast;
    this.placeInYard(alemu, -2, -1.5, SOUTH);
    this.g.player.face(alemu.pos);
    this.g.rig.yaw = 0;
    this.fight([alemu]);
  }

  meetAlemuOnHorseback() {
    const { alemu } = this.g.cast;
    this.placeInYard(alemu, 0, -1, SOUTH);
    this.g.cavalry = true;
    this.fight([alemu]);
  }

  faceZewde() {
    const { g } = this;
    const { zewde } = g.cast;
    if (!zewde.rifle) {
      zewde.backGun.visible = false;
      armRifle(zewde, { bayonet: false });
    }
    this.placeInYard(g.player, -2, 3, NORTH);
    this.placeInYard(zewde, -2, -8, SOUTH);
    g.rig.yaw = 0;
    this.fight([zewde]);
  }

  /* ---------------------------------------------------------------- things to use */

  strawMan() {
    const { x, z } = this.g.posts.reduce((nearest, post) =>
      Math.hypot(post.x - YARD.x, post.z - YARD.z) < Math.hypot(nearest.x - YARD.x, nearest.z - YARD.z) ? post : nearest,
    );
    return { x, z, h: 2.4 };
  }

  rememberPlace() {
    this.startedAt = this.g.player.pos.clone();
  }

  metresWalked() {
    return this.g.player.pos.distanceTo(this.startedAt);
  }

  countSpears() {
    this.spearsBefore = this.g.player.spears;
  }

  hasSpearBack() {
    const { spears, maxSpears } = this.g.player;
    return spears > this.spearsBefore || spears === maxSpears;
  }

  layOutFirstRifle() {
    if (this.rifle.owned || this.firstRifle) return;
    this.firstRifle = this.rifle.layOut(RIFLE_PLACE.x, RIFLE_PLACE.z);
  }

  layOutSecondRifle() {
    if (!this.rifle.owned) this.rifle.equip(ROUNDS); // the step before was skipped
    if (!this.secondRifle || this.secondRifle.gone) this.secondRifle = this.rifle.layOut(SECOND_RIFLE_PLACE.x, SECOND_RIFLE_PLACE.z);
  }

  async bringKoster() {
    const [koster, dama] = await this.g.stable();
    this.koster = koster;
    dama.hold = true;
    this.parkKoster();
    koster.hold = false;
  }

  parkKoster() {
    const { koster } = this;
    koster.place(HORSE_PLACE.x, HORSE_PLACE.z, NORTH);
    koster.follow = koster.called = false;
    koster.hold = true;
  }
}
