import { text } from '../text/index.js';

const HEALTH = 100;
const BLESSING = 20; // more health
const PRACTISED_ARM = 1.1; // times the harm of each blow

/** What Belay takes with him from the things he chose to do on the first morning: `dance`, `story`, `lesson`. They stay for the whole game. */
export class Gifts {
  constructor(game) {
    this.g = game;
  }

  has(name) {
    return Boolean(this.g.store.gifts?.[name]);
  }

  give(name) {
    const { g } = this;
    if (this.has(name)) return;
    g.save({ gifts: { ...g.store.gifts, [name]: true } });
    this.carry();
    const { flash, hint } = text.gifts[name];
    g.ui.flash(...flash);
    g.ui.hint(hint, 7);
    g.audio.objective();
  }

  /** Called when a level begins, and whenever a gift is added. */
  carry() {
    const { player } = this.g;
    player.maxHp = HEALTH + (this.has('story') ? BLESSING : 0);
    player.hp = player.maxHp;
    if (this.has('dance')) player.courage = 100;
  }

  get strength() {
    return this.has('lesson') ? PRACTISED_ARM : 1;
  }
}
