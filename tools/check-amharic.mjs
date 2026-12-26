// Lists every line of conversation that has no Amharic yet, and every translation that no line uses any more.
// Usage: node tools/check-amharic.mjs
import { LINES } from '../src/text/amharic.js';
import { EMPERORS_WORDS, spoken } from './spoken-lines.mjs';

const lines = [...spoken.keys()].filter((line) => !EMPERORS_WORDS.has(line));
const missing = lines.filter((line) => !LINES[line]);
const unused = Object.keys(LINES).filter((line) => !spoken.has(line));
for (const line of missing) console.log('No Amharic:', line);
for (const line of unused) console.log('Not spoken any more:', line);
console.log(`${lines.length} lines, ${missing.length} without Amharic, ${unused.length} unused translations`);
process.exitCode = missing.length ? 1 : 0;
