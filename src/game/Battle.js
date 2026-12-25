import * as THREE from 'three';
import { LevelTwo } from './LevelTwo.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const TIP_SECONDS = 13;

/** Shared tools for a level that is a battle: phases of fighting, friends, and short cutscenes. */
export class Battle extends LevelTwo {
  /**
   * One phase of a battle: friends on one side, `foes` on the other, until all of them are down.
   * `tips` are [hint, isLearned, maxSeconds], shown one after another.
   */
  async fightOn(foes, title, description, { tips = [] } = {}) {
    const g = this.g;
    this.setObjective([title, description]);
    g.audio.mode = 'fight';
    this.startFight(foes);
    g.onPlayerDown = () => this.recover(foes);

    const phase = { over: false };
    this.showTips(tips, phase);
    await g.until(() => foes.every((foe) => foe.out));
    phase.over = true;
    await this.endFight();
  }

  startFight(foes) {
    const g = this.g;
    g.player.focusFoe = null;
    g.attackToken = g.shotToken = null;
    g.foes = foes;
    foes.forEach((foe, i) => {
      foe.hidden = false;
      foe.dest = null;
      foe.walking = false;
      if (foe.out) return;
      const health = foe.wounded ? Math.max(20, foe.hp) : foe.maxHp; // wounds stay when the player gets up again
      foe.spar(g.player);
      foe.hp = health;
      foe.wounded = true;
      foe.ai.t = 0.6 + i * 0.5;
    });
    g.combat = true;
    for (const friend of g.allies) {
      friend.ally = true;
      friend.dest = null;
      friend.walking = false;
      if (friend.weapon) friend.weapon.visible = true;
    }
  }

  /** Belay is down: the fight pauses, and goes on once Belay stands. */
  async recover(foes) {
    const { g } = this;
    const { player } = g;
    for (const foe of foes) {
      if (foe.out) continue;
      const health = foe.hp;
      foe.spar(player, false);
      foe.hp = health;
    }
    g.ui.hint('Down, but not beaten. Get up, Belay.', 3);
    await g.wait(2.6);
    player.revive();
    player.invuln = 2.4;
    await g.wait(1.3);
    this.startFight(foes);
  }

  async showTips(tips, phase) {
    const { g } = this;
    for (const [hint, isLearned, seconds = TIP_SECONDS] of tips) {
      if (phase.over) return;
      g.ui.hint(hint);
      const shownAt = g.time;
      await g.until(() => isLearned() || phase.over || g.time - shownAt > seconds);
    }
    if (!phase.over) g.ui.hint('');
  }

  async endFight() {
    const { g } = this;
    g.ui.hint('');
    g.combat = false;
    g.attackToken = g.shotToken = null;
    g.onPlayerDown = null;
    g.foes = [];
    for (const friend of g.allies) {
      friend.ally = false;
      friend.foe = null;
      friend.hush?.();
      if (friend.out) continue;
      friend.free();
      friend.ch.release(0.3);
    }
    if (g.player.out) g.player.revive();
    await g.wait(1.2);
    for (const friend of g.allies) {
      if (!friend.out || friend.fallen) continue;
      friend.out = false;
      friend.hp = friend.maxHp;
      friend.free();
      friend.ch.once('getUp', { speed: 1.2, fade: 0.25, out: 0.25 });
    }
    g.audio.mode = 'war';
  }

  setObjective([title, description]) {
    this.g.ui.objective(title, description);
    this.g.audio.objective();
  }

  /** Friends advance to a line of places: [friend, x, z]. */
  advance(places, run = true) {
    for (const [friend, x, z] of places) {
      if (friend.fallen) continue;
      friend.out = false;
      friend.walkTo(x, z, { run });
    }
  }

  /** One spoken line. `action` names what the player does by continuing. */
  async say(speaker, line, { mood = {}, action } = {}) {
    const { player, ui } = this.g;
    const [name, title] = speaker === player ? ['Belay', 'በላይ'] : [speaker.name, speaker.title];
    speaker.ch.setMood(mood);
    speaker.ch.talking = true;
    await ui.say(name, title, line, { action });
    speaker.ch.talking = false;
  }

  /** Cutscene on or off: hides the HUD and takes the controls. */
  cine(on = true) {
    const { player, ui, input, rig } = this.g;
    this.g.talking = on;
    player.control = !on;
    player.posture = null;
    ui.cine(on);
    if (!on) {
      ui.endSay();
      rig.end(0.8);
      input.capture();
      return;
    }
    input.release();
    ui.hint('');
    ui.prompt('');
    player.vel.set(0, 0, 0);
    player.crouch = false;
    if (player.riding) return;
    player.free();
    player.ch.release(0.15);
    player.ch.play('idle');
  }

  /** Lens on a face: distance, angle round the head, height, seconds, and how far the camera moves in. */
  face(person, distance = 0.85, angle = 0.4, height = 0.02, time = 6, push = 0.12) {
    person.ch.root.updateMatrixWorld(true);
    const head = person.ch.bones.Head.getWorldPosition(vec());
    const direction = person.yaw + angle;
    const lensAt = (d) => vec(head.x + Math.sin(direction) * d, head.y + 0.06 + height, head.z + Math.cos(direction) * d);
    this.g.rig.play({
      from: lensAt(distance + push),
      to: lensAt(distance),
      lookFrom: vec(head.x, head.y + 0.055 - 0.155 * distance, head.z),
      time,
      fov: 33,
    });
  }

  /** A camera move between two places, looking at a third. Each is [x, z, height above the ground]. */
  shot(from, to, look, { lookTo = look, time = 6, fov = 42 } = {}) {
    return this.g.rig.play({ from: this.y(...from), to: this.y(...to), lookFrom: this.y(...look), lookTo: this.y(...lookTo), time, fov });
  }

  /** The closing card. `next` is [label, action], followed by exploring or the title screen. */
  endCard({ native, title, body, explore, toTitle, freeRoam }, next) {
    const { g } = this;
    const { ui, input, rig, player, horses } = g;
    const keepExploring = () => {
      g.finished = false;
      g.talking = false;
      ui.hideCard();
      ui.cine(false);
      rig.end(1.5);
      player.control = true;
      input.capture();
      for (const horse of horses) {
        horse.hold = false;
        horse.follow = true;
      }
      this.setObjective(freeRoam);
    };
    ui.card(native, title, body, [next, [explore, keepExploring], [toTitle, () => location.reload()]]);
    input.release();
    g.finished = true;
  }
}
