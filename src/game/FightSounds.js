const BELAY_PITCH = 1.12; // he is young
const DEEPEST_VOICE = 0.86;
const VOICE_RANGE = 0.18;
const BREATH_SECONDS = 0.55; // nobody cries out again before this
const EFFORT_CHANCE = 0.35; // for an ordinary strike; a big one is always heard
const HEARING_DISTANCE = 26;

const vary = (value, amount = 0.08) => value * (1 + (Math.random() - 0.5) * 2 * amount);
const carriesBlade = (person) => Boolean(person.weapon || person.rifle) && !person.weapon?.userData.staff && !person.fists;

/** What a fight sounds like: fists, blades, the breath behind a blow, and the men who are hit. */
export class FightSounds {
  constructor(game) {
    this.game = game;
    this.farT = 0;
  }

  get bank() {
    return this.game.audio.bank;
  }

  /** A blow landed. */
  struck(victim, { big, kick, shot, name }) {
    const byHand = kick || name === 'jab' || name === 'trample' || name === 'sweep';
    this.at(victim, 'punch', { gain: big ? 0.95 : 0.7, rate: vary(byHand ? 1 : 0.88) });
    if (shot) return;
    this.at(victim, 'punch', { gain: big ? 0.5 : 0.25, rate: vary(0.6) }); // the weight under the blow
  }

  /** A blow was stopped by a weapon or a shield. */
  blocked(attacker, defender, { hard = false } = {}) {
    if (carriesBlade(attacker) && carriesBlade(defender)) this.at(defender, 'clash', { gain: hard ? 0.7 : 0.45, rate: vary(1), echo: 0.35 });
    else this.at(defender, 'punch', { gain: 0.35, rate: vary(1.35) });
  }

  hurt(person) {
    this.voice(person, 'grunt', 0.6);
  }

  fallen(person) {
    person.breathT = 0; // the last cry is always heard
    this.voice(person, 'death', 0.75, 0.3);
  }

  /** The breath behind a strike. */
  effort(person, big) {
    if (big || Math.random() < EFFORT_CHANCE) this.voice(person, 'effort', big ? 0.4 : 0.25);
  }

  warCry(person) {
    this.voice(person, 'warcry', 0.7, 0.5);
  }

  voice(person, kind, gain, echo = 0.12) {
    const { time } = this.game;
    if (person.breathT > time) return;
    person.breathT = time + BREATH_SECONDS;
    person.pitch ??= person === this.game.player ? BELAY_PITCH : DEEPEST_VOICE + Math.random() * VOICE_RANGE;
    this.at(person, kind, { gain, rate: vary(person.pitch, 0.04), echo });
  }

  /** Plays a sound where someone stands: softer with distance, and on the right side of the screen. */
  at({ pos }, kind, { gain, ...rest }) {
    if (!this.bank) return;
    const { player, rig } = this.game;
    const x = pos.x - player.pos.x;
    const z = pos.z - player.pos.z;
    const distance = Math.hypot(x, z);
    if (distance > HEARING_DISTANCE) return;
    const toTheRight = (x * Math.cos(rig.yaw) - z * Math.sin(rig.yaw)) / Math.max(4, distance);
    this.bank.play(kind, { gain: gain / (1 + distance * 0.13), pan: toTheRight * 0.7, ...rest });
  }

  /** The battle around the player's own fight: far voices and steel, as thick as the rifle fire of the level. */
  update(dt) {
    const strength = this.game.war.volley;
    if (!strength || !this.bank || this.game.talking) return;
    this.farT -= dt;
    if (this.farT > 0) return;
    this.farT = (0.35 + Math.random() * 1.3) / strength;
    const pick = Math.random();
    const kind = pick < 0.4 ? 'warcry' : pick < 0.6 ? 'grunt' : pick < 0.7 ? 'death' : 'clash';
    this.bank.play(kind, {
      gain: 0.05 + Math.random() * 0.09,
      rate: vary(0.92, 0.12),
      muffled: 900 + Math.random() * 1500,
      echo: 1.2,
      pan: Math.random() * 1.8 - 0.9,
    });
  }
}
