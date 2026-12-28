import * as THREE from 'three';
import { text } from '../text/index.js';
import { MOSQUE_DOOR } from '../world/Village.js';
import { PLACES } from '../world/layout.js';

const CARD_SECONDS = 5;
/** The direction the church door faces; like the mosque, it opens toward the village. */
const CHURCH_DOOR = 1.05;

/** The opening of the game: one morning in a village where two faiths share a feast. */
export class VillageMorning {
  constructor(game, festival) {
    this.g = game;
    this.festival = festival;
    this.isSkipped = false;
  }

  async play() {
    const { g, festival } = this;
    const { card, lines } = text.newYear;
    const scenes = this.planScenes();

    g.talking = true;
    g.ui.cine(true);
    festival.group.visible = true;
    g.rig.play(scenes.hills.shot);
    g.ui.card(card.native, card.title, card.body);
    await g.wait(CARD_SECONDS);
    g.ui.hideCard();

    for (const { scene, say } of lines) {
      if (this.isSkipped) break;
      const { shot, prepare } = scenes[scene];
      prepare?.();
      g.rig.play(shot);
      await g.ui.say('The story', '', say, { skip: () => this.skip() });
    }
    g.ui.endSay();
  }

  skip() {
    if (this.g.paused) return;
    this.isSkipped = true;
    this.g.ui.advance?.(); // finishes the typing
    this.g.ui.advance?.(); // and closes the line
  }

  /** Where the camera goes for each line, and who must be there. */
  planScenes() {
    const { festival } = this;
    const { church, mosque } = PLACES;
    const { table } = festival;
    return {
      hills: {
        shot: {
          from: this.over(34, 38, 7),
          to: this.over(24, 28, 4.8),
          lookFrom: this.over(-6, -10, 3),
          lookTo: this.over(0, 0, 1.5),
          time: 14,
          fov: 46,
        },
      },
      church: { prepare: () => festival.walkToPrayer('cross', church, CHURCH_DOOR), shot: this.houseOfPrayer(church, CHURCH_DOOR, 1) },
      mosque: { prepare: () => festival.walkToPrayer('crescent', mosque, MOSQUE_DOOR), shot: this.houseOfPrayer(mosque, MOSQUE_DOOR, -1) },
      table: {
        prepare: () => festival.sitDown(),
        shot: {
          from: this.over(table.x + 0.35, table.z + 1.2, 1.55),
          to: this.over(table.x + 1.4, table.z + 4.6, 1.9),
          lookFrom: this.over(table.x, table.z, 0.35),
          lookTo: this.over(table.x, table.z, 0.2),
          time: 6,
          fov: 46,
        },
      },
      fire: { shot: this.oldManAtTheFire() },
    };
  }

  /** From the sign on the roof down to the people at the door. The two houses are filmed alike, as in a mirror. */
  houseOfPrayer({ x, z }, door, side) {
    const at = (away, aside, height) =>
      this.over(
        x + Math.sin(door) * away + Math.cos(door) * aside * side,
        z + Math.cos(door) * away - Math.sin(door) * aside * side,
        height,
      );
    return { from: at(13.6, 9.4, 2.3), to: at(12.6, 8.7, 2.1), lookFrom: at(0, 0, 5.6), lookTo: at(4, 0, -0.6), time: 5, fov: 52 };
  }

  oldManAtTheFire() {
    const { pos, yaw } = this.g.cast.elder;
    const before = (away, height) => this.over(pos.x + Math.sin(yaw + 0.3) * away, pos.z + Math.cos(yaw + 0.3) * away, height);
    return { from: before(3.9, 1.55), to: before(3.1, 1.35), lookFrom: this.over(pos.x, pos.z, 0.5), time: 12, fov: 44 };
  }

  /** A point this high over the ground. */
  over(x, z, height) {
    return new THREE.Vector3(x, this.g.terrain.height(x, z) + height, z);
  }
}
