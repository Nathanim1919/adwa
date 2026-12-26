// Writes the recording sheet: one row for every spoken line, with the file name its recording must have.
// Usage: node tools/voice-sheet.mjs, which writes voice-sheet.csv in the project folder
import fs from 'node:fs';
import path from 'node:path';
import { voiceName } from '../src/core/voiceName.js';
import { LINES } from '../src/text/amharic.js';
import { EMPERORS_WORDS, spoken } from './spoken-lines.mjs';

const VOICES = new URL('../src/voices', import.meta.url).pathname;
const recorded = new Set(fs.readdirSync(VOICES, { recursive: true }).map((file) => path.parse(file).name));

const cell = (value) => `"${String(value).replaceAll('"', '""')}"`;
const rows = [...spoken].map(([english, speaker]) => {
  const file = voiceName(english);
  return [file, speaker, EMPERORS_WORDS.get(english) ?? LINES[english] ?? '', english, recorded.has(file) ? 'yes' : ''];
});
const table = [['file', 'speaker', 'amharic', 'english', 'recorded'], ...rows];
const byteOrderMark = '\ufeff'; // tells Excel that this is Unicode
const SHEET = new URL('../voice-sheet.csv', import.meta.url).pathname;
fs.writeFileSync(SHEET, byteOrderMark + table.map((row) => row.map(cell).join(',')).join('\n'));
console.log(`${rows.length} lines written to ${SHEET}`);
