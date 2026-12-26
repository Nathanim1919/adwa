import * as THREE from 'three';
import { levelAfter, levelLabel } from '../data/levels.js';
import { text } from '../text/index.js';
import { PLACES } from '../world/layout.js';
import { hold, shotel, Trail } from '../characters/gear.js';
import { DESTA_SASH, wearCartridgeBelt, wearOutfit, wearSash } from '../characters/outfits.js';
import { Battle } from './Battle.js';
import { CapturedRifle } from './CapturedRifle.js';
import { askari, soldato, capitano } from './Enemies.js';
import { armRifle } from './Riflemen.js';

const LINES = text.alagi;
const NORTH = Math.PI; // the way up the mountain
const SOUTH = 0;
const BLUE_SASH = 0x2d4a7a;
const FULL_SPEARS = 3;
const LESSON_SECONDS = 32; // then the next technique is shown anyway

const STERN = { browDown: 0.5 };
const FURIOUS = { browDown: 1, frown: 0.8, wide: 0.4 };
const GRIEVING = { browUp: 1, frown: 0.9 };

const randomAround = (range) => (Math.random() - 0.5) * range;

/**
 * Level Three, "Amba Alagi", 7 December 1895. The climb, the guns, and the price.
 * Belay wins a rifle here, puts on a dead friend's sash, and learns when not to fire.
 */
export class LevelThree extends Battle {
  async run() {
    const { g } = this;
    this.mountain = g.position;
    g.systems.push(this.mountain);
    await this.prepare();
    await this.briefing();

    // Test shortcuts: ?chapter=5&part=guns starts at the second wall, part=captain at the duel.
    if (g.part === 'guns' || g.part === 'captain') this.skipFirstWall();
    else {
      await this.lesson();
      await this.charge();
      await this.firstWall();
      await this.firstRifle();
    }
    await this.loss();
    if (g.part !== 'captain') await this.secondWall();
    await this.captainDuel();
    await this.mercy();
    await this.summit();
    await this.ending();
  }

  /* ---------------------------------------------------------------- setting the scene */

  async prepare() {
    const { g } = this;
    const { player, ui, cast, audio, input } = g;
    const { opening } = LINES;
    ui.cine(true);
    g.talking = true;
    player.control = false;
    input.release();
    ui.card(opening.native, opening.title, opening.body, null, true);
    audio.mode = 'war';
    audio.drum(1, 50);
    g.setMood(0.5);
    g.soundtrack.setMarching(true); // sung up the mountain, until Desta falls

    for (const villager of [cast.kebede, cast.elder, cast.mother, cast.woman2, cast.woman3]) {
      this.put(villager, 60 + Math.random() * 8, 180, SOUTH);
      villager.hidden = true;
    }
    const [enemies, horses] = await Promise.all([this.loadEnemies(), g.stable(), g.wait(3)]);
    Object.assign(this, enemies);
    [this.koster, this.dama] = horses;

    this.equipFriends();
    this.placeEveryone();
    wearOutfit(player, 'traveller');
    player.capturedRifle = new CapturedRifle(player);
    player.maxSpears = player.spears = FULL_SPEARS;
    player.setRage(false);
    g.host.start();
    g.host.front = 150;
  }

  async loadEnemies() {
    const { g } = this;
    const [skirmishers, wallGuards, gunCrew, captain] = await Promise.all([
      Promise.all([
        askari(g, 'a1', 6, 66),
        askari(g, 'a2', -10, 62, { sash: BLUE_SASH }),
        soldato(g, 's1', -3, 58),
        askari(g, 'a3', 12, 60, { gun: true }),
      ]),
      Promise.all([
        soldato(g, 's2', -14, 17),
        soldato(g, 's3', 14, 15.5),
        askari(g, 'a4', 2, 13),
        askari(g, 'a5', -5, 10, { sash: BLUE_SASH }),
      ]),
      Promise.all([
        soldato(g, 's4', -8, -53.5, { skill: 0.6 }),
        soldato(g, 's5', 9, -54, { skill: 0.6 }),
        askari(g, 'a6', -3, -56, { hp: 95, skill: 0.55 }),
        askari(g, 'a7', 5, -57, { hp: 95, skill: 0.55, sash: BLUE_SASH }),
      ]),
      capitano(g, 'cap', 1, -62),
    ]);
    for (const enemy of [...skirmishers, ...wallGuards, ...gunCrew, captain]) {
      enemy.idle = enemy.rifle ? 'idle' : 'swordIdle';
      enemy.yaw = SOUTH;
    }
    return { skirmishers, wallGuards, gunCrew, captain };
  }

  equipFriends() {
    const { gebre, zewde, worku, alemu, tariku } = this.g.cast;
    zewde.backGun.visible = false;
    armRifle(zewde, { bayonet: false, range: 15 });
    zewde.skill = 0.7;
    worku.trail ||= new Trail(this.g.scene);
    gebre.noLook = false;
    for (const recruit of [alemu, tariku]) {
      recruit.weapon.removeFromParent();
      recruit.weapon = hold(recruit.ch, shotel());
    }
    for (const friend of [gebre, zewde, worku, alemu, tariku]) friend.idle = 'idle';
  }

  placeEveryone() {
    const { player, cast } = this.g;
    const { gebre, zewde, worku, desta, alemu, tariku } = cast;
    const { training, meadow } = PLACES;
    const inCamp = (person, x, z, yaw) => this.put(person, training.x + x, training.z + z, yaw);
    inCamp(player, 5.5, 2.5, -2.4);
    inCamp(gebre, 3.6, 0.4, 0.8);
    inCamp(zewde, 9, 4, -2);
    inCamp(worku, 10.4, 2, -2);
    inCamp(desta, 9.8, 6, -2.2);
    inCamp(alemu, 2, 6, 2);
    inCamp(tariku, 1, 4.6, 2);
    this.standard(desta);
    this.koster.place(meadow.x + 2, meadow.z - 6, NORTH);
    this.dama.place(meadow.x + 5, meadow.z - 5, NORTH);
    this.koster.hold = this.dama.hold = true;
  }

  async briefing() {
    const { g } = this;
    const { gebre } = g.cast;
    const { training } = PLACES;
    const { briefing } = LINES;
    this.shot([24, 172, 9], [12, 146, 3.4], [0, -60, 30], { lookTo: [training.x + 3, training.z, 1.4], time: 8, fov: 46 });
    g.ui.hideCard();
    await g.wait(6.5);
    await this.m.talk(gebre, [
      [gebre, briefing.lookUp, { mood: STERN }],
      ['me', briefing.soHigh, { mood: { browUp: 0.9, wide: 0.4 } }],
      [gebre, briefing.onlyAHill, { mood: { smile: 0.3, browDown: 0.3 } }],
      [gebre, briefing.oneBullet, { mood: STERN }],
      [gebre, briefing.showMe, { mood: { smile: 0.3 } }],
    ]);
  }

  /** Five techniques, each tried once on the straw man. */
  async lesson() {
    const { g } = this;
    const { ui, marks, posts, player } = g;
    const { training } = PLACES;
    const { lesson } = LINES;
    const techniques = [
      [lesson.kick, 'kickTried'],
      [lesson.whirl, 'whirl'],
      [lesson.cleave, 'cleave'],
      [lesson.slide, 'slide'],
      [lesson.spear, 'throw'],
    ];
    for (const [, mark] of techniques) marks[mark] = false;

    const post = posts.find(({ pos }) => Math.hypot(pos.x - training.x, pos.z - training.z) < 8);
    if (post) g.setMarker({ x: post.pos.x, z: post.pos.z, h: 2.4 });

    for (const [i, [[name, instruction], mark]] of techniques.entries()) {
      ui.objective(lesson.step(name, i + 1, techniques.length), lesson.objective);
      ui.hint(instruction);
      const shownAt = g.time;
      await g.until(() => marks[mark] || g.time - shownAt > LESSON_SECONDS);
      g.audio.ui();
      await g.wait(0.9);
    }
    ui.hint('');
    g.setMarker(null);
    player.spears = FULL_SPEARS;
  }

  skipFirstWall() {
    const { g } = this;
    const { gebre, zewde, worku, alemu, tariku } = g.cast;
    this.cine(false);
    for (const enemy of [...this.skirmishers, ...this.wallGuards]) {
      enemy.hidden = true;
      enemy.out = true;
    }
    g.host.front = 34;
    for (const friend of [gebre, zewde, worku, alemu, tariku]) this.put(friend, randomAround(16), 18, NORTH);
    g.player.capturedRifle.equip(3);
    wearCartridgeBelt(g.player.ch);
  }

  /* ---------------------------------------------------------------- the climb */

  /** The mountain guns fire at Belay until the returned function is called. */
  startBombardment({ pause, aim }) {
    const { g, mountain } = this;
    let firing = true;
    let shots = 0;
    const fireUntilStopped = async () => {
      while (firing) {
        await g.wait(pause + Math.random() * 1.5);
        if (!firing) return;
        const target = g.player.out ? null : aim(g.player);
        if (target) mountain.fire(g, shots++ % mountain.guns.length, target.x, target.z);
      }
    };
    fireUntilStopped();
    return () => {
      firing = false;
    };
  }

  async charge() {
    const { g, koster, dama } = this;
    const { player, ui, rig, marks, cast } = g;
    const { gebre, zewde, worku, desta, alemu, tariku } = cast;
    const { charge } = LINES;
    await this.mountUp();

    this.cine();
    const { x, y, z } = player.pos;
    rig.play({
      from: this.y(x - 5, z - 7, 1.4),
      to: this.y(x - 3.5, z - 5, 1.7),
      lookFrom: new THREE.Vector3(x, y + 1.7, z),
      time: 4,
      fov: 44,
    });
    g.host.front = 66;
    g.audio.drum(1, 46);
    g.audio.fury();
    await this.say(gebre, charge.cry, { mood: { browDown: 0.9, mouthOpen: 0.3 } });
    ui.flash(...charge.flash);
    for (const friend of [gebre, zewde, worku, alemu, tariku]) g.after(Math.random() * 0.8, () => g.fightSounds.warCry(friend));
    this.cine(false);
    rig.yaw = 0;
    g.cavalry = true;
    g.war.volley = 1;

    this.advance([
      [zewde, -5, 92],
      [worku, 4, 90],
      [desta, 0, 98],
      [alemu, 8, 94],
      [tariku, -9, 95],
    ]);
    g.allies = [worku, alemu, tariku, zewde];
    this.stopGuns = this.startBombardment({
      pause: 3.4,
      aim: (target) => {
        // where the rider will be when the shell lands
        const lead = 2.1 * (target.riding ? target.riding.v : target.speed);
        return {
          x: target.pos.x + Math.sin(target.yaw) * lead + randomAround(5),
          z: target.pos.z + Math.cos(target.yaw) * lead + randomAround(5),
        };
      },
    });
    gebre.leading = false;
    gebre.walkTo(2, 78, { run: true }).then(() => {
      if (dama.rider) dama.dismount(true);
      dama.follow = false;
      gebre.weapon.visible = true;
      if (!g.allies.includes(gebre)) g.allies.push(gebre);
      if (g.combat) gebre.ally = true;
    });
    await this.fightOn(this.skirmishers, ...charge.objective, {
      tips: [
        [charge.cutTip, () => marks.cavalry, 14],
        [charge.trampleTip, () => marks.trample, 14],
        [charge.dismountTip, () => !koster.rider, 9],
      ],
    });
  }

  async mountUp() {
    const { g, koster, dama } = this;
    const { gebre } = g.cast;
    koster.hold = dama.hold = false;
    koster.follow = false;
    dama.follow = true;
    this.setObjective(LINES.charge.mount);
    g.setMarker(koster);
    g.ui.hint(LINES.charge.mountHint, 8);
    gebre.dest = null;
    await g.until(() => koster.rider === g.player);
    koster.follow = true;
    dama.mount(gebre, gebre.distTo(dama) > 3);
    await g.until(() => koster.k >= 1);
  }

  async firstWall() {
    const { g } = this;
    const { player, marks, cast } = g;
    const { gebre, zewde, worku, desta, alemu, tariku } = cast;
    const { wall } = LINES;
    if (this.dama.rider) this.dama.dismount(true);
    g.allies = [worku, alemu, tariku, zewde, gebre];
    gebre.weapon.visible = true;
    g.host.front = 34;
    this.advance([
      [zewde, -9, 38],
      [worku, 6, 40],
      [desta, 1, 50],
      [alemu, 10, 44],
      [tariku, -11, 39],
      [gebre, -2, 40],
    ]);
    g.setMarker({ x: 0, z: 30, h: 2 });
    this.setObjective(wall.approach);
    g.ui.hint(wall.approachHint, 8);
    await g.until(() => player.pos.z < 47);

    g.setMarker(null);
    await this.fightOn(this.wallGuards, ...wall.objective, {
      tips: [
        [wall.counterTip, () => marks.counter, 12],
        [wall.disarmTip, () => marks.disarm, 12],
      ],
    });
    this.stopGuns();
    if (player.riding) player.riding.dismount(true);
    g.cavalry = false;
    for (const horse of g.horses) {
      horse.follow = false;
      horse.hold = true;
    }
  }

  /** The herder who began with a staff now takes a soldier's weapon, and is told what it costs. */
  async firstRifle() {
    const { g } = this;
    const { player, ui, cast } = g;
    const { gebre } = cast;
    const { capturedRifle } = player;
    const { firstRifle } = LINES;
    if (!capturedRifle.owned) {
      const [nearest] = capturedRifle.fallenGuns().sort((a, b) => a.p.distanceTo(player.pos) - b.p.distanceTo(player.pos));
      if (nearest) {
        this.setObjective(firstRifle.objective);
        g.setMarker({ x: nearest.p.x, z: nearest.p.z, h: 1 });
        await g.until(() => capturedRifle.owned);
        g.setMarker(null);
      } else capturedRifle.equip(3);
    }
    wearCartridgeBelt(player.ch);
    ui.flash(...firstRifle.flash);
    g.audio.drum(0.9, 55);
    await g.wait(1.4);

    const beside = { x: player.pos.x + Math.sin(player.yaw) * 1.5, z: player.pos.z + Math.cos(player.yaw) * 1.5 };
    this.put(gebre, beside.x, beside.z, player.yaw + Math.PI);
    await this.m.talk(gebre, [
      ['me', firstRifle.heavy, { mood: { browUp: 0.7, wide: 0.3 } }],
      [gebre, firstRifle.weight, { mood: { browDown: 0.4, browUp: 0.3 } }],
    ]);
  }

  /* ---------------------------------------------------------------- Desta */

  /** Desta carries the flag over the wall, and is shot in the middle of a promise. */
  async loss() {
    const { g } = this;
    const { cast } = g;
    const { gebre, desta, zewde, worku, alemu, tariku } = cast;
    const { loss } = LINES;
    g.war.volley = 0.35;
    await g.wait(0.6);
    this.cine();
    g.allies = [];
    for (const friend of [gebre, zewde, worku, alemu, tariku]) {
      friend.dest = null;
      friend.walking = false;
      friend.gunMode = 'port';
    }
    this.put(g.player, 1.6, 13, NORTH - 0.3);
    this.put(desta, 0, 9.4, 0.3);
    this.put(gebre, -2.6, 13.4, 2.6);
    this.put(zewde, 5, 15, 3);
    this.put(worku, -5.5, 15, 2.8);
    this.put(alemu, 7, 17, 3);
    this.put(tariku, -8, 17, 2.8);

    g.player.ch.setMood({ smile: 0.5 });
    this.shot([-2.3, 11.6, 1.55], [-1.7, 11.5, 1.55], [0.1, 9.6, 1.5], { fov: 38 });
    await g.wait(0.7);
    await this.say(desta, loss.wallIsOurs, { mood: { smile: 1 } });
    await this.say(desta, loss.cutShort, { mood: { smile: 0.9, browUp: 0.3 } });
    g.ui.endSay();

    await this.destaFalls(desta);
    await this.grief(desta);
    await this.anger(desta);
  }

  async destaFalls(desta) {
    const { g } = this;
    g.soundtrack.setMarching(false);
    const muzzle = this.y(-7, -46, 1.5);
    const chest = desta.ch.bones.spine_03.getWorldPosition(new THREE.Vector3());
    g.war.muzzle(muzzle, chest.sub(muzzle).normalize(), 60);
    await g.wait(0.12);
    g.audio.hit(1.2);
    g.audio.mode = 'silent';
    g.slowmo(0.28, 1.6);
    desta.fallen = true;
    desta.out = true;
    desta.state = 'down';
    desta.ch.setMood({ browUp: 1, mouthOpen: 0.5 });
    desta.ch.once('fall', { hold: true, speed: 0.8, fade: 0.12 });
    g.fx.dust(0, desta.pos.y + 0.1, 9.4, 14, 0.8);
    await g.wait(1.5);
  }

  async grief(desta) {
    const { g } = this;
    const { player } = g;
    const { gebre } = g.cast;
    player.ch.setMood({ browUp: 1, wide: 0.9, mouthOpen: 0.6 });
    this.face(player, 0.9, -0.35);
    await g.wait(1.6);
    desta.ch.setMood({ blink: 1 });
    this.put(player, 0.75, 10.3, -2.6);
    player.posture = 'kneeling';
    this.shot([3.4, 8.2, 0.8], [2.8, 8.4, 0.95], [0.2, 9.8, 0.6], { time: 8 });
    await g.wait(1.6);
    await this.say(player, LINES.loss.getUp, { mood: GRIEVING });
    await this.say(gebre, LINES.loss.heIsGone, { mood: { browUp: 0.6, frown: 0.7 } });
    g.ui.endSay();
    await g.wait(0.5);
  }

  /** Belay rises wearing Desta's green sash, and takes up the flag. */
  async anger(desta) {
    const { g } = this;
    const { player, ui, audio, rig } = g;
    player.posture = null;
    player.yaw = NORTH + 0.1;
    player.sync();
    wearSash(player, DESTA_SASH);
    desta.ch.model.traverse((node) => {
      if (node.name === 'sash') node.visible = false;
    });
    this.shot([1.9, 7.6, 1.0], [1.6, 7.9, 1.1], [0.75, 10.3, 0.95], { time: 4, fov: 38 });
    await g.wait(1.8);

    audio.heart = true;
    player.ch.setMood({ browDown: 0.5, frown: 1 });
    this.face(player, 0.62, 0.22, 0, 5, 0.3);
    await g.wait(1.5);
    player.ch.setMood({ browDown: 1, frown: 0.8, wide: 0.45, mouthOpen: 0.15 });
    await g.wait(1.2);
    await this.say(player, LINES.loss.sash, { mood: FURIOUS });
    ui.endSay();

    this.carriedFlag = desta.flag;
    this.carriedFlag.visible = false;
    desta.flag = null;
    player.setRage(true);
    ui.flash(...LINES.loss.flash);
    audio.fury();
    rig.shake(0.5);
    this.cine(false);
    rig.yaw = 0;
    audio.mode = 'fight';
  }

  /* ---------------------------------------------------------------- the guns and the captain */

  async secondWall() {
    const { g, mountain } = this;
    const { player, ui, marks, cast } = g;
    const { gebre, zewde, worku, alemu, tariku } = cast;
    const { battery } = LINES;
    g.allies = [gebre, zewde, worku, alemu, tariku];
    g.host.front = -26;
    g.war.volley = 1.2;
    this.advance([
      [gebre, -3, -20],
      [zewde, 6, -16],
      [worku, -8, -18],
      [alemu, 9, -21],
      [tariku, -11, -14],
    ]);
    g.setMarker({ x: 0, z: -44, h: 2 });
    this.setObjective(battery.approach);
    ui.hint(battery.angerHint, 8);
    const stopGuns = this.startBombardment({
      pause: 3,
      aim: ({ pos, vel }) => {
        if (pos.z <= -36) return null; // too close for the guns
        return { x: pos.x + vel.x * 1.6 + randomAround(5), z: Math.max(-32, pos.z + vel.z * 1.6 + randomAround(5)) };
      },
    });
    await g.until(() => player.pos.z < -26);

    g.setMarker(null);
    this.captain.idle = 'armsFolded';
    player.capturedRifle.reserve = 1; // the last bullet belongs to the scene after the duel
    await this.fightOn(this.gunCrew, ...battery.objective, {
      tips: [
        [battery.rifleTip, () => marks.rifleShot, 12],
        [battery.whirlTip, () => marks.whirl, 10],
      ],
    });
    stopGuns();
    for (const gun of mountain.guns) gun.userData.taken = true;
  }

  async captainDuel() {
    const { g, captain } = this;
    const { player, marks, cast } = g;
    const { gebre, zewde, worku, alemu, tariku } = cast;
    const { captain: lines } = LINES;
    await g.wait(0.3);
    this.cine();
    this.put(player, 0, -53.5, NORTH);
    this.put(captain, 0, -59.5, SOUTH);
    captain.idle = 'swordIdle';
    this.shot([2.2, -55, 1.2], [1.6, -55.6, 1.35], [0, -59.5, 1], { time: 5, fov: 40 });
    await g.wait(0.8);
    await this.say(captain, lines.taunt, { mood: { browDown: 0.8, smile: 0.2 } });
    this.face(player, 0.75, 0.3);
    await this.say(player, lines.answer, { mood: FURIOUS });
    this.cine(false);
    g.rig.yaw = 0;

    // Friends stand in a line and watch: this fight is Belay's alone.
    g.allies = [];
    [gebre, zewde, worku, alemu, tariku].forEach((friend, i) => {
      friend.walkTo(-9 + i * 4.2, -52.6 + (i % 2), { run: true }).then(() => {
        friend.yaw = NORTH;
      });
    });
    player.capturedRifle.swordsOnly = true;
    await this.fightOn([captain], ...lines.objective, {
      tips: [
        [lines.kickTip, () => marks.counter && marks.kick, 16],
        [lines.cleaveTip, () => marks.cleave, 12],
      ],
    });
    player.capturedRifle.swordsOnly = false;
  }

  /** One bullet, one beaten man, and Belay's own hand lowering the rifle. */
  async mercy() {
    const { g, captain } = this;
    const { player } = g;
    const { gebre } = g.cast;
    const { capturedRifle } = player;
    const { mercy } = LINES;
    this.cine();
    g.war.volley = 0.3;
    g.host.front = -58;
    this.captainKneels();
    this.put(player, 0, -57.0, NORTH);
    this.put(gebre, 2.4, -57.6, -2.2);
    player.posture = 'idle';

    this.shot([-2.9, -56.4, 1.35], [-2.5, -56.8, 1.4], [0.2, -58.7, 0.8], { time: 7, fov: 46 });
    await g.wait(1);
    await this.say(captain, mercy.surrender, { mood: { browUp: 1, frown: 0.6 } });
    g.ui.endSay();

    capturedRifle.rounds = 1;
    capturedRifle.aimInScene(captain.ch.bones.spine_03.getWorldPosition(new THREE.Vector3()));
    g.audio.clack(1);
    this.shot([1.5, -59.3, 1.1], [1.25, -59.0, 1.15], [0, -57.0, 1.2], { time: 6, fov: 40 });
    await g.wait(1.4);
    await this.say(player, mercy.oneBullet, { mood: FURIOUS });
    this.face(gebre, 0.95, -0.5);
    await this.say(gebre, mercy.gebre, { mood: { browUp: 0.5, browDown: 0.2 } });
    this.face(captain, 0.9, 0.35);
    await g.wait(1.6);

    this.shot([1.5, -59.3, 1.1], [1.2, -58.9, 1.15], [0, -57.0, 1.2], { time: 6, fov: 38 });
    await this.say(player, mercy.choice, { mood: { browDown: 0.4, browUp: 0.7, frown: 0.8 }, action: mercy.lower });
    capturedRifle.lower();
    g.audio.heart = false;
    player.setRage(false);
    g.ui.endSay();
    await g.wait(1.6);
    // over Belay's shoulder, so the camera is already behind when play goes on
    this.shot([-1.5, -54.9, 1.55], [-1.3, -55.1, 1.5], [0.3, -58.8, 0.9], { time: 5, fov: 44 });
    await this.say(player, mercy.water, { mood: { browUp: 0.5, frown: 0.3 } });

    this.cine(false);
    capturedRifle.reserve = 0;
    player.baseMood = { browUp: 0.4, frown: 0.2 };
    player.ch.setMood(player.baseMood);
  }

  captainKneels() {
    const { captain } = this;
    this.put(captain, 0, -60, SOUTH);
    captain.out = false;
    captain.state = 'free';
    captain.foe = null;
    captain.idle = 'kneeling';
    captain.ch.release(0.1);
    captain.ch.play('kneeling', 0.1);
    captain.ch.setMood({ browUp: 1, wide: 0.6 });
    if (captain.weapon) captain.weapon.visible = false;
  }

  /* ---------------------------------------------------------------- the summit */

  async summit() {
    const { g, mountain } = this;
    const { player, ui, audio, cast } = g;
    const { gebre, zewde, worku, alemu, tariku } = cast;
    const { summit } = LINES;
    const goal = { x: mountain.F.x - 3, z: mountain.F.z + 4 };
    g.allies = [];
    audio.mode = 'war';
    this.setObjective(summit.objective);
    g.setMarker({ ...goal, h: 2.4 });
    this.advance([
      [gebre, 2.5, -101],
      [zewde, 6, -100],
      [worku, -7, -101],
      [alemu, 8, -102.5],
      [tariku, -5, -99],
    ]);
    await g.until(() => Math.hypot(player.pos.x - goal.x, player.pos.z - goal.z) < 4.5);

    g.setMarker(null);
    this.cine();
    this.raiseFlag();
    const { x, z } = this.flagPlace;
    this.put(player, x + 0.9, z + 1.4, 0.6);
    this.put(gebre, x + 2.7, z + 2.9, NORTH);
    this.put(zewde, x + 5, z + 4, NORTH);
    this.put(worku, x - 4, z + 4, NORTH);
    this.put(alemu, x + 6.4, z + 5.4, NORTH);
    this.put(tariku, x - 2.6, z + 5.4, NORTH);
    const cheering = [zewde, worku, alemu, tariku];
    for (const friend of cheering) friend.idle = 'cheer';
    audio.drum(1, 50);
    audio.objective();
    g.soundtrack.setMarching(true);
    this.shot([x + 4.5, z + 7, 1.2], [x + 7, z + 11, 3.6], [x, z, 2.6], { lookTo: [x, z, 3], time: 9, fov: 48 });
    ui.flash(...summit.flash);
    await g.wait(5.2);

    for (const friend of cheering) friend.idle = 'idle';
    this.put(gebre, x + 2.2, z + 2.3, -2.4);
    player.baseMood = null;
    await this.m.talk(
      gebre,
      [
        ['me', summit.onlyUniforms, { mood: { browUp: 0.8, frown: 0.6 } }],
        [gebre, summit.fire, { mood: { browUp: 0.5, smile: 0.2 } }],
        ['me', summit.bullet, { mood: { browUp: 0.6, frown: 0.3 } }],
        [gebre, summit.hardestShot, { mood: { browUp: 0.4, smile: 0.4 } }],
        ['me', summit.isItOver, { mood: { browUp: 0.8 } }],
        [gebre, summit.adwa, { mood: STERN }],
      ],
      { stay: true },
    );
    ui.endSay();
  }

  raiseFlag() {
    const { mountain, carriedFlag } = this;
    this.flagPlace = { x: mountain.F.x - 3, z: mountain.F.z + 3 };
    mountain.flag.visible = false;
    carriedFlag.visible = true;
    carriedFlag.position.copy(this.y(this.flagPlace.x, this.flagPlace.z, 0));
    carriedFlag.rotation.set(0, 0, 0);
    this.g.host.front = -84;
    this.g.war.volley = 0;
  }

  async ending() {
    const { g } = this;
    const { x, z } = this.flagPlace;
    g.save({ level: Math.max(g.store.level || 0, 3) });
    g.talking = true;
    g.player.control = false;
    this.shot([x + 7, z + 9, 4], [x + 10, z + 14, 7], [x, z, 3], { time: 14, fov: 50 });
    await g.wait(2.6);
    const next = levelAfter('alagi');
    this.endCard(LINES.ending, [levelLabel(next), () => g.goLevel(next.chapter)]);
  }
}
