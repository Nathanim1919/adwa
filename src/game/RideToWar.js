import * as THREE from 'three';
import { PLACES } from '../world/layout.js';
import { text } from '../text/index.js';
import { PACE } from './Horse.js';

const EAST = Math.PI / 2;
const NORTH = Math.PI;
/** Where the horses wait in the training yard, measured from its middle. */
const KOSTER_WAITS = { x: -4.6, z: 1.6 };
const DAMA_WAITS = { x: -4.6, z: -3.2 };
/** Through the village and up to the ridge. */
const ROAD = [
  [-26, 14],
  [-14, 5],
  [-5, -5],
  [6, -18],
  [13, -34],
  [16, -54],
  [12, -78],
  [22, -98],
];
const OUTSIDE_THE_VILLAGE = 6; // the first point of ROAD beyond the last house
const AT_THE_RIDGE = 5; // metres

/** Gebre gives Belay a horse, and the two gallop out of the village to join the army. */
export class RideToWar {
  constructor(game, mission) {
    this.g = game;
    this.m = mission;
  }

  /** Gebre has just given the sword; the horses stand ready behind Belay. */
  async giveKoster() {
    const { g, m } = this;
    const { gebre, alemu, tariku } = g.cast;
    const lines = text.rideToWar;
    const yard = PLACES.training;
    const [koster, dama] = await g.stable();

    koster.place(yard.x + KOSTER_WAITS.x, yard.z + KOSTER_WAITS.z, EAST);
    dama.place(yard.x + DAMA_WAITS.x, yard.z + DAMA_WAITS.z, EAST);
    koster.hold = dama.hold = true;
    this.stand(alemu, yard.x + 1, yard.z - 6.5);
    this.stand(tariku, yard.x + 3, yard.z - 6.5);

    await m.talk(gebre, [[gebre, lines.lookBehind, { mood: { smile: 0.6 } }]], { stay: true });
    g.ui.endSay();
    g.player.face(koster.pos);
    g.rig.play({
      from: this.over(koster.pos.x + 3.6, koster.pos.z + 2.4, 1.1),
      to: this.over(koster.pos.x + 2.8, koster.pos.z + 2.6, 1.5),
      lookFrom: this.over(koster.pos.x + 0.3, koster.pos.z, 1.25),
      time: 4,
      fov: 44,
    });
    g.ui.flash(...lines.flash);
    g.audio.drum(0.9, 55);
    await g.wait(2.8);
    await m.talk(gebre, [
      ['me', lines.forMe, { mood: { browUp: 1, smile: 0.9, wide: 0.5 } }],
      [gebre, lines.hisName, { mood: { smile: 0.7 } }],
      ['me', lines.greeting, { mood: { smile: 0.9 } }],
    ]);
  }

  /** Waits until Belay is in the saddle; Gebre mounts with him. */
  async mountUp() {
    const { g } = this;
    const { player, ui } = g;
    const { goals } = text.rideToWar;
    const [koster, dama] = g.horses;

    koster.hold = dama.hold = false;
    koster.follow = false;
    dama.follow = true;
    ui.objective(goals.mount.title, goals.mount.body);
    g.audio.objective();
    g.setMarker(koster);
    ui.hint(goals.mount.hint, 9);
    await g.until(() => koster.rider === player);
    koster.follow = true;
    g.setMarker(null);
    dama.mount(g.cast.gebre);
    await g.until(() => koster.k >= 1 && dama.k >= 1);
  }

  /** For the test shortcut that starts outside the village: both riders are already in the saddle. */
  async startOutside() {
    const { g } = this;
    const [koster, dama] = await g.stable();
    const [x, z] = ROAD[OUTSIDE_THE_VILLAGE];
    koster.place(x + 2, z + 8, NORTH);
    dama.place(x + 1, z + 4, NORTH);
    koster.mount(g.player, true);
    dama.mount(g.cast.gebre, true);
    this.road = ROAD.slice(OUTSIDE_THE_VILLAGE);
  }

  /** Gebre leads at a canter. Belay may race past him, and Gebre slows down when Belay is far behind. */
  async gallop() {
    const { g, m, road = ROAD } = this;
    const { player, ui } = g;
    const { gebre } = g.cast;
    const { ridge } = PLACES;
    const { goals } = text.rideToWar;
    const fromTheRidge = () => Math.hypot(player.pos.x - ridge.x, player.pos.z - ridge.z - 1.5);

    ui.objective(goals.ride.title, goals.ride.body);
    ui.hint(goals.ride.hint, 9);
    g.audio.objective();
    g.setMarker(gebre);
    gebre.leading = true;
    gebre.leadPace = PACE.canter;
    for (const horse of g.horses) horse.eager = true;
    await m.lead(gebre, [...road, [ridge.x - 1.6, ridge.z + 1]], () => fromTheRidge() < AT_THE_RIDGE);
    await g.until(() => !g.talking && fromTheRidge() < AT_THE_RIDGE);
    gebre.leading = false;
    gebre.leadPace = null;
    for (const horse of g.horses) horse.eager = false;
    g.setMarker(null);
  }

  /** Both riders in the saddle at the edge of the ridge, looking down at the army. */
  haltAtTheRidge(z) {
    const { g } = this;
    const { ridge } = PLACES;
    const [koster, dama] = g.horses;
    const riders = [
      [koster, g.player, ridge.x + 0.9],
      [dama, g.cast.gebre, ridge.x - 1.6],
    ];
    for (const [horse, rider, x] of riders) {
      if (horse.rider) horse.k = 1; // a rider who is still climbing on or off sits at once
      horse.place(x, z, NORTH);
      horse.mount(rider, true);
    }
  }

  stand(npc, x, z) {
    npc.dest = null;
    npc.pos.copy(this.over(x, z, 0));
    npc.face(this.g.player.pos);
  }

  /** A point this high over the ground. */
  over(x, z, height) {
    return new THREE.Vector3(x, this.g.terrain.height(x, z) + height, z);
  }
}
