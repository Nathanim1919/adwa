import * as THREE from 'three';
import { eskista, PHRASE } from '../characters/dancing.js';
import { text } from '../text/index.js';
import { WayOut } from './WayOut.js';

const APART = 1.05; // each dancer stands this far from the middle
const ALONE = 0.85; // how lively Alemu dances while he waits for someone to join him
const DURING_A_FIGHT = 0.1; // how loud the feast is then
const KINDNESS = 0.17; // a step this many seconds off the beat still counts
const DANCE_KEYS = ['jump', 'attack', 'interact'];
const PRAISE = ['እሰይ!', 'ጎበዝ!', 'በርታ!'];
const HORSE_WAITS_AT = { x: 9.6, z: 3.4, yaw: -2.2 };

/** Two dance in the middle and the whole village claps. Belay may join Alemu, leave when he likes, and come back. Nobody can fail. */
export class FeastDance {
  constructor(game, mission, festival, mare) {
    this.g = game;
    this.m = mission;
    this.festival = festival;
    this.mare = mare;
    this.dancing = new Map(); // who dances now -> with how much energy
    this.spirit = 0;
    this.lastBeat = null;
  }

  /** The circle forms and Alemu begins without him. The music is heard from far away and grows as Belay comes closer. */
  begin() {
    const { g, festival } = this;
    this.isMine = true;
    festival.formCircle();
    g.children.restTag(true);
    this.placeAlemu();
    g.systems.push(this);
  }

  async dance() {
    const { g, m, festival, alemu } = this;
    const { player } = g;
    const { circle, farewell, hint } = text.newYear;
    const speakers = { alemu, me: 'me' };
    const spoken = (lines) => lines.map(({ who, say, mood }) => [speakers[who], say, { mood, still: true }]);
    const wayOut = (this.wayOut = new WayOut(g, text.wayOut.dance));

    this.spirit = 0;
    this.stepIn();
    await m.talk(alemu, spoken(circle), { stay: true, wayOut });
    g.ui.endSay();
    g.ui.cine(false);
    document.body.classList.add('dancing');
    player.weapon.visible = false;
    player.tail.mesh.visible = player.ch.root.visible = true;
    g.ui.objective('');

    for (const [who, shot] of this.planRounds()) {
      if (wayOut.taken) break;
      await this.phrase(who, shot, hint);
    }

    document.body.classList.remove('dancing');
    g.ui.instruct('');
    this.dancing.clear();
    this.rest();
    if (!wayOut.taken) await this.takeApplause(wayOut);
    await m.talk(alemu, spoken(farewell), { stay: true, wayOut });
    wayOut.close();
    m.endTalk();
    this.mare.hold = false;
    this.dancing.set(alemu, ALONE);
    if (!wayOut.taken) g.gifts.give('dance');
  }

  async takeApplause(wayOut) {
    const { g, festival } = this;
    festival.cheer(true);
    g.ui.cine(true);
    g.rig.play(this.shot([5.2, 3.4, 5.4], [4.4, 2.7, 4.4], 1.1, 5, 52));
    await wayOut.wait(3);
    festival.cheer(false);
  }

  get alemu() {
    return this.g.cast.alemu;
  }

  placeAlemu() {
    const { alemu, festival } = this;
    this.alemuBefore = { pos: alemu.pos.clone(), yaw: alemu.yaw, idle: alemu.idle, armed: alemu.weapon.visible };
    const spot = festival.around(festival.entrance + Math.PI, APART);
    alemu.pos.set(spot.x, spot.y, spot.z);
    alemu.yaw = festival.entrance;
    alemu.idle = 'idle';
    alemu.weapon.visible = false;
    alemu.ch.setMood({ smile: 1 });
    this.dancing.set(alemu, ALONE);
  }

  /** Belay gets down and stands in the middle, facing Alemu. */
  stepIn() {
    const { g, mare, festival, alemu } = this;
    const { player } = g;
    player.control = false;
    player.riding?.dismount(true);
    mare.place(HORSE_WAITS_AT.x, HORSE_WAITS_AT.z, HORSE_WAITS_AT.yaw);
    mare.hold = true;
    const spot = festival.around(festival.entrance, APART);
    player.free();
    player.pos.set(spot.x, spot.y, spot.z);
    player.vel.set(0, 0, 0);
    player.yaw = festival.entrance + Math.PI;
    this.dancing.clear();
    this.rest();
    alemu.face(player.pos);
  }

  /** Work of the dance leaves the hips lowered; standing still needs them back. */
  rest() {
    for (const { ch } of [this.alemu, this.g.player]) ch.model.position.set(0, 0, 0);
  }

  planRounds() {
    const { player } = this.g;
    const alemu = this.alemu;
    return [
      [[alemu], this.shot([2.5, 1.35, 0.9], [2.0, 1.4, 0.4], 0.95, 6, 44, -0.9)],
      [[player], this.shot([-2.4, 1.2, -0.9], [-1.9, 1.25, -0.3], 0.85, 6, 44, 0.9)],
      [[alemu, player], this.shot([3.0, 1.3, 0.4], [5.6, 4.6, 5.4], 0.95, 6, 50)],
    ];
  }

  /**
   * A camera move inside the circle: [aside, height, toward the entrance] in metres from the middle.
   * `focus` moves the view along the line between the dancers, toward Belay when positive.
   */
  shot(from, to, lookHeight, time, fov, focus = 0) {
    const { centre, entrance } = this.festival;
    const at = ([aside, height, ahead]) => {
      const x = centre.x + Math.sin(entrance) * ahead + Math.cos(entrance) * aside;
      const z = centre.z + Math.cos(entrance) * ahead - Math.sin(entrance) * aside;
      return new THREE.Vector3(x, this.g.terrain.height(x, z) + height, z);
    };
    return { from: at(from), to: at(to), lookFrom: at([0, lookHeight, focus * APART]), time, fov };
  }

  /** Eight beats for one dancer, or for both. */
  async phrase(who, shot, hint) {
    const { g, festival } = this;
    const { player } = g;
    const end = Math.ceil(festival.beat / PHRASE + 0.25) * PHRASE + PHRASE;
    const isMyTurn = who.includes(player);
    this.dancing.clear();
    this.rest();
    for (const dancer of who) this.dancing.set(dancer, dancer === player ? this.myEnergy : 1);
    this.isMyTurn = isMyTurn;
    g.ui.instruct(isMyTurn ? hint.dance : hint.watch);
    g.rig.play(shot);
    await g.until(() => festival.beat >= end || this.wayOut.taken);
    this.isMyTurn = false;
  }

  get myEnergy() {
    return 0.55 + 0.45 * Math.min(1, this.spirit);
  }

  /** Runs every frame, after the animations: the dance is laid over them. */
  update() {
    const { g, festival } = this;
    if (g.stageOpen) return;
    const { beat } = festival;
    const gap = Math.hypot(g.player.pos.x - festival.centre.x, g.player.pos.z - festival.centre.z);
    g.soundtrack.setFeast(g.combat ? DURING_A_FIGHT : THREE.MathUtils.clamp(1.1 - gap / 85, 0.1, 1));

    if (this.isMyTurn) this.listen(beat);
    for (const [dancer, energy] of this.dancing) eskista(dancer.ch, beat, dancer === g.player ? this.myEnergy : energy);
    g.ui.showBeat(this.isMyTurn ? beat : null);
  }

  /** A press on the beat lifts the dance. A press beside it costs nothing. */
  listen(beat) {
    const { g, festival } = this;
    if (!DANCE_KEYS.some((key) => g.input.hit(key))) return;
    const nearest = Math.round(beat);
    if (festival.offBeat > KINDNESS || nearest === this.lastBeat) return;
    this.lastBeat = nearest;
    this.spirit += 0.12;
    g.ui.beatHit();
    if (nearest % 4 === 0) g.ui.flash(PRAISE[(nearest / 4) % PRAISE.length]);
  }

  /** While the Emperor's call hides the village, the feast ends and everyone goes home. */
  end() {
    const { g, festival, alemu, alemuBefore } = this;
    if (!this.isMine) return;
    this.isMine = false;
    g.systems.splice(g.systems.indexOf(this), 1);
    g.soundtrack.setFeast(0);
    g.children.restTag(false);
    festival.close();
    alemu.pos.copy(alemuBefore.pos);
    alemu.yaw = alemuBefore.yaw;
    alemu.idle = alemuBefore.idle;
    alemu.weapon.visible = alemuBefore.armed;
  }
}
