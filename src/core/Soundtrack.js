import { Song } from './Song.js';

const UNDER_DIALOGUE = 0.35; // a song steps back while people speak
const FEAST_STARTS_AT = 20; // seconds into “Yaku Banizaw”, where the dance begins
const VICTORY_STARTS_AT = 7 * 60 + 35; // seconds into “Tikur Sew”

/**
 * Chooses the recorded song for the moment: one for the menus, one for the New Year's dance, one for the march toward the Italian army, one for the victory at Adwa.
 * The recordings are copyrighted and used with permission (see CREDITS.md). Without them the game has no music, only the sounds of the world.
 */
export class Soundtrack {
  constructor(volume) {
    this.menuSong = new Song('./assets/music/gigi-adwa.m4a', { startAt: 10, gain: 0.75 }); // skips a long, quiet fade-in
    this.marchSong = new Song('./assets/music/fano-fano.m4a', { gain: 0.5 });
    this.menuOpen = true; // try at once, while the game is still loading
    this.victorySong = null; // only Level Four needs it, so only Level Four loads it
    this.feastSong = null; // the New Year's dance in Level One
    this.feastLevel = 0;
    this.marching = false;
    this.celebrating = false;
    this.dialogue = false;
    this.setVolume(volume);
    this.choose();
  }

  get playing() {
    return this.menuSong.playing || Boolean(this.feastSong?.playing) || this.marchSong.playing || Boolean(this.victorySong?.playing);
  }

  setVolume(volume) {
    this.volume = volume;
    this.menuSong.setVolume(volume);
    this.marchSong.setVolume(volume);
    this.victorySong?.setVolume(volume);
    this.feastSong?.setVolume(volume);
  }

  setMenuOpen(open) {
    this.menuOpen = open;
    this.choose();
  }

  /** The story starts and stops the march. */
  setMarching(marching) {
    this.marching = marching;
    this.choose();
  }

  /** Called well before the victory, so that the song is ready when it comes. */
  prepareVictory() {
    this.victorySong = new Song('./assets/music/tikur-sew.m4a', { startAt: VICTORY_STARTS_AT, gain: 0.6, repeats: false });
    this.victorySong.setVolume(this.volume);
  }

  /** Called while the game loads, so that the first click also allows this song. */
  prepareFeast() {
    this.feastSong = new Song('./assets/music/yaku-banizaw.m4a', { startAt: FEAST_STARTS_AT, gain: 0.6 });
    this.feastSong.setVolume(this.volume);
  }

  /** How near the feast sounds, from 0 (over) to 1. Changes in steps, because each one starts a new fade. */
  setFeast(level) {
    const step = Math.round(level * 10) / 10;
    if (step === this.feastLevel) return;
    this.feastLevel = step;
    this.choose();
  }

  /** The second of the recording that is heard now, or null in silence. */
  get feastTime() {
    return this.feastSong?.playing ? this.feastSong.element.currentTime : null;
  }

  setCelebrating(celebrating) {
    this.celebrating = celebrating;
    this.choose();
  }

  setDialogue(dialogue) {
    if (dialogue === this.dialogue) return;
    this.dialogue = dialogue;
    this.choose();
  }

  choose() {
    const songLevel = this.dialogue ? UNDER_DIALOGUE : 1;
    this.menuSong.fadeTo(this.menuOpen ? 1 : 0);
    this.marchSong.fadeTo(this.marching && !this.menuOpen ? songLevel : 0);
    this.feastSong?.fadeTo(this.menuOpen ? 0 : this.feastLevel * songLevel);
    this.victorySong?.fadeTo(this.celebrating && !this.menuOpen ? songLevel : 0);
  }
}
