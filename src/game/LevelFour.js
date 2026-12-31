import * as THREE from 'three';
import { levelAfter, levelLabel } from '../data/levels.js';
import { text } from '../text/index.js';
import { PLACES } from '../world/layout.js';
import { BOX_SEATS } from '../world/ItalianPosition.js';
import { Hours } from '../world/Hours.js';
import { NightLights } from '../world/NightLights.js';
import { gasha, hold, shotel, Trail, waterGourd } from '../characters/gear.js';
import { DESTA_SASH, giveLionMane, wearCartridgeBelt, wearOutfit, wearSash } from '../characters/outfits.js';
import { Battle } from './Battle.js';
import { CapturedRifle } from './CapturedRifle.js';
import { askari, capitano, soldato } from './Enemies.js';
import { Rally } from './Rally.js';
import { armRifle } from './Riflemen.js';

const LINES = text.adwa;
const NORTH = Math.PI; // toward the enemy
const SOUTH = 0;
const FACING_NORTH = 0; // the camera counts its turns from the other side
const FACING_SOUTH = Math.PI;
const FULL_SPEARS = 3;
const ROUNDS = 5;
const COLUMN_ALREADY_WALKED = 96; // metres of its road, when the level opens
const HILL_FRONT = -40; // where the army stops until the guns are taken
const MARKER_FROM = 26; // metres; closer enemies need no marker
const RIFLE_RANGE = 22;
const FIRST_LINE_PLACES = [
  [-3, 14],
  [3, 10],
  [12, 12],
  [8, 7],
];
const BOX_HEIGHT = 0.02; // how far the sitting pose is raised on an ammunition box

const STERN = { browDown: 0.5 };
const GENTLE = { smile: 0.4, browUp: 0.3 };
const AFRAID = { browUp: 0.9, wide: 0.5 };
const FIERCE = { browDown: 0.9, mouthOpen: 0.3 };
const TIRED = { browUp: 0.7, frown: 0.6 };

/** The road of the lost brigade, out of the eastern mountains and up the wrong hill. */
const COLUMN_ROUTE = [
  [84, 2],
  [60, -14],
  [40, -24],
  [22, -18],
  [4, -24],
  [-10, -36],
  [-2, -50],
  [2, -60],
];
const LOST_BRIGADES = [
  [62, -62],
  [84, 44],
  [-50, -104],
];

/**
 * Level Four, "Adwa", 1 March 1896: one night and one day.
 * The herder brings news of the lost brigade, leads his friends, shares water with friend and enemy, and learns that others will follow.
 */
export class LevelFour extends Battle {
  async run() {
    const { g } = this;
    this.guns = g.position;
    g.systems.push(this.guns);
    g.soundtrack.prepareVictory();
    await this.prepare();

    // For tests, ?chapter=7&part=noon starts in the middle.
    const parts = [
      ['night', () => this.night()],
      ['dawn', () => this.morning()],
      ['noon', () => this.noon()],
      ['field', () => this.lastField()],
      ['evening', () => this.evening()],
    ];
    const start = Math.max(
      0,
      parts.findIndex(([name]) => name === g.part),
    );
    if (start > 0) this.skipAhead({ onTheHill: start > 1 });
    for (const [, play] of parts.slice(start)) await play();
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
    g.hours = new Hours(g, 'night');
    this.lights = new NightLights(g.scene, g.terrain, { camp: PLACES.meadow, route: COLUMN_ROUTE, lost: LOST_BRIGADES });
    g.systems.push(this.lights);
    audio.mode = 'war';
    audio.drum(0.6, 48);

    for (const villager of [cast.kebede, cast.elder, cast.mother, cast.woman2, cast.desta]) this.sendAway(villager);
    const [enemies, horses] = await Promise.all([this.loadEnemies(), g.stable(), g.wait(4)]);
    Object.assign(this, enemies);
    [this.koster, this.dama] = horses;

    this.equipEveryone();
    this.placeEveryone();
    g.host.start();
    g.host.front = 150;
    this.m.chatT = Infinity; // the small talk of the village does not belong here
  }

  sendAway(person) {
    this.put(person, 60 + Math.random() * 8, 180, SOUTH);
    person.hidden = true;
  }

  async loadEnemies() {
    const { g } = this;
    const [firstLine, gunCrew, lastLine, officer, woundedAskari] = await Promise.all([
      Promise.all([
        soldato(g, 'v1', -3, 14, { range: RIFLE_RANGE }),
        soldato(g, 'v2', 3, 10, { range: RIFLE_RANGE }),
        soldato(g, 'v3', 12, 12, { range: RIFLE_RANGE }),
        soldato(g, 's1', 8, 8, { range: RIFLE_RANGE }),
      ]),
      Promise.all([
        soldato(g, 's2', -8, -54, { skill: 0.55, range: RIFLE_RANGE }),
        soldato(g, 's3', 8, -54.5, { skill: 0.55, range: RIFLE_RANGE }),
        soldato(g, 'c1', -2, -57, { hp: 95, skill: 0.55 }),
        soldato(g, 'c2', 5, -58, { hp: 95, skill: 0.5 }),
      ]),
      Promise.all([
        soldato(g, 's4', -8, -126, { skill: 0.6 }),
        soldato(g, 's5', 9, -127, { skill: 0.6 }),
        soldato(g, 's6', 0, -130, { skill: 0.6 }),
        soldato(g, 's7', -4, -124, { hp: 100, skill: 0.6 }),
      ]),
      capitano(g, 'officer', 2, -133, { hp: 380, name: 'Italian officer' }),
      askari(g, 'a4', -2, -57), // he does not fight here: Belay gives him water
    ]);
    for (const enemy of [...firstLine, ...gunCrew, ...lastLine, officer, woundedAskari]) {
      enemy.idle = enemy.rifle ? 'idle' : 'swordIdle';
      enemy.yaw = SOUTH;
      enemy.hidden = true;
      enemy.noLook = true;
    }
    return { firstLine, gunCrew, lastLine: [...lastLine, officer], officer, woundedAskari };
  }

  equipEveryone() {
    const { g } = this;
    const { player, cast } = g;
    const { gebre, zewde, worku, alemu, tariku } = cast;
    this.friends = [zewde, worku, alemu, tariku];
    zewde.backGun.visible = false;
    armRifle(zewde, { bayonet: false, range: 15 });
    zewde.skill = 0.7;
    worku.trail ||= new Trail(g.scene);
    for (const recruit of [alemu, tariku]) {
      recruit.weapon.removeFromParent();
      recruit.weapon = hold(recruit.ch, shotel());
    }
    for (const friend of [gebre, ...this.friends]) friend.idle = 'idle';

    wearOutfit(player, 'traveller');
    wearSash(player, DESTA_SASH);
    wearCartridgeBelt(player.ch);
    player.capturedRifle = new CapturedRifle(player);
    player.maxSpears = player.spears = FULL_SPEARS;
    this.gourd = hold(player.ch, waterGourd(), 'l');
    this.gourd.visible = false;
    this.shield = hold(player.ch, new THREE.Group().add(gasha(0.27)), 'l');
    this.shield.visible = false;
  }

  placeEveryone() {
    const { player, cast } = this.g;
    const { gebre, zewde, worku, alemu, tariku, woman3 } = cast;
    const { fire, meadow } = PLACES;
    const atFire = (person, x, z) => this.put(person, fire.x + x, fire.z + z, Math.atan2(-x, -z));
    atFire(player, 1.5, 0.9);
    atFire(gebre, -1.3, 0.8);
    this.put(woman3, 24, 152, -1.2);
    this.put(worku, -12, 139, 1.2);
    this.put(zewde, 10, 128, 0.4);
    this.put(alemu, -6, 152, 2);
    this.put(tariku, -7.6, 153, 1.6);
    this.koster.place(meadow.x + 9, meadow.z + 12, NORTH);
    this.dama.place(meadow.x + 12, meadow.z + 13, NORTH);
    this.koster.hold = this.dama.hold = true;
  }

  skipAhead({ onTheHill }) {
    const { g } = this;
    g.ui.hideCard();
    if (!onTheHill) {
      this.cine(false);
      return;
    }
    this.lights.putOut();
    this.guns.flag.visible = false;
    g.hours.turn('noon');
    this.takeShield();
    this.cine(false);
    for (const enemy of [...this.firstLine, ...this.gunCrew]) enemy.out = true;
    for (const friend of [g.cast.gebre, ...this.friends]) this.put(friend, (Math.random() - 0.5) * 14, -60, NORTH);
    this.put(g.player, 0, -57, NORTH);
    g.battlefield.jumpTo(-40);
    this.followers();
  }

  /* ---------------------------------------------------------------- the night */

  /** The enemy's lanterns, scattered over the hills, and Belay running in with the news. */
  async night() {
    const { g } = this;
    const { player, ui, cast } = g;
    const { gebre } = cast;
    const { news } = LINES;
    const { x, z } = PLACES.lookout;
    this.lights.showColumn(COLUMN_ALREADY_WALKED);
    this.shot([x + 3, z - 3, 6], [x + 5, z - 8, 7], [14, -34, -9], { time: 8, fov: 50 });
    ui.hideCard();
    await g.wait(5);

    this.put(gebre, 1, 114, NORTH);
    this.put(player, 1.4, 112.2, SOUTH);
    await this.m.talk(
      gebre,
      [
        ['me', news.lost, { mood: { wide: 0.7, browUp: 0.8, mouthOpen: 0.2 } }],
        [gebre, news.notMe, { mood: STERN }],
        ['me', news.whom, { mood: { browUp: 0.8 } }],
        [gebre, news.caller, { mood: GENTLE }],
      ],
      { stay: true },
    );
    ui.endSay();
    const { card } = LINES.dawn;
    await this.m.audience.play();
    ui.card(card.native, card.title, card.body, null, true);
    this.m.audience.leaveHall();
  }

  /* ---------------------------------------------------------------- the morning */

  async morning() {
    await this.firstLight();
    await this.valleyAndHill();
  }

  async firstLight() {
    const { g } = this;
    const { player, cast, ui, audio } = g;
    const { gebre, worku } = cast;
    const { dawn, rally } = LINES;
    this.cine();
    this.lights.putOut();
    g.hours.turn('dawn');
    g.soundtrack.setMarching(true);
    audio.mode = 'war';
    for (let i = 0; i < 4; i++) g.after(i * 0.9, () => audio.drum(1, 48));
    this.put(player, 2, 106, NORTH);
    this.put(gebre, 0.6, 104.6, 0.8);
    this.friends.forEach((friend, i) => this.put(friend, -3.5 + i * 3.2, 109.5 + (i % 2) * 1.2, NORTH));
    g.host.front = 104;
    await g.wait(g.part === 'dawn' ? 1 : 5);
    this.shot([16, 128, 7], [9, 118, 3.2], [2, 60, 12], { lookTo: [1.4, 105, 1.4], time: 7, fov: 48 });
    ui.hideCard();
    await g.wait(5.6);

    await this.m.talk(gebre, [[gebre, dawn.shield, { mood: GENTLE }]], { stay: true });
    this.takeShield();
    ui.flash(...dawn.flash);
    audio.drum(0.9, 55);
    await this.m.talk(gebre, [
      ['me', dawn.andYou, { mood: { browUp: 0.7 } }],
      [gebre, dawn.follow, { mood: { browDown: 0.4, smile: 0.4 } }],
      ['me', dawn.me, { mood: AFRAID }],
      [worku, dawn.complain, { mood: { smile: 0.8 } }],
    ]);

    this.cine();
    this.face(player, 0.85, 0.35);
    await this.say(player, dawn.cry, { mood: FIERCE });
    ui.flash(...rally.flash);
    audio.fury();
    this.cine(false);
    g.rig.yaw = FACING_NORTH;
    this.followers();
    this.offerKoster();
    g.host.front = 26;
    g.war.volley = 0.9;
  }

  /** Koster waits beside Belay: into the valley on horseback, or on foot, as the player likes. */
  offerKoster() {
    const { g, koster } = this;
    const { pos } = g.player;
    koster.place(pos.x + 2.6, pos.z + 0.6, NORTH);
    koster.hold = false;
    koster.follow = true;
    g.cavalry = true;
  }

  leaveKoster() {
    const { g, koster } = this;
    if (g.player.riding) g.player.riding.dismount(true);
    koster.follow = false;
    koster.hold = true;
    g.cavalry = false;
  }

  takeShield() {
    const { player } = this.g;
    this.shield.visible = true;
    player.shield = true;
    player.capturedRifle.equip(ROUNDS);
  }

  /** From here on the four friends fight at Belay's side and answer the call. */
  followers() {
    const { g } = this;
    const { gebre } = g.cast;
    gebre.weapon.visible = true;
    g.rally = new Rally(g);
    g.allies = [gebre, ...this.friends];
  }

  /** The guns look for Belay until the returned function is called. */
  startBombardment(pause) {
    const { g, guns } = this;
    let firing = true;
    const fireUntilStopped = async () => {
      for (let shot = 0; firing; shot++) {
        await g.wait(pause + Math.random() * 1.5);
        const { pos, out, riding, yaw } = g.player;
        const vel = riding ? { x: Math.sin(yaw) * riding.v, z: Math.cos(yaw) * riding.v } : g.player.vel;
        if (!firing || out || pos.z < -34) continue; // too close for the guns
        const x = pos.x + vel.x * 1.7 + (Math.random() - 0.5) * 6;
        const z = Math.max(-30, pos.z + vel.z * 1.7 + (Math.random() - 0.5) * 6);
        guns.fire(g, shot % guns.guns.length, x, z);
      }
    };
    fireUntilStopped();
    return () => {
      firing = false;
    };
  }

  /** The valley and the gun hill are one fight. Belay may ride straight to the guns, or clear the valley first. */
  async valleyAndHill() {
    const { g } = this;
    const { valley, rally, dawn, guns } = LINES;
    FIRST_LINE_PLACES.forEach((place, i) => this.put(this.firstLine[i], ...place, SOUTH));
    for (const enemy of [...this.firstLine, ...this.gunCrew]) {
      enemy.hidden = false;
      enemy.holds = true;
    }
    this.stopGuns = this.startBombardment(3.4);
    g.hours.turn('noon', 180);
    g.systems.push(this.advanceWithBelay);
    this.watchHill();
    await this.fightOn([...this.firstLine, ...this.gunCrew], ...valley.objective, {
      tips: [
        [dawn.rideHint, () => this.koster.rider === g.player, 9],
        [rally.hint, () => g.marks.rally, 12],
        [valley.shieldTip, () => g.marks.block, 10],
        [guns.rifleTip, () => g.marks.rifleShot, 12],
      ],
    });
    g.systems.splice(g.systems.indexOf(this.advanceWithBelay), 1);
    g.setMarker(null);
    await g.wait(1.2);
  }

  /** The army follows Belay forward, and the gold marker shows the nearest enemies who still stand. */
  advanceWithBelay = {
    update: () => {
      const { g } = this;
      const { player, battlefield } = g;
      battlefield.front = Math.min(battlefield.front, Math.max(HILL_FRONT, player.pos.z - 10));
      const standing = g.foes.filter((foe) => !foe.out).sort((a, b) => a.distTo(player) - b.distTo(player));
      const [nearest] = standing;
      g.setMarker(nearest && nearest.distTo(player) > MARKER_FROM ? { x: nearest.pos.x, z: nearest.pos.z, h: 2 } : null);
    },
  };

  /** What to do next depends on what is left. The guns fall silent as soon as their crew is beaten. */
  async watchHill() {
    const { g, guns } = this;
    const { valley, guns: lines } = LINES;
    const isBeaten = (group) => group.every((enemy) => enemy.out);
    await g.until(() => isBeaten(this.firstLine) || isBeaten(this.gunCrew));
    if (!isBeaten(this.gunCrew)) this.setObjective(lines.approach);
    else this.setObjective(valley.objective);
    await g.until(() => isBeaten(this.gunCrew));
    this.stopGuns();
    for (const gun of guns.guns) gun.userData.taken = true;
    guns.flag.visible = false;
    g.ui.flash(...lines.flash);
  }

  /* ---------------------------------------------------------------- noon */

  async noon() {
    await this.gebreFalls();
    await this.care();
  }

  /** A last shell from the valley behind. Gebre pushes Belay aside, and lives. */
  async gebreFalls() {
    const { g } = this;
    const { player, cast, audio } = g;
    const { gebre, woman3: almaz } = cast;
    const { wound } = LINES;
    this.leaveKoster();
    this.cine();
    g.allies = [];
    g.war.volley = 0.35;
    g.battlefield.jumpTo(-104); // the fight goes on in the field behind the hill
    g.soundtrack.setMarching(false);
    this.put(player, 0, -60, NORTH);
    this.put(gebre, 2.4, -58.6, NORTH - 0.6);
    this.friends.forEach((friend, i) => this.put(friend, -7 + i * 4.4, -54.4 - (i % 2), NORTH));
    this.shot([4.5, -64.6, 1.5], [3.9, -63.8, 1.5], [0.9, -59.4, 1.2], { time: 5, fov: 44 });
    await g.wait(1.2);
    const landed = g.war.shell(3.6, -61.4, { fuse: 1.8, r: 3.2, dmg: 0 });
    await this.say(gebre, wound.lookOut, { mood: FIERCE });
    g.ui.endSay();
    await landed;
    g.slowmo(0.35, 1);
    audio.mode = 'silent';
    gebre.idle = 'kneeling';
    gebre.ch.play('kneeling', 0.15);
    player.ch.once('hitHead', { fade: 0.06 });
    await g.wait(1.8);

    const [gebreSeat] = BOX_SEATS;
    this.seat(gebre, gebreSeat, -2.4);
    this.put(player, 1.5, -60.6, 0.75);
    this.shot([-0.5, -58.6, 1.4], [-0.2, -58.8, 1.35], [2.1, -60, 0.8], { time: 9, fov: 48 });
    await this.say(gebre, wound.onlyALeg, { mood: { browUp: 0.5, smile: 0.4, frown: 0.3 } });
    await this.say(player, wound.carryYou, { mood: TIRED });
    this.face(gebre, 0.95, 0.35);
    await this.say(gebre, wound.lookingAtYou, { mood: { browUp: 0.4, browDown: 0.2 } });
    this.shot([1.2, -60.8, 1.1], [1.0, -60.6, 1.2], [-1, -54.6, 1.3], { time: 4, fov: 50 });
    g.ui.endSay();
    await g.wait(2.6);

    this.put(almaz, 3.6, -58.4, -2.3);
    almaz.idle = 'idle';
    this.face(almaz, 0.95, -0.35);
    await this.say(almaz, wound.almazHere, { mood: GENTLE });
    this.cine(false);
    g.rig.yaw = FACING_SOUTH;
  }

  /** Water for several people, in any order. `thirsty` is a list of [person, conversation]; `objective(left)` names the goal. */
  async serve(thirsty, objective) {
    const { g } = this;
    const { player } = g;
    const waiting = new Map(thirsty);
    while (waiting.size) {
      this.setObjective(objective(waiting.size));
      let nearest = null;
      await g.until(() => {
        [nearest] = [...waiting.keys()].sort((a, b) => a.distTo(player) - b.distTo(player));
        g.interact = { npc: nearest, label: LINES.care.give };
        g.setMarker(nearest);
        return nearest.met;
      });
      nearest.met = false;
      g.interact = null;
      g.setMarker(null);
      await this.m.talk(nearest, waiting.get(nearest));
      waiting.delete(nearest);
    }
  }

  /** The water goes to whoever is thirsty, in any coat. */
  async care() {
    const { g } = this;
    const { cast } = g;
    const { tariku } = cast;
    const { care } = LINES;
    const { woundedAskari } = this;
    const [woundedSoldier] = this.gunCrew;
    const [, tarikuSeat, askariSeat, soldierSeat] = BOX_SEATS;
    this.disarmAndSeat(tariku, tarikuSeat, 0.8);
    this.disarmAndSeat(woundedAskari, askariSeat, 0.5);
    this.disarmAndSeat(woundedSoldier, soldierSeat, -0.6);
    this.shield.visible = false;
    this.gourd.visible = true;
    await this.serve(
      [
        [
          tariku,
          [
            [tariku, care.tarikuClosed, { mood: TIRED, still: true }],
            ['me', care.guess, { mood: GENTLE }],
            [tariku, care.tarikuDrinks, { mood: { smile: 0.6, browUp: 0.4 }, still: true }],
          ],
        ],
        [
          woundedAskari,
          [
            [woundedAskari, care.askariCoat, { mood: AFRAID, still: true }],
            ['me', care.belayGoats, { mood: { browUp: 0.4 } }],
            [woundedAskari, care.askariHome, { mood: TIRED, still: true }],
            ['me', care.mineToo, { mood: GENTLE }],
          ],
        ],
        [
          woundedSoldier,
          [
            [woundedSoldier, care.soldierWater, { mood: AFRAID, still: true }],
            ['me', care.noWord, { mood: { browUp: 0.6, frown: 0.2 } }],
            [woundedSoldier, care.thanks, { mood: { browUp: 0.8 }, still: true }],
          ],
        ],
      ],
      care.objective,
    );
    this.gourd.visible = false;
    this.shield.visible = true;
    await this.lineBends();
  }

  seat(person, [x, z], yaw) {
    this.put(person, x, z, yaw);
    person.sitY = BOX_HEIGHT;
    person.idle = 'sit';
    person.ch.play('sit', 0.1);
  }

  standUp(person) {
    person.sitY = 0;
    person.idle = 'idle';
  }

  /** Wounded, unarmed and out of the fight. */
  disarmAndSeat(person, place, yaw) {
    person.foe = null;
    person.out = false;
    person.state = 'free';
    person.isEnemy = false;
    person.hidden = false;
    person.ch.release(0.1);
    this.seat(person, place, yaw);
    person.ch.setMood(TIRED);
    if (person.weapon) person.weapon.visible = false;
    if (person.rifle) person.update = Object.getPrototypeOf(person).update; // the rifle stays where it fell
  }

  async lineBends() {
    const { g } = this;
    const { player, cast } = g;
    const { gebre, zewde } = cast;
    const { bend } = LINES;
    this.cine();
    this.put(player, 1.5, -60.8, 0.75);
    this.put(zewde, -0.4, -61.6, 1);
    this.face(zewde, 0.9, 0.35);
    await this.say(zewde, bend.line, { mood: { wide: 0.5, browDown: 0.5 } });
    this.face(gebre, 0.95, 0.35);
    await this.say(gebre, bend.lookAway, { mood: STERN });
    g.ui.endSay();
    this.face(player, 0.8, 0.35);
    for (let i = 0; i < 4; i++) g.after(i * 0.8, () => g.audio.drum(0.8, 48));
    await g.wait(1.8);
    await this.say(player, bend.drums, { mood: { browUp: 0.4 } });
    await this.say(gebre, bend.answer, { mood: { smile: 0.4, browDown: 0.3 } });
    this.cine(false);
    g.rig.yaw = FACING_NORTH;
  }

  /* ---------------------------------------------------------------- the last field */

  async lastField() {
    const { g, officer } = this;
    const { player, cast } = g;
    const { zewde, worku, alemu, tariku } = cast;
    const { field, rally } = LINES;
    g.soundtrack.setMarching(true);
    g.audio.mode = 'war';
    g.war.volley = 1.4;
    g.host.front = -118;
    this.standUp(tariku);
    tariku.weapon.visible = true;
    g.allies = this.friends;
    for (const enemy of this.lastLine) enemy.hidden = false;
    this.advance([
      [zewde, 7, -108],
      [worku, -5, -109],
      [alemu, 12, -107],
      [tariku, -10, -108],
    ]);
    this.setObjective(field.approach);
    this.offerKoster();
    g.ui.hint(LINES.dawn.rideHint, 9);
    g.setMarker({ x: 3, z: -112, h: 2 });
    await g.until(() => player.pos.z < -106);
    g.setMarker(null);

    this.leaveKoster();
    this.cine();
    this.put(player, 0, -112, NORTH);
    this.put(officer, 1, -127, SOUTH);
    this.face(officer, 1.1, 0.35);
    await this.say(officer, field.boy, { mood: { browDown: 0.6, wide: 0.3 } });
    this.shot([2.2, -114.6, 1.1], [1.6, -114.2, 1.25], [-0.2, -111.6, 1.3], { time: 6, fov: 44 });
    await this.say(player, field.pasture, { mood: { browDown: 0.7, smile: 0.2 } });
    g.ui.flash(...rally.flash);
    g.audio.fury();
    this.cine(false);
    g.rig.yaw = FACING_NORTH;
    this.offerKoster();
    await this.fightOn(this.lastLine, ...field.objective, {
      tips: [
        [field.rallyTip, () => g.marks.rally, 10],
        [field.counterTip, () => g.marks.counter, 12],
      ],
    });
  }

  /* ---------------------------------------------------------------- the evening */

  async evening() {
    const { g } = this;
    this.leaveKoster();
    const { player, cast, ui, audio } = g;
    const { gebre, woman3: almaz, zewde } = cast;
    const { victory } = LINES;
    const { x, z } = PLACES.gunHill;
    this.cine();
    g.allies = [];
    g.rally = null;
    g.war.volley = 0;
    g.host.front = -48;
    g.battlefield.win();
    for (const enemy of [...this.firstLine, ...this.gunCrew, ...this.lastLine, this.woundedAskari]) enemy.hidden = true;
    g.hours.turn('evening');
    g.soundtrack.setMarching(false);
    g.soundtrack.setCelebrating(true);
    ui.flash(...victory.flash);
    this.put(player, x, z, 0.4);
    this.put(gebre, x + 1, z + 1.3, -2.5);
    this.standUp(gebre);
    this.put(almaz, x + 3.6, z + 2.6, -2.4);
    this.friends.forEach((friend, i) => {
      this.put(friend, x - 4.4 + i * 1.7, z + 3.8 + (i % 2) * 0.8, NORTH - 0.2);
      friend.idle = 'cheer';
    });
    this.shot([x + 13, z - 13, 8], [x + 7, z - 7, 3], [x - 4, z + 6, 2], { time: 8, fov: 50 });
    await g.wait(3.6);
    await this.say(zewde, victory.shout, { mood: { smile: 1, mouthOpen: 0.4 } });
    for (const friend of this.friends) friend.idle = 'idle';
    audio.mode = 'silent';

    await this.m.talk(
      gebre,
      [
        ['me', victory.horseName, { mood: { browUp: 0.8, smile: 0.3 } }],
        [gebre, victory.asHeDoes, { mood: GENTLE }],
        ['me', victory.onlyWater, { mood: { browUp: 0.7 } }],
        [gebre, victory.hero, { mood: { smile: 0.5, browUp: 0.3 } }],
        [gebre, victory.mane, { mood: GENTLE }],
      ],
      { stay: true },
    );
    ui.endSay();
    await this.crown();

    g.soundtrack.setCelebrating(false); // silence for the dead, until the birds come back
    await this.m.talk(
      gebre,
      [
        ['me', victory.soMany, { mood: TIRED }],
        [gebre, victory.remember, { mood: TIRED }],
        [gebre, victory.quiet, { mood: { browUp: 0.4 } }],
      ],
      { stay: true },
    );
    ui.endSay();
    audio.mode = 'calm'; // the birds come back
    player.ch.setMood({ browUp: 0.6 });
    this.face(player, 0.85, 0.3, 0, 8);
    await g.wait(4.5);
    await this.say(player, victory.birds, { mood: { smile: 0.8, browUp: 0.6 } });
    await this.say(gebre, victory.home, { mood: { smile: 0.6, browUp: 0.4 } });
    ui.endSay();
  }

  /** Gebre's own lion mane goes onto Belay's shoulders, with a new cape. */
  async crown() {
    const { g } = this;
    const { player, ui, audio, cast } = g;
    const { x, z } = PLACES.gunHill;
    player.posture = 'kneeling';
    this.shot([x - 1.8, z + 2, 1.4], [x - 1.5, z + 1.7, 1.3], [x + 0.3, z + 0.4, 1], { time: 4, fov: 44 });
    await g.wait(2);
    giveLionMane(cast.gebre.ch, player.ch);
    wearOutfit(player, 'hero');
    audio.drum(1, 50);
    await g.wait(1.6);
    player.posture = null;
    player.ch.setMood({ browDown: 0.2, smile: 0.4 });
    ui.flash(...LINES.victory.maneFlash);
    audio.fury();
    this.shot([x + 1.0, z + 3.0, 1.0], [x + 0.6, z + 2.3, 1.2], [x, z, 1.25], { time: 6, fov: 40 });
    this.put(cast.gebre, x + 1.7, z + 0.9, -2);
    await g.wait(4.8);
  }

  async ending() {
    const { g } = this;
    const { x, z } = PLACES.gunHill;
    g.save({ level: Math.max(g.store.level || 0, 4) });
    g.soundtrack.setCelebrating(true);
    g.talking = true;
    g.player.control = false;
    this.shot([x + 5, z - 5, 3], [x + 15, z - 17, 8], [x, z, 1.5], { time: 14, fov: 48 });
    await g.wait(3);
    const next = levelAfter('adwa');
    this.endCard(LINES.ending, [levelLabel(next), () => g.goLevel(next.chapter)]);
  }
}
