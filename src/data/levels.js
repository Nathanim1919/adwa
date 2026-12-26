import { text } from '../text/index.js';

/** Every level in story order. `chapter` is its number in the page address (?chapter=5). */
export const LEVELS = [
  { id: 'village', chapter: 0, native: 'መንደሩ' },
  { id: 'road', chapter: 4, native: 'የሰሜን መንገድ' },
  { id: 'alagi', chapter: 5, native: 'አምባ አላጌ' },
  { id: 'adwa', chapter: 7, native: 'ዐድዋ' },
  { id: 'sky', chapter: 6, native: 'ሰማዩ' },
].map((level) => ({ ...level, ...text.levels[level.id], available: level.chapter !== null }));

/** Lessons outside the story, so it is not one of the levels. */
export const TRAINING = { id: 'training', chapter: 8, native: 'ልምምድ', ...text.training.menu };

const levelsWithOwnChapter = new Set(LEVELS.map((level) => level.chapter));

/** The first level that can be played after this one. */
export function levelAfter(id) {
  return LEVELS.slice(LEVELS.findIndex((level) => level.id === id) + 1).find((level) => level.available);
}

/** The level a page address belongs to. Chapters 1 to 3 are test shortcuts inside Level One. */
export function levelOfChapter(chapter) {
  if (chapter === TRAINING.chapter) return TRAINING;
  const wanted = levelsWithOwnChapter.has(chapter) ? chapter : 0;
  return LEVELS.find((level) => level.chapter === wanted);
}

export const levelLabel = (level) => `Level ${level.number}: ${level.name}`;

/** What the title screen says about a level or the training. */
export const introOf = (level) => (level === TRAINING ? `${level.name}. ${level.summary}` : `${levelLabel(level)}, ${level.date}. ${level.summary}`);
