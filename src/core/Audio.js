import { SoundBank } from './SoundBank.js';

/**
 * The sounds of the world, made at runtime: wind, fire, birds, steps, blows and guns.
 * Fists, blades and voices in a fight are recordings, in `bank`.
 * There is no music here. The only music in the game is the recorded songs in Soundtrack.js.
 */
export class Audio {
  constructor() {
    this.on = false;
    this.vol = 0.8;
  }
  start() {
    if (this.ctx) return this.ctx.resume();
    const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = C.createGain();
    this.master.gain.value = this.vol;
    const k = C.createDynamicsCompressor();
    this.master.connect(k).connect(C.destination);
    this.on = true;
    const n = C.sampleRate * 2,
      b = (this.noise = C.createBuffer(1, n, C.sampleRate)),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = C.createBuffer(2, C.sampleRate * 2.4, C.sampleRate);
    for (let c = 0; c < 2; c++) {
      const a = ir.getChannelData(c);
      for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.2);
    }
    this.rev = C.createConvolver();
    this.rev.buffer = ir;
    const rg = C.createGain();
    rg.gain.value = 0.32;
    this.rev.connect(rg).connect(this.master);
    this.wind = this.loop(420, 0.5, 0.05);
    this.leaves = this.loop(3400, 0.4, 0.01);
    this.fire = this.loop(900, 0.7, 0);
    this.mode = 'calm'; // birds sing only in calm
    this.bank = new SoundBank(this);
  }
  setVolume(v) {
    this.vol = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  loop(f, q, g) {
    const C = this.ctx,
      s = C.createBufferSource(),
      F = C.createBiquadFilter(),
      G = C.createGain();
    s.buffer = this.noise;
    s.loop = true;
    F.type = 'bandpass';
    F.frequency.value = f;
    F.Q.value = q;
    G.gain.value = g;
    s.connect(F).connect(G).connect(this.master);
    s.start(0, Math.random());
    return { F, G };
  }
  burst(f, q, g, a, d, type = 'bandpass', f2, wet = 0, when = 0) {
    if (!this.on) return;
    const C = this.ctx,
      t = C.currentTime + when,
      s = C.createBufferSource(),
      F = C.createBiquadFilter(),
      G = C.createGain();
    s.buffer = this.noise;
    F.type = type;
    F.Q.value = q;
    F.frequency.setValueAtTime(f, t);
    if (f2) F.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    G.gain.setValueAtTime(0, t);
    G.gain.linearRampToValueAtTime(g, t + a);
    G.gain.exponentialRampToValueAtTime(0.0004, t + a + d);
    s.connect(F).connect(G).connect(this.master);
    if (wet) {
      const w = C.createGain();
      w.gain.value = wet;
      G.connect(w).connect(this.rev);
    }
    s.start(t, Math.random());
    s.stop(t + a + d + 0.05);
  }
  tone(f, g, d, { type = 'sine', f2, when = 0, a = 0.004, wet = 0 } = {}) {
    if (!this.on) return;
    const C = this.ctx,
      t = Math.max(C.currentTime, when || 0),
      o = C.createOscillator(),
      G = C.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * 0.7);
    G.gain.setValueAtTime(0, t);
    G.gain.linearRampToValueAtTime(g, t + a);
    G.gain.exponentialRampToValueAtTime(0.0004, t + a + d);
    o.connect(G).connect(this.master);
    if (wet) {
      const w = C.createGain();
      w.gain.value = wet;
      G.connect(w).connect(this.rev);
    }
    o.start(t);
    o.stop(t + a + d + 0.05);
  }
  /* gameplay */
  step(run, dist = 0) {
    const g = (run ? 0.15 : 0.075) / (1 + dist * 0.35);
    this.burst(500 + Math.random() * 250, 0.9, g, 0.004, 0.07, 'lowpass');
    this.burst(2300 + Math.random() * 900, 0.8, g * 0.35, 0.01, 0.06);
  }
  whistle() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(1500, 0.1, 0.22, { f2: 2300, a: 0.02, wet: 0.5 });
    this.tone(2250, 0.11, 0.36, { f2: 1650, when: t + 0.24, a: 0.02, wet: 0.6 });
  }
  whoosh(p = 1) {
    this.burst(500, 1.3, 0.22 * p, 0.07, 0.16, 'bandpass', 1900);
  }
  hit(p = 1) {
    this.tone(165, 0.4 * p, 0.13, { f2: 60 });
    this.burst(1500, 1.1, 0.34 * p, 0.002, 0.07);
    this.tone(880, 0.07 * p, 0.05, { type: 'triangle', f2: 500 });
  }
  clack(p = 1) {
    this.tone(1150, 0.2 * p, 0.07, { type: 'triangle', f2: 820, wet: 0.3 });
    this.tone(610, 0.24 * p, 0.09, { f2: 430 });
    this.burst(2600, 2, 0.22 * p, 0.001, 0.04);
  }
  parry() {
    this.clack(1.3);
    this.tone(1760, 0.11, 0.7, { wet: 0.6 });
    this.tone(2637, 0.06, 0.9, { wet: 0.6 });
  }
  land(p = 1) {
    this.tone(95, 0.3 * p, 0.13, { f2: 45 });
    this.burst(420, 0.8, 0.25 * p, 0.003, 0.14, 'lowpass');
  }
  slam() {
    this.tone(80, 0.75, 0.5, { f2: 30, wet: 0.3 });
    this.burst(300, 0.7, 0.6, 0.004, 0.4, 'lowpass', 80, 0.4);
  }
  drum(g = 0.6, f = 74, when = 0) {
    this.tone(f * 1.9, g, 0.55, { f2: f, when, wet: 0.5 });
    this.burst(700, 0.8, g * 0.3, 0.002, 0.06, 'lowpass', 0, 0.2, Math.max(0, when - (this.ctx?.currentTime || 0)));
  }
  /** A light tap on cloth. */
  ui() {
    this.burst(900, 0.8, 0.05, 0.003, 0.05, 'lowpass');
  }
  /** A page turning. */
  page() {
    this.burst(1700 + Math.random() * 500, 0.7, 0.035, 0.03, 0.09, 'bandpass', 3000);
  }
  /** A new goal: a parchment unrolled. */
  objective() {
    this.burst(1200, 0.7, 0.06, 0.05, 0.16, 'bandpass', 2600);
    this.burst(2200, 0.7, 0.045, 0.04, 0.2, 'bandpass', 1300, 0, 0.18);
  }
  fury() {
    this.tone(110, 0.3, 1.3, { type: 'sawtooth', f2: 220, a: 0.2, wet: 0.4 });
    this.drum(0.8, 60);
  }
  /* war: distance softens a sound and delays it, as the real thing does */
  shot(far = 0, big = 1) {
    if (!this.on) return;
    const g = (0.8 * big) / (1 + far * 0.055),
      w = Math.min(0.9, far / 330);
    this.burst(1700 / (1 + far * 0.02), 0.6, g * 0.55, 0.001, 0.1, 'lowpass', 300, 0.5, w);
    this.burst(260, 0.7, g * 0.7, 0.002, 0.22 * big, 'lowpass', 70, 0.7, w);
    this.tone(120, g * 0.45, 0.16 * big, { f2: 42, when: this.ctx.currentTime + w, wet: 0.4 });
  }
  ricochet() {
    if (!this.on) return;
    const f = 1900 + Math.random() * 900;
    this.tone(f, 0.06, 0.34, { f2: f * 0.55, wet: 0.6 });
    this.burst(3200, 1.5, 0.1, 0.001, 0.05);
  }
  boom(far = 0, k = 1) {
    if (!this.on) return;
    const g = Math.min(1.15, (1.5 * k) / (1 + far * 0.028)),
      w = Math.min(0.8, far / 330);
    this.tone(72, g * 0.9, 1.2, { f2: 22, when: this.ctx.currentTime + w, wet: 0.5 });
    this.burst(520, 0.5, g, 0.004, 1.1, 'lowpass', 55, 0.7, w);
    this.burst(1900, 0.7, g * 0.4, 0.002, 0.28, 'bandpass', 500, 0.3, w);
    for (let i = 0; i < 5; i++)
      this.burst(900 + Math.random() * 1500, 1.2, g * 0.07, 0.004, 0.08, 'bandpass', 0, 0.2, w + 0.5 + Math.random());
  }
  whistleDown(t, far = 0) {
    if (!this.on) return;
    const g = 0.13 / (1 + far * 0.035);
    this.tone(1650, g, t, { f2: 420, a: t * 0.5, wet: 0.4 });
  }
  scream(near = 1) {
    if (!this.on) return;
    const f = 520 + Math.random() * 320;
    this.tone(f, 0.05 * near, 0.7, { type: 'triangle', f2: f * 0.62, a: 0.05, wet: 0.7 });
  }
  /** Bomber engines: three slightly different notes that beat against each other. */
  drone() {
    if (!this.on || this.dr) return;
    const C = this.ctx,
      G = C.createGain(),
      F = C.createBiquadFilter();
    F.type = 'lowpass';
    F.frequency.value = 320;
    G.gain.value = 0;
    for (const f of [71, 73.4, 76.9, 146]) {
      const o = C.createOscillator(),
        a = C.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      a.gain.value = f > 100 ? 0.12 : 0.3;
      o.connect(a).connect(F);
      o.start();
    }
    F.connect(G).connect(this.master);
    G.connect(this.rev);
    this.dr = { G, F };
  }
  droneAt(d) {
    if (!this.dr) return;
    const T = this.ctx.currentTime;
    this.dr.G.gain.setTargetAtTime(d > 900 ? 0 : 0.42 / (1 + (d / 85) ** 1.7), T, 0.25);
    this.dr.F.frequency.setTargetAtTime(160 + 900 / (1 + d / 60), T, 0.3);
  }
  /** A child's laugh, far off: quick falling syllables. */
  giggle(near) {
    if (!this.ctx) return;
    const f = 520 + Math.random() * 240,
      n = (3 + Math.random() * 4) | 0;
    for (let i = 0; i < n; i++)
      this.tone(f * (1.12 - i * 0.045), 0.022 * near, 0.085, {
        f2: f * (0.9 - i * 0.04),
        when: this.ctx.currentTime + i * 0.125,
        a: 0.014,
        wet: 0.5,
      });
  }
  bird() {
    const n = (2 + Math.random() * 5) | 0,
      f = 2100 + Math.random() * 1900,
      up = Math.random() < 0.5;
    for (let i = 0; i < n; i++)
      this.tone(f, 0.012 + Math.random() * 0.014, 0.07, {
        f2: f * (up ? 1.3 : 0.78),
        when: this.ctx.currentTime + i * (0.1 + Math.random() * 0.04),
        a: 0.012,
        wet: 0.8,
      });
  }
  /** Wind, leaves, fire, birds, and a heartbeat when Belay is in danger. */
  update(dt, { fireDist = 99, exposure = 0 } = {}) {
    if (!this.on) return;
    const T = this.ctx.currentTime,
      gust = this.gust ?? 0.5;
    this.wind.G.gain.setTargetAtTime(0.022 + 0.05 * gust + exposure * 0.1, T, 0.5);
    this.wind.F.frequency.setTargetAtTime(300 + gust * 320, T, 0.5);
    this.leaves.G.gain.setTargetAtTime(0.004 + 0.013 * gust, T, 0.4);
    this.fire.G.gain.setTargetAtTime(Math.max(0, 0.06 * (1 - fireDist / 11)), T, 0.2);
    if (this.heart && (this.hbT = (this.hbT || 0) - dt) < 0) {
      this.hbT = 0.78;
      this.tone(58, 0.34, 0.14, { f2: 38 });
      this.tone(52, 0.26, 0.14, { f2: 34, when: T + 0.2 });
    }
    if (Math.random() < dt * 0.42 && this.mode === 'calm') this.bird();
    if (fireDist < 9 && Math.random() < dt * 6) this.burst(1800 + Math.random() * 2500, 3, 0.05 * (1 - fireDist / 9), 0.001, 0.02);
  }
}
