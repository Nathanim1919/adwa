import * as THREE from 'three';
import { text } from '../text/index.js';
import { PLACES } from '../world/layout.js';
import { TaleStage } from '../world/TaleStage.js';
import { ClosedSet } from './ClosedSet.js';

const STAGE_HEIGHT = 60; // metres above the hills, where no camera of the game ever looks
const FIRELIGHT = { sun: 0.7, surroundings: 0.6 }; // share of daylight left on the stage
const SKIP_KEY = 'Backspace';

/** The old man's story at the fire: what the ancestors made, how it was kept, and how to keep it now. */
export class FiresideTale {
  constructor(game, mission) {
    this.g = game;
    this.m = mission;
    this.skipped = false;
  }

  /** Slow work, done behind the loading screen. */
  async prepare() {
    const { g } = this;
    const { x, z } = PLACES.court;
    this.stage = await TaleStage.create({ crowded: g.quality !== 'low' });
    this.set = new ClosedSet(g, this.stage);
    this.set.prepare(new THREE.Vector3(x, g.terrain.height(x, z) + STAGE_HEIGHT, z));
    this.shots = this.planShots();
  }

  async tell(elder) {
    const { cast } = this.g;
    const speakers = { elder, girl: cast.kidA, boy: cast.kidB };
    const atFire = (lines) => lines.map(({ who, say, original, mood }) => [speakers[who] || 'me', say, { mood, original, still: true }]);

    await this.m.talk(elder, atFire(text.tale.opening), { stay: true });
    await this.showPictures(speakers);
    await this.m.talk(elder, atFire(text.tale.closing));
  }

  async showPictures(speakers) {
    const { g, stage } = this;
    const skip = (event) => {
      if (event.code === SKIP_KEY) this.skip();
    };
    addEventListener('keydown', skip);
    this.dim();
    this.set.open();

    for (const { picture, lines } of text.tale.pictures) {
      if (this.skipped) break;
      stage.show(picture);
      g.audio.drum(0.4, 58);
      for (const [i, line] of lines.entries()) {
        if (this.skipped) break;
        stage.turnTo(i);
        const shots = this.shots[picture];
        if (shots[i]) g.rig.play(shots[i]);
        const { name, title } = speakers[line.who];
        await g.ui.say(name, title, line.say, { original: line.original, skip: () => this.skip() });
      }
    }

    g.ui.endSay();
    this.set.close();
    this.brighten();
    removeEventListener('keydown', skip);
  }

  /** Straight to the end of the story. The three ways are never skipped with it. */
  skip() {
    if (this.g.paused) return;
    this.skipped = true;
    this.g.ui.advance?.(); // finishes the typing
    this.g.ui.advance?.(); // and closes the line
  }

  dim() {
    const { g } = this;
    this.daylight = { sun: g.atmo.sun.intensity, surroundings: g.scene.environmentIntensity, mood: g.moodV };
    g.atmo.sun.intensity *= FIRELIGHT.sun;
    g.scene.environmentIntensity *= FIRELIGHT.surroundings;
    g.moodV = 1;
    g.setMood(1);
  }

  brighten() {
    const { g, daylight } = this;
    g.atmo.sun.intensity = daylight.sun;
    g.scene.environmentIntensity = daylight.surroundings;
    g.moodV = daylight.mood;
    g.setMood(0);
  }

  /** One camera move for each line; a line without one keeps the shot before it. */
  planShots() {
    const at = (...point) => this.stage.at(...point);
    const shot = (from, to, lookFrom, lookTo, time, fov) => ({
      from: at(...from),
      to: at(...to),
      lookFrom: at(...lookFrom),
      lookTo: at(...lookTo),
      time,
      fov,
    });
    return {
      aksum: [
        shot([-13, 1.6, 25], [-10, 1.8, 24], [-1, 3, 2], [0, 5, 0], 11, 56),
        shot([6.5, 1.5, 21], [5.2, 1.6, 19.5], [-0.5, 0.6, 9], [-0.5, 2.4, 6], 11, 52),
        shot([-3.5, 0.9, 27], [-2.5, 1.2, 30], [0, 3.5, 0], [0, 5, 0], 9, 58),
      ],
      lalibela: [
        shot([10, 28, 15], [8, 25, 13], [0, 7, 3.5], [0, 7, 3], 12, 46),
        shot([8.8, 4.2, 9.2], [7.4, 5.4, 9.4], [0, 5, 0], [0, 6, 0], 12, 62),
      ],
      letters: [
        shot([0, 4.6, 3.6], [0, 4.2, 3.2], [0, 0, 0.7], [0, 0, 0.6], 10, 56),
        shot([-1.8, 2.2, 2.4], [1.4, 2.2, 2.4], [-1.5, 0, 0.3], [1.2, 0, 0.2], 12, 52),
      ],
      table: [
        shot([1.2, 3.3, 4.4], [0.4, 3.1, 4.2], [0, 0.1, 0.5], [0, 0.1, 0.5], 12, 44),
        shot([-0.35, 1.9, 3.1], [0.25, 1.85, 3.0], [0, 0.45, 0], [0, 0.45, 0], 12, 46),
      ],
      tewodros: [
        shot([-0.2, 3.3, 7.2], [0.3, 3.2, 6.8], [4.2, 1.9, 3.6], [4.4, 2.0, 3.4], 13, 50),
        shot([3.5, 2.95, 7.3], [3.3, 3, 7.0], [1.9, 2.95, 4.95], [1.9, 3, 4.95], 12, 28),
        shot([6.5, 3.6, 8.5], [2.6, 3.6, 7.8], [0, 1.5, -0.5], [-1.2, 1.7, 0], 16, 50),
        shot([-0.7, 2.5, 6.4], [-0.9, 2.55, 6], [-2, 2.6, 1.6], [-2, 2.55, 2], 9, 34),
        shot([-1.0, 2.9, 5.2], [-1.15, 2.95, 5], [-2, 2.95, 3.25], [-2, 3, 3.25], 14, 34),
        shot([4.4, 2.5, 8.2], [3.8, 2.7, 7.4], [1.4, 2.8, 4.4], [1.6, 2.9, 4.6], 14, 40),
        null,
        shot([-3.2, 4.6, 9.5], [-4.4, 6.4, 14], [2, 3, 0], [5, 3.4, -6], 18, 52),
      ],
      defenders: [
        shot([-9, 2.6, 10], [-6, 2.8, 9], [0, 3.1, 0], [0, 3.2, 0], 12, 46),
        shot([-3.2, 4.5, 3.6], [2.4, 4.5, 3.6], [-2.8, 4.15, 0], [2.0, 4.15, 0], 14, 44),
        shot([0, 3.2, 8], [0, 3.0, 11], [0, 3.1, 0], [0, 3.4, 0], 10, 48),
      ],
    };
  }
}
