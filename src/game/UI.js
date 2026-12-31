import * as THREE from 'three';
import { QUALITY } from '../core/Renderer.js';
import { introOf, levelOfChapter } from '../data/levels.js';
import { LINES, NAMES } from '../text/amharic.js';
import { text } from '../text/index.js';
import { LevelPicker } from './LevelPicker.js';
const $ = (s) => document.querySelector(s);
const SONG_CREDIT = `<p class="small song">${text.menu.songCredit}</p>`;
const RETICLE_OPENING = 1.6; // how much wider the ring is when aiming starts
const HELP = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look around'],
  ['Mouse wheel', "Zoom out, or in until you look through Belay's eyes"],
  ['Z', 'Next view: usual, far, through his eyes, close'],
  ['Shift', 'Run'],
  ['Space', 'Jump'],
  ['C', 'Crouch'],
  ['E', 'Talk, continue, mount or get down'],
  ['H', 'Tell your horse to stay, or call him'],
  ['On horseback', 'Shift gallops, Space leaps, C walks'],
  ['Left click', 'Strike; three in a row ends in a finisher'],
  ['F', 'Heavy blow that breaks a guard'],
  ['Right click', 'Guard; raise it as the blow lands to parry'],
  ['Q', 'Roll clear'],
  ['V', 'Kick: breaks a guard, or knocks a weapon away after a parry'],
  ['Click, F', 'Whirl: a full circle for a crowd'],
  ['Click, click, F', 'Cleave: splits any guard'],
  ['Run, then C', 'Slide under a shot and take the legs'],
  ['After a parry', 'Click at once for a counter'],
  ['G', 'Throw a spear, from Level Three on'],
  ['X or middle click', 'Hold to aim a captured rifle, let go to fire; roll to cancel'],
  ['Shift + click', 'Rushing strike'],
  ['Space, click', 'Leaping slam'],
  ['R', "Lion's Fury, when the gold bar is full"],
];
/** The touch button is small, so it shows only what kind of action the prompt is. */
function touchLabel(prompt) {
  if (prompt.startsWith('Ride')) return 'Ride';
  if (prompt.startsWith('Get')) return 'Get off';
  if (prompt.startsWith('Dance')) return 'Dance';
  if (prompt.startsWith('Spar') || prompt.startsWith('Fight')) return 'Fight';
  return prompt === text.rifle.take ? 'Take' : 'Talk';
}
const firstGesture = () =>
  new Promise((resolve) => {
    for (const gesture of ['pointerup', 'keydown']) addEventListener(gesture, resolve, { once: true });
  });
/** All DOM: HUD, dialogue, menus and cards. Holds no game rules. */
export class UI {
  constructor(game) {
    this.g = game;
    this.levelPicker = new LevelPicker((level) => game.playLevel(level));
    this.v = new THREE.Vector3();
    this.bars = new Map();
    this.markers = [];
    /* Any click or tap continues a conversation; the event is swallowed so it never also swings the staff. */ const go = (e) => {
      if (
        !this.advance ||
        game.paused ||
        e.button > 0 ||
        e.target.closest?.('#wayOut') ||
        (e.type === 'pointerdown' && e.pointerType === 'mouse')
      )
        return;
      e.stopImmediatePropagation();
      this.advance();
    };
    addEventListener('mousedown', go, true);
    addEventListener('pointerdown', go, true);
    $('#pauseBtn').addEventListener('click', () => game.pause());
    addEventListener(
      'keydown',
      (e) => {
        if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && this.advance && !e.repeat) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.advance();
        }
        if (e.code === 'Backspace' && this.leave && !e.repeat) this.leave();
      },
      true,
    );
    $('#wayOut').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.leave?.();
    });
  }
  progress(p) {
    $('.load b').style.clipPath = `inset(0 ${100 - p * 100}% 0 0)`;
  }
  /** Opens the title. If the browser is still blocking sound, one key or tap is asked for first, and starts the music. */
  async welcome() {
    if (!this.g.soundtrack.playing) {
      $('#loading p').textContent = text.loading.enter;
      $('#loading').classList.add('ready');
      await firstGesture();
    }
    $('#loading').classList.add('hidden');
  }
  hud(on) {
    $('#hud').classList.toggle('hidden', !on);
    $('#pauseBtn').classList.toggle('hidden', !on);
    document.body.classList.toggle('play', on);
  }
  cine(on) {
    $('#bars').classList.toggle('on', on);
    document.body.classList.toggle('cine', on);
    if (this.g.started) $('#hud').classList.toggle('hidden', on);
  }
  objective(t, d) {
    const o = $('#objective');
    o.classList.add('new');
    setTimeout(() => {
      o.querySelector('h2').textContent = t;
      o.querySelector('p').textContent = d || '';
      o.classList.toggle('new', !t);
    }, 380);
  }
  keyText(s) {
    const T = {
      '[attack]': ['Left click', 'Strike'],
      '[heavy]': ['F', 'Heavy'],
      '[block]': ['Right click', 'Guard'],
      '[dodge]': ['Q', 'Roll'],
      '[jump]': ['Space', 'Jump'],
      '[run]': ['Shift', 'Push the stick fully'],
      '[move]': ['W A S D', 'Left stick'],
      '[interact]': ['E', 'Talk'],
      '[fury]': ['R', 'Fury'],
      '[crouch]': ['C', 'Crouch'],
      '[kick]': ['V', 'Kick'],
      '[throw]': ['G', 'Spear'],
      '[aim]': ['X', 'Aim'],
      '[call]': ['H', 'Horse'],
    };
    return s.replace(/\[\w+\]/g, (k) => (T[k] ? `<kbd>${T[k][this.g.input.touch ? 1 : 0]}</kbd>` : k));
  }
  hint(html, time = 0) {
    const h = $('#hint');
    clearTimeout(this.ht);
    if (!html) html = this.instruction;
    if (!html) return h.classList.remove('on');
    h.innerHTML = this.keyText(html);
    h.classList.add('on');
    if (time) this.ht = setTimeout(() => this.hint(''), time * 1000);
  }
  /** A hint that stays, and comes back after shorter hints, until it is replaced or cleared with ''. */
  instruct(html) {
    this.instruction = html;
    this.hint(html);
  }
  prompt(t) {
    const p = $('#prompt');
    if (t !== this.pt) {
      this.pt = t;
      if (t) p.innerHTML = this.g.input.touch ? '' : this.keyText('[interact] ') + t;
      p.classList.toggle('on', !!t);
      if (t) document.querySelector('.pads .act').textContent = touchLabel(t);
      document.body.classList.toggle('canact', !!t);
    }
  }
  flash(t, ge) {
    const f = $('#flash');
    f.innerHTML = t + (ge ? `<span class="ge">${ge}</span>` : '');
    f.classList.remove('on');
    void f.offsetWidth;
    f.classList.add('on');
  }
  /** A ring that closes on every beat of the dance, or nothing (`null`). */
  showBeat(beat) {
    const ring = $('#beat');
    ring.classList.toggle('on', beat !== null);
    if (beat === null) return;
    const left = Math.ceil(beat) - beat; // 1 just after a beat, 0 on the next one
    ring.firstElementChild.style.transform = `scale(${1 + left * 0.8})`;
    ring.firstElementChild.style.opacity = 1 - left * 0.75;
  }
  beatHit() {
    const dot = $('#beat').lastElementChild;
    dot.classList.remove('on');
    void dot.offsetWidth; // starts the animation again
    dot.classList.add('on');
  }
  hurt() {
    this.hurtV = 1;
  }
  combo(n) {
    const c = $('#combo');
    c.style.opacity = n > 1 ? 1 : 0;
    if (n > 1) c.firstElementChild.textContent = n;
  }
  /** Show one line, Amharic above and English below, and resolve once the player advances. */
  say(name, title, text, { action = 'Continue', original = LINES[text] } = {}) {
    if (!original) console.warn('No Amharic for:', text); // tools/check-amharic.mjs lists them all
    const d = $('#dialogue');
    d.querySelector('.original').textContent = original || '';
    this.nameSpeaker(d, name, title);
    d.querySelector('footer').innerHTML = this.g.input.touch ? `Tap: ${action}` : `<kbd>E</kbd> or <kbd>Click</kbd> ${action}`;
    d.classList.remove('hidden');
    this.g.voices.say(text);
    const [written, unwritten] = d.querySelectorAll('p span');
    const write = (count) => {
      written.textContent = text.slice(0, count);
      unwritten.textContent = text.slice(count); // invisible, so that the box has its full size from the start
    };
    return new Promise((res) => {
      let i = 0;
      clearInterval(this.ty);
      const fin = () => {
        clearInterval(this.ty);
        i = text.length;
        write(i);
        this.onTyped?.();
      };
      write(0);
      this.ty = setInterval(() => {
        if (this.g.paused) return;
        i += 1;
        write(i);
        if (i >= text.length) fin();
      }, 24);
      this.advance = () => {
        if (this.g.paused) return;
        if (i < text.length) return fin();
        this.advance = null;
        this.g.voices.stop();
        this.g.audio.page();
        res();
      };
    });
  }
  /** Both names of the speaker, then who they are. */
  nameSpeaker(box, name, title) {
    const amharic = NAMES[name];
    const rest = amharic ? [name, title] : [title];
    box.querySelector('strong').textContent = amharic || name;
    box.querySelector('em').textContent = rest.filter((part) => part && part !== amharic).join(' · ');
  }
  /** Gold marks over people and places, each with its name and its distance. Those out of sight wait at the edge of the screen. */
  drawMarkers() {
    const { markers, player } = this.g;
    while (this.markers.length < markers.length) {
      const mark = document.createElement('div');
      mark.className = 'marker';
      mark.innerHTML = '<b></b><svg viewBox="0 0 20 28"><path d="M10 0 20 10 10 28 0 10Z"/></svg><span></span>';
      $('#markers').append(mark);
      this.markers.push(mark);
    }
    const taken = [];
    this.markers.forEach((mark, i) => {
      const target = markers[i];
      mark.classList.toggle('hidden', !target);
      if (target) this.drawMarker(mark, target, Math.hypot(target.x - player.pos.x, target.z - player.pos.z), taken);
    });
  }
  /** `taken` holds the places of the marks before this one; a mark that would cover one of them moves toward the middle of the screen. */
  drawMarker(mark, target, distance, taken) {
    const EDGE = 46;
    const [WIDTH, HEIGHT] = [84, 74];
    let { x, y, front } = this.screen(target, 0);
    if (!front) {
      x = innerWidth - x;
      y = innerHeight * 0.82;
    }
    x = Math.round(Math.max(EDGE, Math.min(innerWidth - EDGE, x)));
    y = Math.round(Math.max(x < 460 ? 170 : EDGE + 60, Math.min(innerHeight - EDGE - 70, y)));
    const covers = (other) => Math.abs(other.x - x) < WIDTH && Math.abs(other.y - y) < HEIGHT;
    const step = y > innerHeight / 2 ? -HEIGHT : HEIGHT;
    for (let tries = 0; tries < taken.length; tries++) {
      const other = taken.find(covers);
      if (!other) break;
      y = other.y + step;
    }
    taken.push({ x, y });
    mark.style.transform = `translate(${x}px,${y - 28}px)`;
    mark.style.opacity = distance < 2.6 ? 0 : 1;
    mark.firstElementChild.textContent = target.label ?? '';
    mark.lastElementChild.textContent = `${Math.round(distance)} m`;
  }
  /** A key, and a button for fingers, to leave a scene; `null` takes them away. */
  offerWayOut(label, leave = null) {
    const button = $('#wayOut');
    this.leave = leave;
    button.classList.toggle('hidden', !label);
    if (label) button.innerHTML = this.g.input.touch ? label : `<kbd>Backspace</kbd> ${label}`;
  }
  /** Shows the whole line and closes it at once. */
  finishLine() {
    this.advance?.(); // finishes the typing
    this.advance?.(); // and closes the line
  }
  endSay() {
    this.g.voices.stop();
    this.advance = null;
    $('#dialogue').classList.add('hidden');
  }
  card(ge, title, text, actions, solid = false) {
    const c = $('#card');
    c.classList.toggle('solid', solid);
    c.innerHTML = `<div class="ge">${ge}</div><h2>${title}</h2><p>${text}</p>`;
    if (actions) {
      const n = document.createElement('nav');
      for (const [t, f] of actions) {
        const b = document.createElement('button');
        b.textContent = t;
        b.onclick = f;
        n.append(b);
      }
      c.append(n);
    }
    c.classList.remove('hidden');
  }
  hideCard() {
    $('#card').classList.add('hidden');
  }
  /** Menu clicks need sound even while paused, so the game's audio wakes briefly and then sleeps again. */
  clickSound() {
    const { audio } = this.g;
    audio.start();
    audio.ui();
    setTimeout(() => {
      if (this.g.paused) audio.ctx.suspend();
    }, 400);
  }
  menu(kind) {
    const m = $('#menu'),
      p = m.firstElementChild,
      g = this.g;
    m.classList.toggle('hidden', !kind);
    g.soundtrack.setMenuOpen(!!kind);
    if (!kind) return;
    p.innerHTML = '';
    const nav = (items) => {
      const n = document.createElement('nav');
      for (const [t, f] of items) {
        const b = document.createElement('button');
        b.textContent = t;
        b.onclick = () => {
          this.clickSound();
          f();
        };
        n.append(b);
      }
      p.append(n);
    };
    if (kind === 'title') {
      const level = levelOfChapter(g.level);
      p.innerHTML =
        `<h1>ADWA</h1><span class="ge">አድዋ</span><div class="tib"></div><p class="lede">${introOf(level)}</p>` +
        '<p class="lede small">Belay is named in honour of the Ethiopian patriot Belay Zeleke.</p>';
      nav([
        [text.menu.begin(level.number), () => g.begin()],
        [text.menu.levels, () => this.levelPicker.open(level)],
        ['Controls', () => this.menu('controls')],
        ['Settings', () => this.menu('settings')],
      ]);
    }
    if (kind === 'pause') {
      p.innerHTML = '<h3>Paused</h3><div class="tib"></div>';
      nav([
        ['Resume', () => g.resume()],
        [text.menu.levels, () => this.levelPicker.open(levelOfChapter(g.level))],
        ['Controls', () => this.menu('controls')],
        ['Settings', () => this.menu('settings')],
        ['Return to title', () => location.reload()],
      ]);
    }
    if (kind === 'controls') {
      p.innerHTML =
        '<h3>Controls</h3><div class="tib"></div>' +
        (g.input.touch
          ? '<p class="lede">Left thumb moves; push the stick all the way to run. Right thumb turns the camera; two fingers on the right side zoom. Buttons strike, guard, roll, jump and talk.</p>'
          : `<dl class="keys">${HELP.map(([k, d]) => `<dt><kbd>${k}</kbd></dt><dd>${d}</dd>`).join('')}</dl><p class="small">A gamepad works too.</p>`);
      nav([['Back', () => this.menu(g.started ? 'pause' : 'title')]]);
    }
    if (kind === 'settings') {
      p.innerHTML = `<h3>Settings</h3><div class="tib"></div><div class="row"><label>Graphics</label><div class="seg">${Object.entries(
        QUALITY,
      )
        .map(([k, q]) => `<button data-q="${k}" class="${k === g.quality ? 'on' : ''}">${q.label}</button>`)
        .join(
          '',
        )}</div></div><div class="row"><label for="vol">Volume</label><input id="vol" type="range" min="0" max="1" step=".05" value="${g.audio.vol}"></div><div class="row"><label for="sen">Look speed</label><input id="sen" type="range" min=".3" max="2.5" step=".1" value="${g.input.sens}"></div><p class="small">Changing graphics reloads the game from the title screen. Resolution adjusts itself to keep the frame rate steady.</p>`;
      p.querySelectorAll('[data-q]').forEach((b) => {
        b.onclick = () => {
          if (b.dataset.q === g.quality) return;
          g.save({ quality: b.dataset.q });
          location.reload();
        };
      });
      p.querySelector('#vol').oninput = (e) => {
        g.audio.setVolume(+e.target.value);
        g.soundtrack.setVolume(+e.target.value);
        g.voices.setVolume(+e.target.value);
        g.save({ vol: +e.target.value });
      };
      p.querySelector('#sen').oninput = (e) => {
        g.input.sens = +e.target.value;
        g.save({ sens: +e.target.value });
      };
      nav([['Back', () => this.menu(g.started ? 'pause' : 'title')]]);
    }
    if (kind !== 'controls') p.insertAdjacentHTML('beforeend', SONG_CREDIT);
  }
  /** Bullets left in the captured rifle, or nothing before Belay has one. */
  updateRifle(rifle) {
    const status = rifle?.owned ? rifle.status : '';
    if (status === this.rifleStatus) return;
    this.rifleStatus = status;
    $('#rifle').textContent = status;
    document.body.classList.toggle('hasrifle', !!status);
  }
  /** While aiming, a ring closes round the target. It turns gold when the shot is steady. */
  updateReticle(rifle) {
    const ring = $('#reticle');
    const isAiming = Boolean(rifle?.isAiming);
    ring.classList.toggle('on', isAiming);
    if (!isAiming) return;
    const { x, y } = this.screen(rifle.aimPoint);
    const openness = 1 - rifle.steadiness;
    ring.style.transform = `translate(${x}px,${y}px) scale(${1 + openness * RETICLE_OPENING})`;
    ring.classList.toggle('steady', openness === 0);
    ring.classList.toggle('locked', Boolean(rifle.target));
  }
  screen(p, y = 0) {
    this.v.set(p.x, p.y + y, p.z).project(this.g.camera);
    return { x: (this.v.x * 0.5 + 0.5) * innerWidth, y: (-this.v.y * 0.5 + 0.5) * innerHeight, front: this.v.z < 1 };
  }
  update(dt) {
    const g = this.g,
      p = g.player;
    $('.hp b').style.transform = `scaleX(${p.hp / p.maxHp})`;
    $('.co b').style.transform = `scaleX(${p.courage / 100})`;
    const full = p.courage >= 100;
    if (full !== this.full) {
      this.full = full;
      $('.co').classList.toggle('full', full);
      document.body.classList.toggle('fury', full);
      $('#furyTip').innerHTML = full ? this.keyText("[fury] Lion's Fury") : '';
    }
    this.combo(p.combo);
    this.hurtV = Math.max(0, (this.hurtV || 0) - dt * 1.6);
    g.renderer.u.uHurt.value = Math.max(this.hurtV, p.hp < 30 && !p.out ? 0.35 : 0, p.rage ? 0.17 + 0.06 * Math.sin(g.time * 8) : 0);
    const sp = p.maxSpears ? p.spears : -1;
    if (sp !== this.spN) {
      this.spN = sp;
      $('#spears').textContent = sp < 0 ? '' : `Spears ${sp}`;
      document.body.classList.toggle('hasspear', sp >= 0);
    }
    this.updateRifle(p.capturedRifle);
    this.updateReticle(p.capturedRifle);
    this.drawMarkers();
    const { threats } = g;
    for (const f of threats) {
      let b = this.bars.get(f);
      if (!b) {
        b = document.createElement('div');
        b.innerHTML = '<b></b>';
        $('#foes').append(b);
        this.bars.set(f, b);
      }
      const s = this.screen(f.pos, f.ch.height + 0.22);
      b.style.transform = `translate(${s.x}px,${s.y}px)`;
      b.style.display = s.front && !f.out && !f.holds ? '' : 'none';
      b.firstElementChild.style.transform = `scaleX(${Math.max(0, f.hp / f.maxHp)})`;
      b.classList.toggle('warn', f.warnT > 0);
      if (f.warnT > 0) f.warnT -= dt;
    }
    for (const [f, b] of this.bars)
      if (!threats.includes(f)) {
        b.remove();
        this.bars.delete(f);
      }
  }
}
