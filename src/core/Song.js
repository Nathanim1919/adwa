const FADE_IN_SECONDS = 1.25;
const FADE_OUT_SECONDS = 0.6;
const FADE_TICK_MS = 50;

/** One recording that fades in and out, keeps its place when it stops, and repeats. */
export class Song {
  /**
   * @param startAt seconds to skip at the beginning, each time round
   * @param gain how loud the recording is next to the game's own sounds
   */
  constructor(url, { startAt = 0, gain = 1 } = {}) {
    this.startAt = startAt;
    this.gain = gain;
    this.volume = 1; // the player's setting
    this.level = 0; // where the fade is now
    this.targetLevel = 0; // where it is going: 0 is silent, 1 is full

    this.element = new window.Audio(url);
    this.element.preload = 'metadata';
    this.element.currentTime = startAt;
    this.applyVolume();

    // `loop` would go back to the very beginning, so the song is restarted by hand.
    this.element.addEventListener('ended', () => {
      this.element.currentTime = this.startAt;
      this.play();
    });

    // Browsers allow sound only after the first click, tap or key press.
    for (const gesture of ['pointerup', 'keydown']) addEventListener(gesture, () => this.play(), true);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.element.pause();
      else this.play();
    });
  }

  get playing() {
    return this.targetLevel > 0 && !this.element.paused;
  }

  fadeTo(level) {
    if (level === this.targetLevel) return;
    this.targetLevel = level;
    this.play();
    clearInterval(this.fadeTimer);
    this.fadeTimer = setInterval(() => this.stepFade(), FADE_TICK_MS);
  }

  setVolume(volume) {
    this.volume = volume;
    this.applyVolume();
  }

  play() {
    if (this.targetLevel === 0 || document.hidden || !this.element.paused) return;
    this.element.play().catch(() => {
      /* blocked until a gesture, or no song file */
    });
  }

  stepFade() {
    if (this.targetLevel > 0 && this.element.paused) return; // still waiting for the first gesture
    const tick = FADE_TICK_MS / 1000;
    if (this.level < this.targetLevel) this.level = Math.min(this.targetLevel, this.level + tick / FADE_IN_SECONDS);
    else this.level = Math.max(this.targetLevel, this.level - tick / FADE_OUT_SECONDS);
    this.applyVolume();

    if (this.level !== this.targetLevel) return;
    clearInterval(this.fadeTimer);
    if (this.level === 0) this.element.pause();
  }

  applyVolume() {
    this.element.volume = this.level * this.volume * this.gain;
  }
}
