import * as THREE from 'three';
import { text } from '../text/index.js';
import { PLACES } from '../world/layout.js';
import { TaleStage } from '../world/TaleStage.js';
import { MAQDALA_AT as onMaqdala } from '../world/tale/Maqdala.js';
import { ClosedSet } from './ClosedSet.js';

const STAGE_HEIGHT = 60; // metres above the hills, where no camera of the game ever looks
const THUD = 0.5; // how much the ground shakes when a great stone drops into its place
const SKIP_KEY = 'Backspace';

/** The old man's story at the fire: what the ancestors made, how it was kept, and how to keep it now. */
export class FiresideTale {
  constructor(game, mission) {
    this.g = game;
    this.m = mission;
    this.skipped = false;
    this.onVillageHidden = null; // the moment to change the village unseen
  }

  /** Slow work, done behind the loading screen. */
  async prepare() {
    const { g } = this;
    const { x, z } = PLACES.court;
    this.stage = await TaleStage.create({ crowded: g.quality !== 'low' });
    this.stage.onThud = () => g.rig.shake(THUD);
    const sounds = { shot: () => g.audio.shot(), thunder: () => g.audio.boom(120, 1.6) };
    this.stage.onSound = (sound) => sounds[sound]();
    this.set = new ClosedSet(g, this.stage);
    this.set.prepare(new THREE.Vector3(x, g.terrain.height(x, z) + STAGE_HEIGHT, z));
    this.shots = this.planShots();
  }

  async tell(elder) {
    const { cast } = this.g;
    const speakers = { elder, girl: cast.kidA, boy: cast.kidB };
    const atFire = (lines) => lines.map(({ who, say, mood }) => [speakers[who] || 'me', say, { mood, still: true }]);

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
    this.onVillageHidden?.();

    for (const { picture, lines } of text.tale.pictures) {
      if (this.skipped) break;
      stage.show(picture);
      g.audio.drum(0.4, 58);
      for (const [i, line] of lines.entries()) {
        if (this.skipped) break;
        stage.turnTo(i);
        this.shine(stage.light);
        const shots = this.shots[picture];
        if (shots[i]) this.film(shots[i]);
        const { name, title } = speakers[line.who];
        await g.ui.say(name, title, line.say, { skip: () => this.skip() });
      }
    }

    this.filming = null;
    g.ui.endSay();
    this.set.close();
    this.brighten();
    removeEventListener('keydown', skip);
  }

  /** Plays a camera move, or several in a row for as long as nothing else is filmed. */
  async film(moves) {
    this.filming = moves;
    for (const move of [moves].flat()) {
      if (this.filming !== moves) return;
      await this.g.rig.play(move);
    }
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
    g.moodV = 1;
    g.setMood(1);
  }

  /** Gives the stage the light of the hour in its picture. */
  shine({ sun, surroundings }) {
    const { g, daylight } = this;
    g.atmo.sun.intensity = daylight.sun * sun;
    g.scene.environmentIntensity = daylight.surroundings * surroundings;
  }

  brighten() {
    const { g, daylight } = this;
    g.atmo.sun.intensity = daylight.sun;
    g.scene.environmentIntensity = daylight.surroundings;
    g.moodV = daylight.mood;
    g.setMood(0);
  }

  /** One camera move for each line, or a list of them; a line without one keeps the shot before it. */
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
        shot([-17.5, 2.3, 34], [-14.5, 3.4, 31.5], [-1, 6.4, 0], [0, 7.6, 0], 14, 54),
        shot([10.6, 1.3, 23.5], [9.4, 1.5, 21.5], [2.4, 3.2, 8], [1.5, 6, 3], 14, 58),
        shot([14, 1.5, 32], [12.6, 1.7, 33], [1.5, 7.6, 6], [1, 8.6, 5], 9, 58),
        shot([10.8, 1.5, 15.5], [10.2, 1.5, 16.4], [6.9, 1.3, 23], [6.9, 1.4, 23], 9, 48),
      ],
      lalibela: [
        shot([13.5, 20.5, 14.5], [10.6, 15.2, 11.4], [0, 6.4, 0], [0.6, 6.2, 0.6], 13, 66),
        shot([8.4, 2.6, 9.8], [7.6, 4.2, 9.9], [1.2, 4.4, 2], [1, 6.6, 2], 14, 64),
        shot([11.2, 13.6, 10.6], [10.2, 13.9, 11.4], [0, 4.2, 0], [0, 4.4, 0], 12, 72),
        shot([3.4, 25, 12.5], [2.4, 28, 10], [0, 9, 0], [0, 9, 0], 12, 52),
      ],
      letters: [
        shot([0, 4.6, 3.6], [0, 4.2, 3.2], [0, 0, 0.7], [0, 0, 0.6], 10, 56),
        shot([-1.8, 2.2, 2.4], [1.4, 2.2, 2.4], [-1.5, 0, 0.3], [1.2, 0, 0.2], 12, 52),
      ],
      table: [
        shot([0.4, 1.45, 1.0], [0.6, 3.1, 4.2], [0, 0.6, 0], [0, 0.2, 0.4], 12, 44),
        shot([-0.35, 1.9, 3.1], [0.25, 1.85, 3.0], [0, 0.45, 0], [0, 0.45, 0], 12, 46),
      ],
      gondar: [
        shot([33, 13.5, 47], [27, 12.5, 43], [2, 6, -10], [1, 6.5, -12], 15, 50),
        shot([26.2, 6.9, 41.8], [25.4, 6.6, 41.2], [18, 5.9, 25], [17.4, 6, 24], 12, 50),
        shot([-26.6, 1.5, 16.6], [-28, 1.6, 13], [-31.2, 2.6, 6], [-30.2, 1.75, 8], 13, 46),
      ],
      sebastopol: [
        shot([11, 5.5, 17], [6.5, 4.4, 13.5], [0, 0.5, -2], [0.4, 2, -7], 16, 56),
        shot([-1.9, -0.9, 10.6], [-1.7, -1.2, 11], [-2.3, 0.5, 3], [-2.2, -0.6, 6], 9, 44),
        shot([-1.6, 1.3, 4.4], [0.4, 1.9, 2.8], [3.7, 2.9, -1.5], [4, 3.2, -1.5], 9, 42),
      ],
      burningGondar: [shot([25.4, 6.7, 42.2], [24.4, 6.2, 41.4], [15.4, 5.5, 22], [15, 5.6, 22], 16, 52)],
      maqdala: [
        shot(onMaqdala(-10, 5.5, 1), onMaqdala(-6, 4, 5), onMaqdala(1, 0.5, 16), onMaqdala(1, 0.2, 18), 14, 54),
        shot(onMaqdala(1.5, 1.35, 15.3), onMaqdala(1.0, 1.45, 14.8), onMaqdala(0, 1.6, 12.6), onMaqdala(0, 1.65, 12.6), 10, 36),
        shot(onMaqdala(3.9, 1.7, 7), onMaqdala(3.4, 1.7, 7.4), onMaqdala(0, 1.35, 11), onMaqdala(0, 1.4, 11.4), 10, 44),
        [
          shot(onMaqdala(-3.3, 1.0, 9.6), onMaqdala(-2.5, 0.95, 10.2), onMaqdala(0, 1.2, 12.6), onMaqdala(0, 1.3, 12.6), 8, 42),
          shot(onMaqdala(-2.5, 0.95, 10.2), onMaqdala(-2.4, 1.1, 10.3), onMaqdala(0, 1.3, 12.6), onMaqdala(2, 12, 19), 3.4, 42), // away from him, to the sky
        ],
        shot(onMaqdala(3.2, 1.5, 9.4), onMaqdala(2.6, 1.3, 9.9), onMaqdala(0, 0.5, 12.4), onMaqdala(0, 0.6, 12.6), 12, 46),
        null,
        shot(onMaqdala(1.6, 2.2, 8), onMaqdala(3, 8.5, 1.5), onMaqdala(0, 1.4, 14), onMaqdala(0, 3, 22), 20, 52),
      ],
      defenders: [
        shot([-9, 2.6, 10], [-6, 2.8, 9], [0, 3.1, 0], [0, 3.2, 0], 12, 46),
        shot([-3.2, 4.5, 3.6], [2.4, 4.5, 3.6], [-2.8, 4.15, 0], [2.0, 4.15, 0], 14, 44),
        shot([0, 3.2, 8], [0, 3.0, 11], [0, 3.1, 0], [0, 3.4, 0], 10, 48),
      ],
    };
  }
}
