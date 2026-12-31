import * as THREE from 'three';
import { CALL } from '../data/call.js';
import { text } from '../text/index.js';
import { Court } from '../world/Court.js';
import { PLACES } from '../world/layout.js';
import { ClosedSet } from './ClosedSet.js';
import { WayOut } from './WayOut.js';

const DRUM_PITCH = 52;
const SECONDS_BETWEEN_BEATS = 0.95;
const CARD_SECONDS = 4;

/** What ends the peace of the village: Emperor Menelik II, with Empress Taytu beside him, calls his people. */
export class RoyalCall {
  constructor(game) {
    this.g = game;
  }

  /** Slow work, done behind the loading screen so that the story starts at once. */
  async prepare() {
    const { g } = this;
    const { x, z } = PLACES.court;
    this.court = await Court.create({ crowded: g.quality !== 'low' });
    this.set = new ClosedSet(g, this.court);
    this.set.prepare(new THREE.Vector3(x, g.terrain.height(x, z) + 1.6, z));
    this.shots = this.planShots();
  }

  /** `onHidden` is the moment to change the village unseen. */
  async play({ onHidden }) {
    const { g } = this;
    const { ui } = g;
    const { opening } = text.call;
    const wayOut = new WayOut(g);

    g.talking = true;
    ui.cine(true);
    ui.card(opening.native, opening.title, opening.body, null, true);
    this.beatDrum(4);
    onHidden();
    await wayOut.wait(CARD_SECONDS);
    this.enterHall();
    await this.showHall(wayOut);
    wayOut.close();
    this.leaveHall();
  }

  async showHall(wayOut) {
    const { g, court, shots } = this;
    const { ui } = g;
    this.film(shots.hall);
    await g.wait(0.3); // one moment for the light and the camera to settle
    ui.hideCard();
    if (!wayOut.taken) this.beatDrum(3);
    await wayOut.wait(4);
    const views = [shots.emperor, shots.together, shots.emperorClose];
    for (const [i, view] of views.entries()) {
      if (wayOut.taken) break;
      this.film(view);
      await this.speak(court.emperor, text.call.menelik, CALL[i], text.call.lines[i]);
    }
    ui.endSay();
  }

  enterHall() {
    const { court } = this;
    this.set.open();
    court.emperor.setMood({ browDown: 0.35 });
    court.empress.setMood({ browDown: 0.05, smile: 0.25 });
    court.emperor.look = court.at(-0.4, 3.6, 5); // over the heads of the people in front of them
    court.empress.look = court.at(0.5, 3.3, 5);
  }

  leaveHall() {
    this.g.ui.hideCard();
    this.set.close();
    this.court = null;
  }

  planShots() {
    const at = (...point) => this.court.at(...point);
    return {
      hall: { from: at(0.7, 2.5, 5.0), to: at(0.15, 1.9, 4.7), lookFrom: at(0, 1.7, -0.4), lookTo: at(0, 1.35, -0.4), time: 6, fov: 58 },
      together: { from: at(0.1, 1.75, 3.9), to: at(0, 1.72, 3.4), lookFrom: at(0, 1.2, -0.4), time: 10, fov: 42 },
      emperor: { from: at(-0.35, 1.75, 2.1), to: at(-0.5, 1.75, 1.75), lookFrom: at(-0.86, 1.38, -0.35), time: 9, fov: 42 },
      emperorClose: { from: at(-0.45, 1.72, 1.5), to: at(-0.55, 1.72, 1.25), lookFrom: at(-0.86, 1.46, -0.1), time: 9, fov: 38 },
      empress: { from: at(0.45, 1.6, 1.45), to: at(0.55, 1.6, 1.2), lookFrom: at(0.86, 1.28, -0.1), time: 9, fov: 38 },
    };
  }

  film(shot) {
    this.g.rig.play(shot);
  }

  /** One line of someone in the hall. `original` is only needed for words that are not in amharic.js. */
  async speak(ch, { name, title }, original, translation, { rest: resting = 'sit', talk = 'sitTalk' } = {}) {
    const { ui } = this.g;
    const rest = () => {
      ch.talking = false;
      ch.play(resting, 0.6);
    };
    ch.talking = true;
    ch.play(talk, 0.5);
    ui.onTyped = rest;
    await ui.say(name, title, translation, { original });
    rest();
  }

  beatDrum(beats, volume = 0.75) {
    for (let i = 0; i < beats; i++) {
      this.g.after(0.3 + i * SECONDS_BETWEEN_BEATS, () => {
        this.g.audio.drum(volume, DRUM_PITCH);
        this.court?.strikeDrum();
      });
    }
  }
}
