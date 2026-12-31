import { Children } from './world/Children.js';
import { Flag } from './world/Flag.js';
import { Horse } from './game/Horse.js';
import { COATS } from './characters/horseLook.js';
import { stepWind, gustAt } from './world/Wind.js';
import * as THREE from 'three';
import { Assets } from './core/Assets.js';
import { countVisits } from './core/analytics.js';
import { Audio } from './core/Audio.js';
import { Soundtrack } from './core/Soundtrack.js';
import { Voices } from './core/Voices.js';
import { Input } from './core/Input.js';
import { Renderer, QUALITY } from './core/Renderer.js';
import { Terrain } from './world/Terrain.js';
import { Atmosphere, installFog, SUN_DIR } from './world/Atmosphere.js';
import { Collision } from './world/Collision.js';
import { buildVillage } from './world/Village.js';
import { Grass, plantWorld, wind } from './world/Vegetation.js';
import { Ambience, Particles } from './world/Effects.js';
import { Host } from './world/Host.js';
import { Battlefield } from './game/Battlefield.js';
import { PLACES } from './world/layout.js';
import { Character } from './characters/Character.js';
import { ClothTail, Trail, dula, gasha, hold, mateb, rifle, shotel, spear } from './characters/gear.js';
import { CameraRig } from './game/CameraRig.js';
import { Npc } from './game/Fighter.js';
import { Player } from './game/Player.js';
import { Mission } from './game/Mission.js';
import { UI } from './game/UI.js';
import { text } from './text/index.js';
import { DESTA_SASH } from './characters/outfits.js';
import { War } from './world/War.js';
import { FightSounds } from './game/FightSounds.js';
import { Gifts } from './game/Gifts.js';
import { Spears } from './game/Techniques.js';
import { disarm } from './game/Riflemen.js';
import { LEVELS, levelOfChapter } from './data/levels.js';
import { ON_CAMPAIGN, WORLD } from './world/layout.js';
import { buildItalianPosition } from './world/ItalianPosition.js';

countVisits();

const store = JSON.parse(localStorage.getItem('adwa') || '{}'),
  query = new URLSearchParams(location.search);

const WAR_SUN = new THREE.Color(0xffb069);
const WAR_HAZE = new THREE.Color(0xc4a07c);
const ARM_REACH = 2.4; // metres to a person one may speak to

/** Owns the systems, the main loop and the rules that connect them. */
class Game {
  constructor() {
    const canvas = document.getElementById('view'),
      mobile = matchMedia('(pointer: coarse)').matches;
    this.quality = QUALITY[query.get('q')] ? query.get('q') : store.quality || (mobile ? 'low' : 'medium');
    this.q = QUALITY[this.quality];
    installFog();
    this.renderer = new Renderer(canvas, this.q);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.08, 5200);
    this.input = new Input(canvas);
    this.input.sens = store.sens ?? 1;
    this.audio = new Audio();
    this.audio.vol = store.vol ?? 0.8;
    this.soundtrack = new Soundtrack(this.audio.vol);
    this.voices = new Voices(this.audio.vol);
    this.ui = new UI(this);
    this.foes = [];
    this.posts = [];
    this.timers = [];
    this.waits = [];
    this.marks = {};
    this.time = 0;
    this.frame = 0;
    this.slow = 1;
    this.slowT = 0;
    this.stopT = 0;
    this.moodV = this.moodT = 0;
    this.gifts = new Gifts(this);
    this.choices = []; // what the player may choose to do here, see src/game/choose.js
    this.markers = [];
    this.cast = {};
    this.npcs = [];
    this.horses = [];
    this.bearers = [];
    this.npcColliders = [];
    this.allies = [];
    this.systems = [];
    this.stageFloor = null;
  }
  get store() {
    return store;
  }
  /** True while a closed set (see ClosedSet.js) hides the world: what nobody can see does not need to move. */
  get stageOpen() {
    return this.stageFloor !== null;
  }
  /** In a duel of the story, or in the middle of a battle. */
  get inFight() {
    return this.combat || Boolean(this.battlefield?.isFighting);
  }
  /** Enemies who may strike Belay at any moment. */
  get threats() {
    return [...this.foes, ...(this.battlefield?.facingBelay ?? [])];
  }
  /** Everyone and everything a weapon can hit around a place. */
  targetsAround(pos, range = 6) {
    return [...this.foes, ...this.posts, ...(this.battlefield?.enemiesNear(pos, range) ?? [])];
  }
  get part() {
    return query.get('part');
  }
  get level() {
    return +query.get('chapter') || 0;
  }
  save(o) {
    Object.assign(store, o);
    localStorage.setItem('adwa', JSON.stringify(store));
  }
  async load() {
    let done = 0;
    const steps = 10,
      tick = () => {
        this.ui.progress(++done / steps);
        return new Promise((r) => setTimeout(r));
      };
    Assets.anisotropy = this.quality === 'low' ? 2 : 8;
    const s = this.scene;
    this.terrain = new Terrain();
    s.add(this.terrain.group);
    await tick();
    this.collision = new Collision();
    this.fx = new Particles(s, (this.quality === 'low' ? 350 : 700) * (WORLD === 'adwa' ? 2 : 1));
    this.atmo = await Atmosphere.create(s, this.renderer.gl, this.q);
    await tick();
    const v = await buildVillage(s, this.terrain, this.collision);
    if (ON_CAMPAIGN) this.position = buildItalianPosition(s, this.terrain, this.collision, WORLD);
    this.war = new War(this);
    this.fightSounds = new FightSounds(this);
    this.systems.push(this.fightSounds);
    this.spears = new Spears(this);
    await tick();
    await plantWorld(s, this.terrain, this.collision, this.q);
    await tick();
    this.posts = v.posts.map((p) => ({
      ...p,
      pos: new THREE.Vector3(p.x, this.terrain.height(p.x, p.z), p.z),
      radius: 0.22,
      isPost: true,
    }));
    this.ambience = new Ambience(s, this.fx, v.fire, this.terrain);
    this.fire = v.fire;
    this.grass = new Grass(this.terrain, this.collision, this.q);
    s.add(this.grass.group);
    await tick();
    const M = PLACES.meadow,
      ch = await Character.create('boy');
    await tick();
    const p = (this.player = new Player(this, ch, M.x + 1.2, M.z + 1.6, Math.PI + 0.2));
    p.weapon = hold(ch, dula(1.18));
    p.trail = new Trail(s);
    mateb(ch);
    let cloth;
    ch.model.traverse((o) => {
      if (o.name === 'netela') cloth = o.material;
    });
    p.tail = new ClothTail(s, ch, cloth);
    p.finishers = 0;
    const T = PLACES.training,
      add = async (k, o) => {
        const n = (this.cast[k] = await Npc.create(this, o));
        this.npcs.push(n);
        this.npcColliders.push(n.collider);
        return n;
      };
    await Promise.all([
      add('elder', {
        kind: 'elder',
        name: 'Ababa Tessema',
        title: 'Your grandfather',
        x: 3.4,
        z: 4.95,
        yaw: Math.PI + 0.5,
        idle: 'sit',
        sitY: -0.02,
        mood: { smile: 0.2 },
      }),
      add('mother', {
        kind: 'woman',
        name: 'Hirut',
        title: 'Your mother',
        x: 17.6,
        z: 15.4,
        yaw: 0.8,
        idle: 'idle',
        mood: { smile: 0.35 },
      }),
      add('gebre', {
        kind: 'warrior',
        name: 'Balambaras Gebre',
        title: 'Veteran of the frontier',
        x: T.x + 5.8,
        z: T.z - 0.6,
        yaw: 1.6,
        idle: 'armsFolded',
        skill: 0.85,
        hp: 230,
        mood: { browDown: 0.3 },
      }),
      add('alemu', {
        kind: 'youth',
        name: 'Alemu',
        title: "Gebre's student",
        x: T.x - 1,
        z: T.z - 4,
        yaw: 0.4,
        idle: 'swordIdle',
        skill: 0.4,
        hp: 95,
        scale: 0.97,
      }),
      add('tariku', {
        kind: 'youth',
        name: 'Tariku',
        title: "Gebre's student",
        x: T.x - 3,
        z: T.z - 1.6,
        yaw: 2,
        idle: 'swordIdle',
        skill: 0.5,
        hp: 105,
        tint: { sash: 0x7a2a1c, tunic: 0xcfc09c, netela: 0xe4d6b8 },
      }),
      add('kebede', {
        kind: 'youth',
        name: 'Kebede',
        title: 'Messenger',
        x: 60,
        z: -240,
        idle: 'idle',
        scale: 1.01,
        tint: { sash: 0xb78a2e, tunic: 0xc9b48a },
      }),
      add('woman2', {
        kind: 'woman',
        name: 'Tsehay',
        title: 'Neighbour',
        x: -4.6,
        z: 1.6,
        yaw: 1.0,
        idle: 'talk',
        scale: 1.0,
        tint: { turban: 0x2f5a3c, sash: 0x2f5a3c },
      }),
      add('woman3', {
        kind: 'woman',
        name: 'Almaz',
        title: 'Neighbour',
        x: -3.4,
        z: 2.6,
        yaw: -2.2,
        idle: 'idle',
        scale: 0.96,
        tint: { turban: 0xe9dcc0, sash: 0xb78a2e },
      }),
      ...this.pickets(add),
    ]);
    await tick();
    this.children =
      WORLD === 'home'
        ? await Children.create(this, this.quality === 'low')
        : { update() {}, hush() {}, farewell() {}, all: [], tag: [], ganna: [], seated: [] };
    this.flag = new Flag(s, this.terrain, PLACES.flag.x, PLACES.flag.z);
    await tick();
    const { gebre, alemu, tariku, elder } = this.cast;
    for (const k of ['zewde', 'desta']) {
      const n = this.cast[k],
        w = n.ch.attach('spine_03', rifle());
      w.position.fromArray(n.ch.meta.chest);
      n.backGun = w;
      n.hidden = true;
    }
    {
      const n = this.cast.worku;
      n.hidden = true;
      n.weapon = hold(n.ch, spear());
    }
    for (const n of [alemu, tariku]) {
      n.weapon = hold(n.ch, dula(1.3));
      n.trail = new Trail(s);
    }
    gebre.weapon = hold(gebre.ch, shotel());
    gebre.trail = new Trail(s);
    gebre.weapon.visible = false;
    gebre.tempo = 1.08;
    for (const n of [p, alemu, tariku]) n.weapon.userData.staff = n.weapon.children[0];
    {
      const g = new THREE.Group(),
        sh = gasha(0.33);
      sh.position.set(0, 0, -0.235);
      sh.rotation.y = Math.PI;
      g.add(sh);
      const w = gebre.ch.attach('spine_03', g);
      w.position.fromArray(gebre.ch.meta.chest);
      w.position.y -= 0;
    }
    {
      const w = hold(elder.ch, dula(0.85));
      w.visible = false;
    }
    this.fill = new THREE.PointLight(0xffe2bf, 0, 6, 1.4);
    s.add(this.fill);
    if (WORLD === 'adwa')
      this.host = this.battlefield = new Battlefield(this, { low: 200, medium: 400, high: 580, ultra: 780 }[this.quality]);
    else this.host = new Host(s, this.terrain, this.fx, { low: 360, medium: 700, high: 1050, ultra: 1400 }[this.quality]);
    this.host.onStart = () =>
      ['zewde', 'worku', 'desta'].forEach((k) => {
        this.cast[k].hidden = false;
      });
    await this.host.load();
    this.renderer.setup(s, this.camera);
    this.rig = new CameraRig(this.camera, this.terrain, this.collision);
    this.rig.zoom = store.zoom ?? 1;
    this.rig.onZoom = (zoom) => this.save({ zoom });
    this.mission = new Mission(this);
    await this.mission.prepare();
    await tick();
    for (let i = 0; i < 40; i++) this.grass.update(M, 1);
    this.titleShot();
    this.update(0.016);
    this.renderer.gl.compile(s, this.camera);
    this.renderer.render(0.016, SUN_DIR);
    await tick();
    this.ui.menu('title');
    this.ui.welcome();
    this.last = performance.now();
    this.renderer.gl.setAnimationLoop((t) => this.loop(t));
  }
  titleShot() {
    const h = (x, z, y) => new THREE.Vector3(x, this.terrain.height(x, z) + y, z),
      run = () => {
        if (this.started) return;
        this.rig
          .play({ from: h(22, 33, 5.5), to: h(9, 31, 6.6), lookFrom: h(-3, -6, 3.6), lookTo: h(-8, -10, 4), time: 38, fov: 44 })
          .then(
            () =>
              !this.started &&
              this.rig
                .play({ from: h(-24, 8, 3.2), to: h(-15, 12.5, 2.4), lookFrom: h(4, 1, 1.8), lookTo: h(4, 2, 1.5), time: 30, fov: 42 })
                .then(run),
          );
      };
    run();
  }
  /** Add a character after loading, for later levels. */
  /** Level Two's mounts: Belay's Koster and Gebre's Dama. */
  async stable() {
    if (this.horses.length) return this.horses;
    const { gebre } = this.cast;
    this.horses = await Promise.all([
      Horse.create(this, {
        name: 'Koster',
        x: ON_CAMPAIGN ? 14 : 60,
        z: ON_CAMPAIGN ? 158 : -224,
        yaw: -1.57,
        scale: 0.97,
        coat: COATS.bay,
        master: this.player,
      }),
      Horse.create(this, {
        name: 'Dama',
        x: ON_CAMPAIGN ? 16 : 62,
        z: ON_CAMPAIGN ? 154 : -226,
        yaw: -1.57,
        scale: 1.05,
        coat: COATS.grey,
        master: gebre,
      }),
    ]);
    for (const h of this.horses) this.npcColliders.push(h.collider);
    document.body.classList.add('hashorse');
    return this.horses;
  }
  /** Level One's mount: the old grey mare of Belay's family. */
  async bringMare() {
    const { x, z } = PLACES.meadow;
    const mare = await Horse.create(this, {
      name: 'Dalcha',
      x: x + 3.5,
      z: z + 0.5,
      yaw: 0.5,
      scale: 0.94,
      coat: COATS.grey,
      master: this.player,
    });
    this.horses = [mare];
    this.npcColliders.push(mare.collider);
    document.body.classList.add('hashorse');
    return mare;
  }
  /** She goes home before the war; Koster comes later. */
  sendMareHome(mare) {
    mare.dismount(true);
    this.scene.remove(mare.root);
    this.horses = this.horses.filter((horse) => horse !== mare);
    this.npcColliders = this.npcColliders.filter((collider) => collider !== mare.collider);
    document.body.classList.remove('hashorse');
  }
  horseNear(taken) {
    const p = this.player,
      h = this.horses[0];
    return !taken &&
      h &&
      !h.rider &&
      !h.hold &&
      !p.riding &&
      p.control &&
      !this.talking &&
      (!this.combat || this.cavalry) &&
      p.state === 'free' &&
      p.onGround &&
      h.distTo(p) < 2
      ? h
      : null;
  }
  /** Whistle: a waiting or distant horse comes; a horse already at your shoulder is told to stay. */
  callHorse() {
    const h = this.horses[0],
      p = this.player;
    if (!h || p.riding || h.hold) return;
    this.audio.whistle();
    const stay = h.follow && h.distTo(p) < 7;
    h.follow = !stay;
    h.called = !stay;
    this.ui.hint(stay ? `${h.name} waits here. [call] to call again` : `${h.name} is coming and will walk with you`, 3);
  }
  /** Fighters resting on the ridge while the army passes. They stay out of sight until the news comes. */
  pickets(add) {
    const R = PLACES.ridge,
      z = R.z - 6.5,
      at = (key, kind, name, title, dx, dz, yaw, idle, o = {}) => add(key, { kind, name, title, x: R.x + dx, z: z + dz, yaw, idle, ...o });
    return [
      at('zewde', 'fighter', 'Zewde', 'Rifleman from Gojjam', -4.3, 0.7, 2.7, 'armsFolded', { mood: { browDown: 0.3 } }),
      at('worku', 'guard', 'Worku', 'Spearman from Wello', -5.5, -0.5, 2.2, 'idle', { mood: { browDown: 0.2 } }),
      at('desta', 'fighter', 'Desta', 'Rifleman from Shewa', -6.4, 1.3, 1.5, 'talk', {
        scale: 0.97,
        tint: { tunic: 0xb79f74, netela: 0xcdb88e, turban: 0xcbb58a, sash: DESTA_SASH, skin: [0.92, 1.16, 1.4] },
        mood: { smile: 0.2 },
      }),
    ];
  }
  async recruit(k, o) {
    const n = (this.cast[k] = await Npc.create(this, o));
    this.npcs.push(n);
    this.npcColliders.push(n.collider);
    return n;
  }
  begin(chapter = +query.get('chapter') || 0) {
    if (this.started) return;
    this.started = true;
    this.audio.start();
    this.ui.menu(null);
    this.input.enabled = true;
    this.input.capture();
    this.ui.hud(true);
    this.gifts.carry();
    this.mission.run(chapter).catch((e) => console.error(e));
  }
  pause() {
    if (!this.started || this.paused || this.finished) return;
    this.paused = true;
    this.input.enabled = false;
    this.input.release();
    this.ui.menu('pause');
    this.audio.ctx?.suspend();
    this.voices.pause();
  }
  resume() {
    this.paused = false;
    this.input.enabled = true;
    this.ui.menu(null);
    this.audio.ctx?.resume();
    this.voices.resume();
    this.input.capture();
    this.last = performance.now();
  }
  freeRoam() {
    this.finished = false;
    const { alemu } = this.cast;
    this.interact = { npc: alemu, label: 'Spar with Alemu' };
    (async () => {
      for (;;) {
        await this.until(() => alemu.met);
        alemu.met = false;
        await this.mission.duel([alemu, this.cast.tariku], 'A friendly bout', 'Train as long as you like.');
        this.ui.objective('Free roam', 'Speak to Alemu to train again.');
      }
    })();
  }
  /* scheduling in game time, so pausing and slow motion are respected */
  after(t, f) {
    this.timers.push({ t: this.time + t, f });
  }
  wait(t) {
    return new Promise((r) => this.after(t, r));
  }
  until(f) {
    return new Promise((r) => this.waits.push({ f, r }));
  }
  slowmo(s, t) {
    this.slow = s;
    this.slowT = t;
  }
  unlocked(k) {
    this.marks[k] = true;
  }
  hintOnce(k, t = "[fury] Courage is full. Release Lion's Fury") {
    if (this['h' + k]) return;
    this['h' + k] = true;
    this.ui.hint(t, 5);
  }
  /** From the menus. Levels One and Two share a landscape, so from the title they start without a reload. */
  playLevel(level) {
    const loaded = levelOfChapter(this.level);
    const needsNoReload = level === loaded || (level.id === 'road' && loaded.id === 'village');
    if (!this.started && needsNoReload) this.begin(level.chapter);
    else this.goLevel(level.chapter);
  }
  /** Another level that needs another landscape: reload the page into it. */
  goLevel(n) {
    const reached = LEVELS.indexOf(levelOfChapter(n)) + 1;
    this.save({ level: Math.max(store.level || 0, reached) });
    const q = new URLSearchParams(location.search);
    q.delete('part');
    if (n) q.set('chapter', n);
    else q.delete('chapter');
    if (q.toString() === location.search.slice(1)) location.reload();
    else location.search = q;
  }
  /** Belay is never left lying: outside a fight, friends help him up. */
  async standUp() {
    const p = this.player;
    this.ui.hint('Down, but not beaten. Get up, Belay.', 3);
    await this.wait(2.6);
    if (p.out) {
      p.revive();
      p.invuln = 2.5;
    }
  }
  /** Struck down by a blast, with no duel around it. */
  fell(n, from, dmg) {
    n.hp -= dmg * (n.ally ? 0.5 : 1);
    n.release?.();
    n.hush?.();
    n.free();
    n.knock(from, 7);
    if (n.hp <= 0) {
      this.fightSounds.fallen(n);
      n.hp = 0;
      n.out = true;
      n.state = 'down';
      n.ch.once('knockback', { hold: true, fade: 0.06 });
      if (n.ally) this.rise(n);
      else this.battlefield?.championFell(n.pos);
    } else {
      this.fightSounds.hurt(n);
      n.state = 'stun';
      n.stunT = 1;
      n.ch.once('hitHead', { speed: 1.1, fade: 0.05, hold: true });
    }
  }
  /** A friend who goes down is dragged clear and is back on his feet a little later. */
  rise(n) {
    if (n.fallen) return;
    this.after(7, () => {
      if (!n.ally || n.fallen || !n.out) return;
      n.hp = n.maxHp;
      n.out = false;
      n.state = 'stun';
      n.stunT = 1.3;
      n.ch.once('getUp', { speed: 1.2, fade: 0.25, out: 0.25 });
    });
  }
  setMarker(t) {
    this.markT = t;
  }
  setMood(v) {
    this.moodT = v;
  }
  telegraph(f) {
    f.warnT = 0.4;
  }
  /** One place where every blow is judged: guard, parry, damage, and the feedback that sells it. */
  resolveHit(a, b, m) {
    if (b.isSoldier) return this.battlefield.strike(a, b, m);
    if (!a.ally && a !== this.player && b !== this.player && !m.soft) {
      const s = this.stopT,
        k = this.rig.shakeP,
        w = this.slow,
        t = this.slowT;
      this.resolveHit(a, b, { ...m, dmg: m.dmg * 0.5, soft: 1 });
      this.stopT = s;
      this.rig.shakeP = k;
      this.slow = w;
      this.slowT = t;
      return;
    }
    if (a.ally && !m.soft) {
      const s = this.stopT,
        k = this.rig.shakeP;
      this.resolveHit(a, b, { ...m, dmg: m.dmg * 0.45 * (this.rally?.strength ?? 1), soft: 1 });
      this.stopT = s;
      this.rig.shakeP = k;
      return;
    } // a friend helps without stealing the fight
    if (a === this.player && a.sword && !m.soft) m = { ...m, dmg: m.dmg * 1.25 * this.gifts.strength * (a.rage ? 1.35 : 1) };
    const pt = b.pos.clone().lerp(a.pos, 0.25);
    pt.y += b.isPost ? 1.15 : b.ch.height * 0.68;
    const mine = a === this.player;
    if (b.isPost) {
      b.vel += m.big ? 7 : 4;
      b.dir.set(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z).normalize();
      this.audio.hit(m.big ? 1 : 0.75);
      this.fightSounds.struck(b, m);
      this.audio.clack(0.5);
      this.fx.dust(pt.x, pt.y - 0.1, pt.z, 4, 0.5);
      for (let i = 0; i < 7; i++)
        this.fx.emit({
          x: pt.x,
          y: pt.y,
          z: pt.z,
          vx: (Math.random() - 0.5) * 3,
          vy: Math.random() * 2.5,
          vz: (Math.random() - 0.5) * 3,
          g: -6,
          life: 0.7,
          s0: 0.035,
          s1: 0.03,
          a: 1,
          r: 1.0,
          gr: 0.72,
          b: 0.3,
        });
      this.stopT = m.big ? 0.07 : 0.035;
      this.rig.shake(m.big ? 0.55 : 0.25);
      this.onPost?.();
      if (m.name === 'finisher') this.player.finishers++;
      if (m.name === 'heavy') this.marks.heavy = true;
      this.player.gain(2);
      return;
    }
    if (b === this.player) {
      if (m.shot && (b.state === 'dodge' || b.state === 'slide') && b.invuln > 0) this.unlocked('dodgedShot');
      if (b.invuln > 0 || b.out) return;
      const facing = Math.cos(Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z) - b.yaw) > 0.1;
      if (b.state === 'block' && facing && !m.shot && !b.riding) {
        if (b.blockT < 0.24) {
          this.marks.parry = this.marks.block = this.marks.guarded = true;
          this.audio.parry();
          this.fightSounds.blocked(a, b, { hard: true });
          this.fx.sparks(pt, 22, true);
          this.slowmo(0.28, 0.55);
          this.rig.shake(0.6);
          this.ui.flash('PARRY', 'መከተ!');
          b.gain(22);
          a.free();
          a.state = 'stun';
          a.stunT = 1.5;
          a.move = null;
          a.knock(b, 3.4);
          a.ch.once('hitHead', { speed: 0.75, fade: 0.05, hold: true });
          a.release?.();
          a.openT = this.time + 1.5;
          b.openCounter(a);
          return;
        }
        if (!m.breaks || b.shield) {
          this.marks.block = this.marks.guarded = true;
          this.audio.clack(1);
          this.fightSounds.blocked(a, b);
          this.fx.sparks(pt, 9);
          this.rig.shake(0.3);
          b.knock(a, 2.4);
          b.gain(3);
          b.ch.once('block', { speed: 1.6, start: 0.1, end: 0.32, hold: true, fade: 0.03 });
          return;
        }
        this.ui.flash('GUARD BROKEN');
      }
      if (b.hurt(a, m)) {
        if (m.shot) this.marks.wasShot = true;
        this.audio.hit(1);
        this.fightSounds.struck(b, m);
        if (b.out) this.fightSounds.fallen(b);
        else this.fightSounds.hurt(b);
        this.fx.sparks(pt, 6);
        this.stopT = 0.06;
        this.rig.shake(0.9);
      }
      return;
    }
    if (m.kick) {
      this.audio.land(1);
      if (b.openT > this.time && !b.disarmed) {
        disarm(b);
        this.ui.flash('DISARMED', 'ትጥቁን ፈታ');
        this.marks.disarm = true;
      }
      if (b.guardT > 0 || (b.chain || 0) >= 2 || b.ai?.mode === 'wind') {
        m = { ...m, stun: 1.25 };
        this.marks.kick = true;
        b.openT = this.time + 1.2;
        if (mine) a.openCounter(b);
      }
      this.marks.kickHit = true;
    }
    if (b.guards(m)) {
      this.audio.clack(0.9);
      this.fightSounds.blocked(a, b);
      this.fx.sparks(pt, 9);
      this.stopT = 0.03;
      this.rig.shake(0.25);
      b.guardT = 0.5;
      b.face(a.pos);
      b.ch.once(b.kind === 'warrior' ? 'shieldHit' : 'block', { speed: 1.9, end: 0.55, fade: 0.05, out: 0.2 });
      b.state = 'stun';
      b.stunT = 0.28;
      b.knock(a, 2.4);
      return;
    }
    b.chain = this.time - (b.chainT || 0) < 1.6 ? (b.chain || 0) + 1 : 1;
    b.chainT = this.time;
    b.hp -= m.dmg;
    this.audio.hit(m.big ? 1.15 : 0.9);
    this.fightSounds.struck(b, m);
    if (b.hp <= 0) this.fightSounds.fallen(b);
    else this.fightSounds.hurt(b);
    if (m.big) this.audio.slam();
    this.fx.sparks(pt, m.big ? 16 : 8, m.name === 'fury');
    this.fx.dust(pt.x, pt.y - 0.2, pt.z, 3, 0.5);
    this.stopT = m.big ? 0.1 : 0.045;
    this.rig.shake(m.big ? 0.8 : 0.35);
    if (mine) {
      a.combo++;
      a.comboT = 2.4;
      a.gain(m.name === 'fury' ? 0 : m.big ? 9 : 6);
      if (m.name === 'finisher') a.finishers++;
      if (m.name === 'heavy') this.marks.heavy = true;
    }
    b.release?.();
    b.free();
    b.move = null;
    b.face(a.pos);
    b.knock(a, m.knock ? 6.5 : 2.6);
    if (b.hp <= 0) {
      b.hp = 0;
      b.out = true;
      b.state = 'down';
      b.ch.once('knockback', { speed: 1.0, hold: true, fade: 0.06 });
      this.fx.dust(b.pos.x, b.pos.y, b.pos.z, 14, 1.2);
      if (b.ally) this.rise(b);
      else this.battlefield?.championFell(b.pos);
      if (this.foes.length < 3 || this.foes.every((f) => f.out)) this.slowmo(0.35, 0.5);
    } else {
      b.state = 'stun';
      b.stunT = m.stun || (m.knock ? 0.8 : 0.42);
      b.ch.once(m.knock ? 'hitHead' : 'hitChest', { speed: 1.15, fade: 0.05, hold: true });
      if (b.ai) {
        b.ai.mode = 'circle';
        b.ai.t = 0.15 + Math.random() * (1 - b.skill);
      }
    }
  }
  loop(t) {
    const ms = t - this.last;
    this.last = t;
    if (ms <= 0) return;
    this.renderer.adapt(ms);
    const dt = Math.min(0.05, ms / 1000);
    this.input.poll(dt);
    if (!this.paused) this.update(dt);
    this.input.endFrame();
    this.renderer.render(dt, SUN_DIR);
  }
  /** One frame. `real` is the time that passed for the person playing; the world's own time can run slower. */
  update(real) {
    this.frame++;
    const dt = this.worldTime(real);
    this.runTimers();
    this.updatePeople(dt);
    this.updateWorld(dt);
    this.updateMarkers();
    this.updatePosts(dt);
    this.updateInteraction();
    this.rig.update(real, this.player, this.input);
    this.updateFillLight(real);
    this.updateSurroundings(dt);
    this.updateSound(real);
    this.updateMood(dt);
    if (this.started) this.ui.update(real);
  }

  /** Slow motion and the short freeze when a blow lands. */
  worldTime(real) {
    if (this.slowT > 0 && (this.slowT -= real) <= 0) this.slow = 1;
    let dt = real * this.slow;
    if (this.stopT > 0) {
      this.stopT -= real;
      dt *= 0.06;
    }
    this.time += dt;
    return dt;
  }

  /** Runs what `after()` planned, and wakes what waits for `until()`. */
  runTimers() {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.time >= this.timers[i].t) this.timers.splice(i, 1)[0].f();
    }
    for (let i = this.waits.length - 1; i >= 0; i--) {
      if (this.waits[i].f()) this.waits.splice(i, 1)[0].r();
    }
  }

  updatePeople(dt) {
    const { player } = this;
    player.update(dt);
    if (!this.stageOpen) {
      for (const npc of this.npcs) npc.update(dt);
      for (const horse of this.horses) horse.update(dt);
    }
    if (player.riding) player.mounted(dt);
  }

  updateWorld(dt) {
    const { pos } = this.player;
    this.spears.update(dt);
    for (const system of this.systems) system.update(dt);
    for (const carryFlag of this.bearers) carryFlag();
    this.war.update(dt);
    if (!this.stageOpen) this.children.update(dt);
    stepWind(dt);
    this.audio.gust = gustAt(pos.x, pos.z);
    if (!this.stageOpen) this.flag.update(dt, this.camera.position, this.audio, this.cameraDirection());
  }

  cameraDirection() {
    return this.camera.getWorldDirection(new THREE.Vector3());
  }

  /** Gold markers float over people and places: one target, several, or a function that gives them anew in every frame. */
  updateMarkers() {
    const targets = typeof this.markT === 'function' ? this.markT() : [this.markT];
    this.markers = targets.filter(Boolean).map((target) => {
      const { pos, label, ch, x, z, h = 2 } = target;
      return pos ? { x: pos.x, y: pos.y + ch.height + 0.55, z: pos.z, label } : { x, y: this.terrain.height(x, z) + h, z, label };
    });
  }

  /** Training posts swing back after a hit, like a stiff spring. */
  updatePosts(dt) {
    for (const post of this.posts) {
      post.vel += (-post.wob * 130 - post.vel * 5) * dt;
      post.wob += post.vel * dt;
      const lean = THREE.MathUtils.clamp(post.wob * 0.55, -0.4, 0.4);
      post.group.quaternion.setFromAxisAngle(new THREE.Vector3(post.dir.z, 0, -post.dir.x), lean);
    }
  }
  /** What the interact key does here. Only the first match counts: a person of the story, a free choice, a horse, a rifle, a chat. */
  updateInteraction() {
    const { player, input, interact } = this;
    const pressed = () => input.hit('interact');

    let personNear = Boolean(interact) && !this.talking && player.control && !this.combat && player.distTo(interact.npc) < 2.4;
    if (personNear && pressed()) {
      interact.npc.met = true;
      personNear = false;
    }
    const choice = personNear ? null : this.choiceNear();
    if (choice && pressed()) {
      choice.take();
      input.pressed.delete('interact');
      return this.ui.prompt('');
    }
    const horse = this.horseNear(personNear || choice);
    if (horse && pressed()) {
      horse.mount(player);
      input.pressed.delete('interact');
    }
    if (input.hit('call') && player.control && !this.talking) {
      if (this.combat && this.rally) this.rally.call();
      else if (!this.combat || this.cavalry) this.callHorse();
    }

    const rifle = personNear || choice || horse ? null : player.capturedRifle?.takeable();
    if (rifle && pressed()) player.capturedRifle.take(rifle);

    const chatKey = personNear || choice || horse || rifle || player.riding ? null : this.mission.chatWith();
    if (chatKey && pressed()) this.mission.chat(chatKey);

    this.ui.prompt(this.promptFor({ personNear, choice, horse, rifle, chatKey }));
  }

  /** The nearest thing within reach that the player may choose to do. */
  choiceNear() {
    const { player } = this;
    if (this.talking || this.combat || player.riding || !player.control || player.state !== 'free') return null;
    const distance = ({ at }) => Math.hypot((at.pos ?? at).x - player.pos.x, (at.pos ?? at).z - player.pos.z);
    const [nearest] = this.choices
      .filter((choice) => !choice.at.walking && distance(choice) < (choice.reach ?? ARM_REACH))
      .sort((a, b) => distance(a) - distance(b));
    return nearest ?? null;
  }
  promptFor({ personNear, choice, horse, rifle, chatKey }) {
    const { player } = this;
    if (player.riding) {
      const canGetDown = player.control && !this.talking && player.riding.k >= 1 && player.riding.v < 1;
      return canGetDown ? 'Get down' : '';
    }
    if (personNear) return this.interact.label;
    if (choice) return choice.label;
    if (horse) return `Ride ${horse.name}`;
    if (rifle) return text.rifle.take;
    if (chatKey && !this.talking) return `Talk to ${this.cast[chatKey].name}`;
    return '';
  }

  /** A soft light from the camera, so that faces can be read in conversations. */
  updateFillLight(real) {
    const target = this.rig.shot && this.talking ? 3.2 : 0;
    this.fill.intensity += (target - this.fill.intensity) * Math.min(1, real * 5);
    this.fill.position.copy(this.camera.position);
    this.fill.position.y += 0.5;
  }

  /** Shadows, grass and small life are only kept up around the place that matters: the shot, or the player. */
  updateSurroundings(dt) {
    const eye = this.camera.position;
    const { pos } = this.player;
    const { shot } = this.rig;
    const { shadowRange } = this.q;
    const ahead = this.cameraDirection();
    const focus = shot
      ? eye.clone().addScaledVector(ahead, shadowRange * 0.55)
      : pos.clone().addScaledVector(ahead.setY(0), shadowRange * 0.35);
    focus.y = this.stageFloor ?? this.terrain.height(focus.x, focus.z);

    wind.uWho.value.copy(pos);
    this.atmo.update(focus);
    if (!this.stageOpen) {
      this.grass.update(shot ? eye.clone().lerp(focus, 0.6) : pos, shot ? 3 : 2);
      this.ambience.update(dt, eye, pos);
      this.host.update(dt, eye, this.camera);
    }
    this.fx.update(dt);
  }

  updateSound(real) {
    const { pos } = this.player;
    this.soundtrack.setDialogue(Boolean(this.ui.advance));
    this.audio.update(real, {
      fireDist: Math.hypot(pos.x - this.fire.x, pos.z - this.fire.z),
      exposure: THREE.MathUtils.clamp((pos.y - 6) / 9, 0, 1),
    });
  }

  /** From the clear light of peace (0) to the dusty gold of war (1). */
  updateMood(dt) {
    if (this.hours) {
      this.hours.update(dt); // a level that goes through a whole day has its own light
      return;
    }
    this.moodV += (this.moodT - this.moodV) * Math.min(1, dt * 0.35);
    const war = this.moodV;
    const { fog } = this.scene;
    this.renderer.u.uWarm.value = war * 0.4;
    this.atmo.sun.color.setHex(0xffdcae).lerp(WAR_SUN, war);
    fog.color.setHex(0xa3b0bd).lerp(WAR_HAZE, war);
    fog.density = 0.00078 + war * 0.00022 + (this.smoke || 0);
  }
}

const game = (window.adwa = new Game());
document.addEventListener('pointerlockchange', () => {
  if (
    !document.pointerLockElement &&
    !game.input.touch &&
    game.started &&
    !game.talking &&
    game.player.control &&
    !game.input.drag &&
    game.wasLocked
  )
    game.pause();
  game.wasLocked = !!document.pointerLockElement;
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.paused) game.resume();
    else game.pause();
  }
});
document.addEventListener('visibilitychange', () => document.hidden && game.pause());
game
  .load()
  .then(() => {
    window.ready = true;
  })
  .catch((e) => {
    console.error(e);
    document.querySelector('#loading p').textContent = 'The game could not start: ' + e.message;
  });
