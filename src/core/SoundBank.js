/** How many recordings there are of each kind: public/assets/sounds/<kind>-<number>.mp3, made by tools/build-sounds.py. */
const KINDS = { punch: 8, clash: 8, grunt: 12, effort: 6, death: 9, warcry: 9 };
const FOLDER = './assets/sounds';

/** Short recordings, ready to play at once. A kind never plays the same recording twice in a row. */
export class SoundBank {
  /** @param audio the sound engine, already started: its volume and echo apply here too */
  constructor(audio) {
    this.audio = audio;
    this.clips = {};
    this.last = {};
    for (const [kind, count] of Object.entries(KINDS)) {
      this.clips[kind] = [];
      for (let number = 1; number <= count; number++) this.load(kind, number);
    }
  }

  async load(kind, number) {
    try {
      const response = await fetch(`${FOLDER}/${kind}-${number}.mp3`);
      this.clips[kind].push(await this.audio.ctx.decodeAudioData(await response.arrayBuffer()));
    } catch (error) {
      console.warn('No sound:', kind, number, error.message); // the fight goes on without it
    }
  }

  /**
   * @param rate below 1 is slower and deeper, above 1 quicker and higher
   * @param echo how much of it comes back from the hills
   * @param muffled a frequency above which nothing is heard, as from far away
   */
  play(kind, { gain = 1, rate = 1, echo = 0, muffled = 0, pan = 0 } = {}) {
    const { ctx, master, rev } = this.audio;
    const clip = this.choose(kind);
    if (!clip) return;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    source.playbackRate.value = rate;

    const volume = ctx.createGain();
    volume.gain.value = gain;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    let end = source;
    if (muffled) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = muffled;
      end = end.connect(filter);
    }
    end.connect(volume).connect(side).connect(master);
    if (echo) {
      const sent = ctx.createGain();
      sent.gain.value = echo;
      volume.connect(sent).connect(rev);
    }
    source.start();
  }

  choose(kind) {
    const clips = this.clips[kind];
    let index = Math.floor(Math.random() * clips.length);
    if (index === this.last[kind]) index = (index + 1) % clips.length;
    this.last[kind] = index;
    return clips[index];
  }
}
