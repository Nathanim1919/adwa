import { text } from '../text/index.js';

const PAUSE_SECONDS = 14;
const COURAGE_SECONDS = 7;
const HEARD_WITHIN = 9; // metres in which enemies lose their step
const FLINCH_SECONDS = 1;

/** Belay's call to the four friends who follow: the fallen get up, all of them press on, and close enemies falter. */
export class Rally {
  constructor(game) {
    this.g = game;
    this.readyAt = 0;
    this.endsAt = 0;
  }

  /** While the call is in their ears, friends strike twice as hard. */
  get strength() {
    return this.g.time < this.endsAt ? 2 : 1;
  }

  call() {
    const { g } = this;
    if (g.time < this.readyAt) {
      g.ui.hint(text.adwa.rally.notYet, 2);
      return;
    }
    this.readyAt = g.time + PAUSE_SECONDS;
    this.endsAt = g.time + COURAGE_SECONDS;
    g.marks.rally = true;
    g.ui.flash(...text.adwa.rally.flash);
    g.audio.fury();
    g.audio.drum(1, 50);
    for (const friend of g.allies) this.hearten(friend);
    for (const foe of g.foes) this.startle(foe);
    g.battlefield?.rally(g.player.pos);
  }

  hearten(friend) {
    if (friend.fallen) return;
    const wasDown = friend.out;
    friend.hp = friend.maxHp;
    friend.out = false;
    if (wasDown) {
      friend.free();
      friend.ch.once('getUp', { speed: 1.5, fade: 0.2, out: 0.25 });
    }
    if (friend.ai) friend.ai.t = 0;
  }

  startle(foe) {
    if (foe.out || foe.state !== 'free' || foe.distTo(this.g.player) > HEARD_WITHIN) return;
    foe.release();
    foe.hush?.();
    foe.state = 'stun';
    foe.stunT = FLINCH_SECONDS;
    foe.ch.once('hitChest', { speed: 0.9, fade: 0.08, hold: true });
  }
}
