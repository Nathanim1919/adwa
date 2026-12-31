import { PLACES } from '../world/layout.js';
import { text } from '../text/index.js';
import { choose, markerOf } from './choose.js';

const VILLAGE_IN_SIGHT = 48; // metres from the dance; further away one marker is enough
const INTO_THE_CIRCLE = 5.2; // metres from its middle
const RUNNER_AT = { x: 9, z: -26, yaw: -0.4 };

/** New Year's morning belongs to the player: dance, listen, spar or ride, in any order or not at all. The runner moves the story on. */
export class FreeMorning {
  constructor(game, mission) {
    this.g = game;
    this.m = mission;
    this.choices = this.planChoices();
  }

  planChoices() {
    const { g, m } = this;
    const { elder, gebre, kebede } = g.cast;
    const { names } = text.newYear;
    return [
      { ...names.dance, at: { ...PLACES.feast, h: 3 }, reach: INTO_THE_CIRCLE, enjoy: () => m.dance.dance() },
      { ...names.story, at: elder, enjoy: () => this.listen(elder) },
      { ...names.lesson, at: gebre, enjoy: () => this.spar() },
      { ...names.runner, at: kebede, enjoy: () => this.hearRunner(kebede), endsMorning: true },
    ];
  }

  async live() {
    const { g, m } = this;
    const { goal, rideHint } = text.newYear;
    g.marks = {};
    m.dance.begin();
    m.practice();
    this.placeRunner();
    g.ui.hint(rideHint, 8);

    let choice;
    do {
      g.ui.objective(goal.title, goal.body);
      choice = await choose(g, this.choices, () => this.markers());
      await choice.enjoy();
    } while (!choice.endsMorning);
  }

  markers() {
    const { g, m } = this;
    const { names, village } = text.newYear;
    const { feast } = PLACES;
    const { player } = g;
    const mare = m.mare.rider ? [] : [markerOf({ at: m.mare, name: names.mare })];
    const isFar = Math.hypot(player.pos.x - feast.x, player.pos.z - feast.z) > VILLAGE_IN_SIGHT;
    return isFar ? [...mare, { ...feast, h: 3, label: village }] : [...mare, ...this.choices.map(markerOf)];
  }

  /** Whoever leaves in the middle may come back and hear it again. */
  async listen(elder) {
    const { g, m } = this;
    const heard = await m.tale.tell(elder);
    if (!heard) return;
    this.choices = this.choices.filter(({ at }) => at !== elder);
    g.gifts.give('story');
  }

  async spar() {
    const { g, m } = this;
    await m.lesson();
    g.gifts.give('lesson');
  }

  placeRunner() {
    const { g } = this;
    const { kebede } = g.cast;
    const { x, z, yaw } = RUNNER_AT;
    kebede.pos.set(x, g.terrain.height(x, z), z);
    kebede.yaw = yaw;
    kebede.ch.setMood({ browUp: 0.8, mouthOpen: 0.2 });
    kebede.ch.root.visible = true;
  }

  async hearRunner(kebede) {
    await this.m.talk(kebede, [[kebede, text.newYear.runner, { mood: { browUp: 0.9 } }]], { stay: true });
  }
}
