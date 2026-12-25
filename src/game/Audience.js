import { text } from '../text/index.js';
import { Character } from '../characters/Character.js';
import { DESTA_SASH, wearOutfit, wearSash } from '../characters/outfits.js';
import { RoyalCall } from './RoyalCall.js';

const KNEELING = { rest: 'kneeling', talk: 'kneeling' };
const BELAY = { name: 'Belay', title: 'በላይ' };
const AWED = { browUp: 0.9, wide: 0.5 };

/** The night before Adwa: the herder kneels before the Emperor whose call opened the game. */
export class Audience extends RoyalCall {
  async prepare() {
    await super.prepare();
    // Belay cannot leave the world outside, so a second Belay, dressed the same, waits here.
    const belay = await Character.create('boy');
    wearOutfit({ ch: belay }, 'traveller');
    wearSash({ ch: belay }, DESTA_SASH);
    this.court.add(belay, 0, 2.35, Math.PI, 'kneeling');
    this.belay = belay;
  }

  async play() {
    const { g, court, belay } = this;
    const { empress, lines } = text.adwa.audience;
    this.enterHall();
    court.emperor.look = court.empress.look = court.at(0, 1.0, 2.35);
    belay.look = court.at(-0.5, 1.6, -0.3);
    belay.setMood(AWED);
    this.film(this.shots.arrival);
    this.beatDrum(2, 0.4);
    await g.wait(4.2);

    const speakers = {
      emperor: [court.emperor, text.call.menelik],
      empress: [court.empress, empress],
      belay: [belay, BELAY, KNEELING],
    };
    for (const { who, shot, say } of lines) {
      const [ch, title, poses] = speakers[who];
      this.film(this.shots[shot]);
      await this.speak(ch, title, undefined, say, poses);
    }
    g.ui.endSay();
  }

  planShots() {
    const at = (...point) => this.court.at(...point);
    return {
      ...super.planShots(),
      arrival: { from: at(1.5, 2.1, 5.1), to: at(1.1, 1.6, 4.7), lookFrom: at(-0.1, 1.1, 0.6), time: 6, fov: 52 },
      belay: { from: at(-1.0, 1.0, 0.45), to: at(-0.8, 0.9, 0.65), lookFrom: at(0, 0.42, 2.0), time: 9, fov: 42 },
      belayClose: { from: at(0.5, 0.62, 0.95), to: at(0.42, 0.6, 1.08), lookFrom: at(0, 0.44, 1.95), time: 9, fov: 38 },
    };
  }
}
