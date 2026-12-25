/**
 * Saves the picture shown when a link to the game is shared (public/share.jpg).
 * Start the dev server first (npm run dev), then: node tools/render-share-image.mjs [output] [page address]
 * Set CHROMIUM when the browser has another name.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [output = 'public/share.jpg', page = 'http://localhost:5173/dev/share-image.html'] = process.argv.slice(2);
const PORT = 9377;
const JPEG_QUALITY = 0.9;
const TIMEOUT = 55_000;

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function until(attempt) {
  for (const end = Date.now() + TIMEOUT; Date.now() < end; await pause(400)) {
    const result = await attempt().catch(() => null);
    if (result) return result;
  }
  throw new Error('The page did not finish in time.');
}

async function connect() {
  const tab = await until(async () => (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(({ type }) => type === 'page'));
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((open) => (socket.onopen = open));
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message.result);
    if (message.method === 'Runtime.exceptionThrown') console.error(message.params.exceptionDetails.exception?.description);
    if (message.method === 'Runtime.consoleAPICalled') console.log(...message.params.args.map(({ value, description }) => value ?? description));
  };
  let id = 0;
  const send = (method, params = {}) =>
    new Promise((answer) => {
      waiting.set(++id, answer);
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  return async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
}

await fetch(page).catch(() => {
  throw new Error(`Nothing answers at ${page}. Start the dev server first: npm run dev`);
});

// the browser may be a snap, which can only write inside visible folders of the home directory
const profile = await mkdtemp(join(process.env.PROFILE_PARENT || homedir(), 'adwa-share-'));
const flags = ['--headless=new', `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--use-angle=gl', '--ignore-gpu-blocklist'];
const browser = spawn(process.env.CHROMIUM || 'chromium', [...flags, page], { stdio: 'ignore' });
try {
  const evaluate = await connect();
  await until(() => evaluate('window.ready === true'));
  const url = await evaluate(`document.getElementById('picture').toDataURL('image/jpeg', ${JPEG_QUALITY})`);
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  await writeFile(output, bytes);
  console.log(`${output}: ${Math.round(bytes.length / 1024)} KB`);
} finally {
  browser.kill();
  await pause(800);
  await rm(profile, { recursive: true, force: true });
}
