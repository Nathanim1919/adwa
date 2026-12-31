import { Body, MOVES } from './Fighter.js';
import { Techniques, heavyAfter } from './Techniques.js';

const G = 19,
  JUMP = 6.6;
/** Input-driven hero: locomotion, jumping, crouching and the full staff-fighting move set. */
export class Player extends Body {
  constructor(game, ch, x, z, yaw) {
    super(game, ch, x, z, yaw);
    this.radius = 0.26;
    this.courage = 0;
    this.crouch = false;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.regenT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.invuln = 0;
    this.blockT = 0;
    this.armed = true;
    this.control = false;
    ch.play('idle');
    ch.setMood({ browUp: 0.3, smile: 0.25 });
  }
  /** Nearest foe in reach of the soft lock, preferring where the player is facing. */
  pick(range, dirYaw = null) {
    let b = null,
      s = 1e9;
    const { inFight, foes, posts, battlefield } = this.game;
    for (const f of inFight ? [...foes, ...(battlefield?.enemiesNear(this.pos, range) ?? [])] : posts) {
      if (f.out) continue;
      const d = this.distTo(f);
      if (d > range) continue;
      const a = Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z),
        off = Math.abs(Math.atan2(Math.sin(a - (dirYaw ?? this.yaw)), Math.cos(a - (dirYaw ?? this.yaw)))),
        v = d + off * 1.1;
      if (v < s) {
        s = v;
        b = f;
      }
    }
    return b;
  }
  update(dt) {
    if (this.riding) return;
    /* the horse moves and poses its rider */ const g = this.game,
      I = g.input,
      on = this.control && I.enabled;
    const mv = on ? I.move : { x: 0, y: 0, l: 0 },
      cy = g.rig.yaw,
      wx = mv.x * Math.cos(cy) + mv.y * Math.sin(cy),
      wz = -mv.x * Math.sin(cy) + mv.y * Math.cos(cy),
      want = mv.l > 0.08 ? Math.atan2(wx, wz) : null;
    this.target = g.inFight ? this.pick(8) : null;
    this.invuln -= dt;
    this.counterT = (this.counterT || 0) - dt;
    if (this.rage && g.combat) this.courage = Math.min(100, this.courage + dt * 5);
    this.coyote -= dt;
    this.jumpBuf -= dt;
    this.regenT -= dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    if (this.regenT < 0 && this.hp < this.maxHp && !this.out) this.hp = Math.min(this.maxHp, this.hp + dt * 9);
    if (on) this.command(want);
    if (this.state === 'attack') this.duringAttack(dt, want);
    else if (this.state === 'fury') this.duringFury(dt, wx, wz);
    else if (this.state === 'dodge') {
      const v = 6.6 * (1 - Math.pow(this.ch.actionTime, 3));
      this.vel.x = Math.sin(this.yaw) * v;
      this.vel.z = Math.cos(this.yaw) * v;
    } else if (this.state === 'slide') this.duringSlide(dt);
    else if (this.state === 'aim') this.capturedRifle.duringAim(dt, wx, wz);
    else if (this.state === 'block') this.duringBlock(dt, on);
    else if (this.state === 'stun') {
      if ((this.stunT -= dt) <= 0) {
        this.free();
        this.ch.release(0.2);
      }
    } else if (this.state === 'free') this.locomotion(dt, mv, want, on);
    if (!this.onGround) this.fall(dt);
    this.integrate(dt, g.npcColliders);
    this.ch.update(dt);
    this.capturedRifle?.update(dt);
    this.tail?.update(dt);
    this.trail.update(dt, this.weapon);
    this.carry(dt, !['free', 'dodge'].includes(this.state) || g.inFight || this.ch.current === this.ch.actions.swordIdle);
  }
  command(want) {
    const I = this.game.input,
      g = this.game;
    if (this.capturedRifle?.command(I)) return;
    if (I.hit('jump')) this.jumpBuf = 0.14;
    if (I.hit('crouch') && this.onGround && this.state === 'free' && this.speed > 4.9 && this.armed) {
      this.slide();
      g.unlocked('slide');
      return;
    }
    if (I.hit('crouch') && this.onGround && this.state === 'free') {
      this.crouch = !this.crouch;
      g.unlocked('crouch');
    }
    if (this.state === 'attack' || this.state === 'dodge' || this.state === 'slide') {
      if (I.hit('attack')) this.buffer = 'attack';
      if (I.hit('heavy')) this.buffer = 'heavy';
      if (I.hit('kick') && this.state === 'attack' && this.move.name !== 'throw' && this.move.name !== 'slam') this.buffer = 'kick';
      if (this.state === 'slide') return;
      if (I.hit('dodge') && this.state === 'attack' && (this.move.phase === 'rec' || this.ch.actionTime > this.move.hit[1]))
        return this.dodge(want);
      if (I.is('block') && this.move?.phase === 'rec') return this.block();
      return;
    }
    if (this.state !== 'free' && this.state !== 'block') return;
    if (I.hit('dodge') && this.onGround) return this.dodge(want);
    if (!this.armed) return;
    if (I.hit('fury') && this.courage >= 100 && this.onGround) return this.fury();
    if (I.hit('kick') && this.onGround) return this.doKick(want);
    if (I.hit('throw') && this.onGround && this.maxSpears) return this.throwSpear(want);
    if ((I.hit('attack') || I.hit('heavy')) && this.onGround && this.tryCounter()) return;
    if (I.hit('attack') || I.hit('heavy')) {
      const kind = I.hit('heavy') ? 'heavy' : 'slash1';
      if (!this.onGround) return this.slam();
      this.aim(want);
      this.crouch = false;
      g.unlocked('attack');
      this.strike(kind === 'heavy' ? 'heavy' : this.speed > 4.9 ? 'dash' : 'slash1');
      return;
    }
    if (I.is('block') && this.onGround && this.state === 'free') this.block();
  }
  aim(want) {
    const f = (this.focusFoe = this.pick(3.6, want));
    if (f) this.face(f.pos);
    else if (want !== null) this.yaw = want;
  }
  duringAttack(dt, want) {
    const m = this.move;
    if (m.name === 'slam' || m.name === 'throw') return;
    if (m.spin) {
      this.focusFoe = null;
      if (this.ch.actionTime > m.hit[0] - 0.04 && this.ch.actionTime < m.hit[1]) {
        this.yaw += (dt * 5.9 * m.speed * (this.tempo || 1)) / ((m.hit[1] - m.hit[0]) * this.ch.clips[m.clip].duration);
        this.trail.on = 0.2;
      }
    }
    if (this.focusFoe && !this.focusFoe.out && this.ch.actionTime < m.hit[0]) this.face(this.focusFoe.pos, dt * 12);
    this.updateStrike(dt, this.game.targetsAround(this.pos));
    if (m.phase === 'rec' || (!m.rec && this.ch.actionTime > m.hit[1] + 0.12)) {
      if (this.buffer === 'attack') {
        this.aim(want);
        this.strike(m.phase === 'rec' ? m.next || 'slash1' : 'slash1');
      } else if (this.buffer === 'heavy') this.chainHeavy(want);
      else if (this.buffer === 'kick') this.doKick(want);
      else if (want !== null && m.phase === 'rec' && this.ch.actionTime > 0.12) {
        this.free();
        this.ch.release(0.18);
      }
    } else if (this.buffer === 'heavy' && this.ch.actionTime > m.hit[1]) this.chainHeavy(want);
    else if (this.buffer === 'kick' && this.ch.actionTime > m.hit[1]) this.doKick(want);
  }
  chainHeavy(want) {
    const k = heavyAfter(this.move);
    this.aim(want);
    this.game.unlocked(k);
    return this.strike(k);
  }
  dodge(want) {
    if (want !== null) this.yaw = want;
    else if (this.target) this.yaw += Math.PI;
    this.state = 'dodge';
    this.crouch = false;
    this.invuln = 0.42;
    this.buffer = null;
    this.game.audio.whoosh(0.7);
    this.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, 5, 0.7);
    this.game.unlocked('dodge');
    const danger = this.game.threats.some((f) => f.state === 'attack' && f.move?.phase === 'swing' && this.distTo(f) < 2.6);
    if (danger) {
      this.game.slowmo(0.35, 0.5);
      this.gain(12);
      this.game.unlocked('perfectDodge');
      this.openCounter(this.game.threats.find((f) => f.state === 'attack' && this.distTo(f) < 2.6));
      this.game.ui.flash('PERFECT DODGE');
    }
    this.ch.once('roll', {
      speed: 1.75,
      fade: 0.06,
      start: 0.05,
      end: 0.72,
      out: 0.2,
      done: () => {
        if (this.state !== 'dodge') return;
        this.free();
        if (this.buffer) {
          const b = this.buffer;
          this.aim(null);
          this.strike(b === 'heavy' ? 'heavy' : 'dash');
        }
      },
    });
  }
  block() {
    this.state = 'block';
    this.blockT = 0;
    this.move = null;
    this.crouch = false;
    this.game.unlocked('block');
    this.ch.once('block', { speed: 2.4, fade: 0.06, end: 0.32, hold: true });
  }
  duringBlock(dt, on) {
    this.blockT += dt;
    if (this.ch.oneShot?.name === 'block' && this.ch.actionTime > 0.32) this.ch.oneShot.a.timeScale = 0;
    const k = Math.exp(-dt * 10);
    this.vel.x *= k;
    this.vel.z *= k;
    const f = this.target;
    if (f) this.face(f.pos, dt * 12);
    if ((!on || !this.game.input.is('block')) && this.blockT > 0.16) {
      this.free();
      this.ch.release(0.18);
    }
  }
  slam() {
    this.state = 'attack';
    this.move = { ...MOVES.heavy, name: 'slam', phase: 'swing', dmg: 26 };
    this.struck.clear();
    this.vel.y = -9;
    this.ch.once('heavy', { speed: 1.5, start: 0.14, end: 0.29, fade: 0.06, hold: true });
    this.game.audio.whoosh(1.3);
    this.trail.on = 0.4;
  }
  slamLand() {
    const g = this.game;
    g.audio.slam();
    g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 26, 1.8);
    g.rig.shake(1);
    for (const f of g.targetsAround(this.pos))
      if (!f.out && this.distTo(f) < 2.7) g.resolveHit(this, f, { ...MOVES.heavy, dmg: 24, name: 'slam' });
    g.unlocked('slam');
    this.state = 'stun';
    this.stunT = 0.32;
    this.ch.once('heavy', { speed: 1.2, start: 0.29, end: 0.6, fade: 0.03, out: 0.2 });
  }
  fury() {
    this.courage = 0;
    this.state = 'fury';
    this.furyT = 2.1;
    this.tick = 0;
    this.invuln = 2.4;
    this.crouch = false;
    const g = this.game;
    g.audio.fury();
    g.fightSounds.warCry(this);
    g.slowmo(0.45, 0.35);
    g.rig.shake(0.8);
    g.fx.dust(this.pos.x, this.pos.y, this.pos.z, 22, 1.5);
    g.ui.flash("LION'S FURY", 'የአንበሳ ቁጣ');
    this.trail.mat.uniforms.c.value.set(2.4, 1.3, 0.35);
    this.ch.setMood({ browDown: 1, mouthOpen: 0.6 });
    this.ch.once('atkB', { speed: 0.9, start: 0.3, end: 0.62, hold: true, fade: 0.1 });
    g.unlocked('fury');
  }
  duringFury(dt, wx, wz) {
    this.furyT -= dt;
    this.tick -= dt;
    this.yaw += dt * 15;
    this.trail.on = 0.2;
    if (this.ch.actionTime > 0.55 && this.ch.oneShot) this.ch.oneShot.a.timeScale = 0;
    const f = this.pick(7),
      dx = wx || (f ? (f.pos.x - this.pos.x) / 4 : 0),
      dz = wz || (f ? (f.pos.z - this.pos.z) / 4 : 0);
    this.vel.x += (dx * 3.8 - this.vel.x) * Math.min(1, dt * 6);
    this.vel.z += (dz * 3.8 - this.vel.z) * Math.min(1, dt * 6);
    if (this.tick <= 0) {
      this.tick = 0.28;
      this.game.audio.whoosh(1.2);
      this.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, 4, 1);
      for (const e of this.game.targetsAround(this.pos))
        if (!e.out && this.distTo(e) < 2.35)
          this.game.resolveHit(this, e, {
            ...MOVES.slash1,
            dmg: 9,
            name: 'fury',
            breaks: 1,
            big: this.furyT < 0.35,
            knock: this.furyT < 0.35,
          });
    }
    if (this.furyT <= 0) {
      this.free();
      this.ch.release(0.3);
      this.ch.setMood(this.baseMood || {});
      this.trail.mat.uniforms.c.value.set(...(this.rage ? [2.0, 0.42, 0.22] : [1, 0.9, 0.7]));
    }
  }
  gain(n) {
    const was = this.courage;
    this.courage = Math.min(100, this.courage + n);
    if (was < 100 && this.courage >= 100) {
      this.game.audio.objective();
      this.game.hintOnce('fury');
    }
  }
  locomotion(dt, mv, want, on) {
    if (!on && this.posture) {
      this.vel.set(0, 0, 0);
      this.ch.play(this.posture, 0.35);
      return;
    }
    const run = on && this.game.input.running && !this.crouch,
      fight = !!this.target && this.game.inFight,
      top = this.crouch ? 1.35 : run ? 6.35 : this.game.input.is('walk') ? 1.4 : 3.75,
      v = mv.l < 0.55 && !run && !this.crouch ? 1.4 : top,
      tx = want === null ? 0 : Math.sin(want) * v,
      tz = want === null ? 0 : Math.cos(want) * v,
      k = Math.min(1, dt * (this.onGround ? (want === null ? 11 : 8) : 1.8));
    this.vel.x += (tx - this.vel.x) * k;
    this.vel.z += (tz - this.vel.z) * k;
    if (want !== null) this.turnTo(want, dt * (this.onGround ? 11 : 3));
    else if (fight) this.face(this.target.pos, dt * 7);
    if (this.jumpBuf > 0 && (this.onGround || this.coyote > 0)) {
      this.jumpBuf = 0;
      this.coyote = 0;
      this.crouch = false;
      this.onGround = false;
      this.vel.y = JUMP;
      this.game.audio.step(true);
      this.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, 4, 0.6);
      this.ch.play('jumpLoop', 0.12);
      this.ch.once('jumpStart', { speed: 2.1, start: 0.18, fade: 0.05, out: 0.15 });
      this.game.unlocked('jump');
      return;
    }
    if (!this.onGround) return;
    const s = this.speed;
    if (this.crouch) this.ch.play(s > 0.25 ? 'crouchWalk' : 'crouchIdle', 0.22, s > 0.25 ? 1.35 : 1);
    else if (s < 0.25) this.ch.play(fight ? 'swordIdle' : 'idle', 0.25);
    else if (s < 2.1) this.ch.play('walk', 0.2, Math.max(0.8, s / 0.98));
    else if (s < 5) this.ch.play('jog', 0.2, s / 4.5);
    else this.ch.play('sprint', 0.2, s / 7.0);
  }
  fall(dt) {
    this.vel.y -= G * dt * (this.vel.y < 0 ? 1.15 : 1);
    this.pos.y += this.vel.y * dt;
    const h = this.game.terrain.height(this.pos.x, this.pos.z);
    if (this.pos.y <= h && this.vel.y < 0) {
      this.pos.y = h;
      const hard = this.vel.y < -7;
      this.vel.y = 0;
      this.onGround = true;
      if (this.move?.name === 'slam') return this.slamLand();
      this.game.audio.land(hard ? 1 : 0.6);
      this.game.fx.dust(this.pos.x, this.pos.y, this.pos.z, hard ? 10 : 5, 0.8);
      if (this.state === 'free') this.ch.once('jumpLand', { speed: 2.2, end: this.speed > 1.5 ? 0.16 : 0.5, fade: 0.06, out: 0.18 });
    }
  }
  hurt(from, m) {
    if (this.invuln > 0 || this.out) return false;
    this.hp -= m.dmg;
    if (this.riding) {
      this.invuln = 0.5;
      this.combo = 0;
      this.game.ui.hurt();
      if (this.hp > 0) return true;
      this.riding.dismount(true);
      if (this.riding) {
        this.hp = 1;
        return true;
      }
    }
    this.regenT = 4;
    this.combo = 0;
    this.invuln = 0.55;
    this.crouch = false;
    this.state = 'stun';
    this.stunT = m.big ? 0.75 : 0.42;
    this.move = null;
    this.buffer = null;
    this.knock(from, m.knock ? 6 : 3);
    this.ch.once(m.big ? 'hitHead' : 'hitChest', { speed: 1.2, fade: 0.05, end: 0.8 });
    this.game.ui.hurt();
    if (this.hp <= 0) {
      this.hp = 0;
      this.out = true;
      this.state = 'down';
      this.ch.once('fall', { hold: true, speed: 1.1 });
      (this.game.onPlayerDown || this.game.standUp).call(this.game);
    }
    return true;
  }
  revive() {
    this.hp = this.maxHp;
    this.out = false;
    this.invuln = 1.5;
    this.state = 'stun';
    this.stunT = 1.35;
    this.ch.once('getUp', { speed: 1.15, fade: 0.25, out: 0.25 });
  }
}
Object.assign(Player.prototype, Techniques);
