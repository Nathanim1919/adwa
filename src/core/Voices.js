import { voiceName } from './voiceName.js';

/** Every recording in src/voices, found when the game is built. A line without a recording is simply shown in silence. */
const RECORDINGS = import.meta.glob('/src/voices/**/*.{m4a,mp3,ogg,opus,wav,webm}', { eager: true, query: '?url', import: 'default' });

const urlOfName = new Map(Object.entries(RECORDINGS).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));

/** Reads the Amharic of a conversation aloud, one line at a time. */
export class Voices {
  constructor(volume) {
    this.volume = volume;
    this.clip = null;
  }

  /** @param english the English text of the line, which is its key */
  say(english) {
    this.stop();
    const url = urlOfName.get(voiceName(english));
    if (!url) return;
    this.clip = new window.Audio(url);
    this.clip.volume = this.volume;
    this.resume();
  }

  stop() {
    this.clip?.pause();
    this.clip = null;
  }

  pause() {
    this.clip?.pause();
  }

  resume() {
    if (!this.clip || this.clip.ended) return;
    this.clip.play().catch(() => {
      /* stopped before it began */
    });
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.clip) this.clip.volume = volume;
  }
}
