const WORDS_IN_NAME = 6;

/** The file name of a recorded line, made from its English text: "teret-teret-a-story-a-story-1k2f". Used by the game and the recording sheet. */
export function voiceName(english) {
  const words = english.toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) ?? [];
  let hash = 0;
  for (const letter of english) hash = (hash * 31 + letter.codePointAt(0)) >>> 0;
  return [...words.slice(0, WORDS_IN_NAME), hash.toString(36).slice(-4)].join('-');
}
