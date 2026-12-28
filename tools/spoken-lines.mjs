// Finds every line of conversation in the game, with whoever says it.
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'vite';
import text from '../src/text/en.js';
import { CALL } from '../src/data/call.js';

const GAME = new URL('../src/game', import.meta.url).pathname;
/** English line -> the names, as far as the code shows them, of those who say it. */
export const spoken = new Map();
/** The Emperor's Amharic is in src/data/call.js, not with the translations. */
export const EMPERORS_WORDS = new Map(text.call.lines.map((line, i) => [line, CALL[i]]));

function add(line, speaker = '') {
  spoken.set(line, spoken.get(line) || speaker);
}

/** `me`, `p` and `player` are Belay; other speakers are named by their variable. */
function speakerOf(node) {
  const name = node?.value ?? node?.property?.name ?? node?.name ?? '';
  return ['me', 'p', 'player'].includes(name) ? 'belay' : String(name).toLowerCase();
}

/** Finds the text of a line: written in place, or named, as in `briefing.lookUp`. */
function addLine(node, speaker) {
  if (typeof node?.value === 'string') add(node.value, speaker);
  if (node?.type === 'MemberExpression') for (const line of named(text, node.property.name)) add(line, speaker);
}

function named(object, key) {
  return Object.entries(object).flatMap(([name, value]) => {
    if (typeof value === 'string') return name === key ? [value] : [];
    return value && typeof value === 'object' ? named(value, key) : [];
  });
}

/** Lines are written as [who, line, { mood }] or passed to say() and tell(). */
function visit(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach(visit);
  if (node.type === 'ArrayExpression' && node.elements.length === 3 && node.elements[2]?.type === 'ObjectExpression')
    addLine(node.elements[1], speakerOf(node.elements[0]));
  if (node.type === 'CallExpression') {
    const { callee, arguments: given } = node;
    const name = callee.property?.name ?? callee.name;
    const byTheBox = callee.object?.name === 'ui' || callee.object?.property?.name === 'ui'; // ui.say(name, title, line)
    if (name === 'say') addLine(given[byTheBox ? 2 : 1], speakerOf(given[0]));
    if (name === 'tell') addLine(given[0], 'the story');
  }
  Object.values(node).forEach(visit);
}

for (const file of fs.readdirSync(GAME)) visit(parseAst(fs.readFileSync(path.join(GAME, file), 'utf8')));
const tale = [...text.tale.opening, ...text.tale.pictures.flatMap(({ lines }) => lines), ...text.tale.closing];
const { lines: film, meadow, circle, farewell } = text.newYear;
for (const { say } of film) spoken.set(say, 'the story');
for (const { who, say } of [...meadow, ...circle, ...farewell, ...tale, ...text.adwa.audience.lines])
  spoken.set(say, who === 'me' ? 'belay' : who);
for (const line of text.call.lines) spoken.set(line, 'menelik');
