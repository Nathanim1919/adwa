// Lists every line of conversation that has no Amharic yet, and every translation that no line uses any more.
// Usage: node tools/check-amharic.mjs
import fs from 'node:fs';
import path from 'node:path';
import { parseAst } from 'vite';
import text from '../src/text/en.js';
import { LINES } from '../src/text/amharic.js';

const GAME = new URL('../src/game', import.meta.url).pathname;
const SPEAKERS_WITH_THEIR_OWN_WORDS = text.call.lines; // the Emperor's Amharic is in src/data/call.js

const spoken = new Set();

/** Finds the text of a line: written in place, or named, as in `briefing.lookUp`. */
function addLine(node) {
  if (typeof node?.value === 'string') spoken.add(node.value);
  if (node?.type === 'MemberExpression') for (const line of named(text, node.property.name)) spoken.add(line);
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
    addLine(node.elements[1]);
  if (node.type === 'CallExpression') {
    const { callee, arguments: given } = node;
    const name = callee.property?.name ?? callee.name;
    const byTheBox = callee.object?.name === 'ui' || callee.object?.property?.name === 'ui'; // ui.say(name, title, line)
    if (name === 'say') addLine(given[byTheBox ? 2 : 1]);
    if (name === 'tell') addLine(given[0]);
  }
  Object.values(node).forEach(visit);
}

for (const file of fs.readdirSync(GAME)) visit(parseAst(fs.readFileSync(path.join(GAME, file), 'utf8')));
for (const { say } of [...text.tale.opening, ...text.tale.pictures.flatMap(({ lines }) => lines), ...text.tale.closing]) spoken.add(say);
for (const { say } of text.adwa.audience.lines) spoken.add(say);
for (const line of SPEAKERS_WITH_THEIR_OWN_WORDS) spoken.delete(line);

const missing = [...spoken].filter((line) => !LINES[line]);
const unused = Object.keys(LINES).filter((line) => !spoken.has(line));
for (const line of missing) console.log('No Amharic:', line);
for (const line of unused) console.log('Not spoken any more:', line);
console.log(`${spoken.size} lines, ${missing.length} without Amharic, ${unused.length} unused translations`);
process.exitCode = missing.length ? 1 : 0;
