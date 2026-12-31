import { text } from '../text/index.js';

/** A way out of any scene: one key, or a button for fingers. Whoever takes it goes straight on. */
export class WayOut {
  constructor(game, label = text.wayOut.scene) {
    this.g = game;
    this.taken = false;
    game.ui.offerWayOut(label, () => this.take());
  }

  take() {
    if (this.g.paused) return;
    this.taken = true;
    this.g.ui.finishLine();
  }

  /** Waits this long, or until the player has had enough. */
  wait(seconds) {
    const { g } = this;
    const end = g.time + seconds;
    return g.until(() => this.taken || g.time >= end);
  }

  close() {
    this.g.ui.offerWayOut(null);
  }
}
