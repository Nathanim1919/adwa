import { Song } from './Song.js';

const UNDER_DIALOGUE = 0.35; // the march steps back while people speak

/**
 * Chooses the recorded song for the moment: one for the menus, one for the march toward the Italian army.
 * The recordings are copyrighted and not in git (see CREDITS.md). Without them the game has no music, only the sounds of the world.
 */
export class Soundtrack {
  constructor(volume) {
    this.menuSong = new Song('./assets/music/gigi-adwa.m4a', { startAt: 10, gain: 0.75 }); // skips a long, quiet fade-in
    this.marchSong = new Song('./assets/music/fano-fano.m4a', { gain: 0.5 });
    this.menuOpen = true; // try at once, while the game is still loading
    this.marching = false;
    this.dialogue = false;
    this.setVolume(volume);
    this.choose();
  }

  get playing() {
    return this.menuSong.playing || this.marchSong.playing;
  }

  setVolume(volume) {
    this.menuSong.setVolume(volume);
    this.marchSong.setVolume(volume);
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

  setDialogue(dialogue) {
    if (dialogue === this.dialogue) return;
    this.dialogue = dialogue;
    this.choose();
  }

  choose() {
    const marchLevel = this.dialogue ? UNDER_DIALOGUE : 1;
    this.menuSong.fadeTo(this.menuOpen ? 1 : 0);
    this.marchSong.fadeTo(this.marching && !this.menuOpen ? marchLevel : 0);
  }
}
