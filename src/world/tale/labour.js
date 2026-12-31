import * as THREE from 'three';
import { Assets } from '../../core/Assets.js';
import { Character } from '../../characters/Character.js';
import { ANKLE, UP, bendBack, laidOver, turnBone, viewOf } from '../../characters/posing.js';
import { aimBone, reach, stepTo } from '../../characters/RifleHold.js';
import { CrowdMesh, FRAMES, addPerson, createCrowd, setStride } from '../crowdMesh.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
/** Holds a tool between two points: its head at `head`, its handle toward `grip`. */
function holdTool(tool, grip, head, facing) {
  const y = head.clone().sub(grip).normalize();
  const x = y.clone().cross(facing).normalize();
  tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  tool.position.copy(grip);
}

/* ------------------------------------------------------------ pulling */

/** One heave: the gang leans back and the rope comes, then the feet follow and the hands rest. */
const HEAVE = { pullFrom: 0.06, pullTo: 0.6 };
export const ROPE_HEIGHT = 1.02;
export const ROPE_SIDE = 0.2;
const NOMINAL_STEP = 0.5;

/** How hard the gang pulls at each moment of a heave, from 0 to 1. */
export const effort = (phase) => smoothstep(phase, 0, 0.16) * (1 - smoothstep(phase, 0.5, 0.68));

/**
 * A person who faces the stone and leans back against its weight.
 * `side` is 1 when the rope runs on the left of the body, -1 on the right.
 */
export const pullRope = laidOver((person, phase, side, pulling = 1) => {
  const pull = effort(phase) * pulling;
  const travelled = NOMINAL_STEP * smoothstep(phase, HEAVE.pullFrom, HEAVE.pullTo);
  const foot = (rest, lifts, lands) => {
    const moved = smoothstep(phase, lifts, lands);
    return { ahead: rest + travelled - NOMINAL_STEP * moved, up: Math.sin(moved * Math.PI) * 0.09 };
  };
  const front = foot(0.26, 0.2, 0.4);
  const rear = foot(-0.24, 0.62, 0.88);

  person.model.position.set(0, -0.17 - 0.16 * pull, -0.06 - 0.16 * pull);
  const view = viewOf(person);
  turnBone(person, 'pelvis', view.along(1, 0, 0), -0.1 - 0.24 * pull);
  bendBack(person, view, 0.1 - 0.12 * pull);
  const knee = view.along(0, 0.25, 1);
  stepTo(person, side > 0 ? 'l' : 'r', view.at(side * 0.13, ANKLE + front.up, front.ahead), knee);
  stepTo(person, side > 0 ? 'r' : 'l', view.at(-side * 0.13, ANKLE + rear.up, rear.ahead), knee);

  for (const foot of ['l', 'r']) aimBone(person, `foot_${foot}`, `ball_${foot}`, view.along(0, -0.42, 1));

  const give = 0.1 * (1 - pull);
  const grip = (hand, ahead) => {
    reach(person, hand, view.at(side * ROPE_SIDE, ROPE_HEIGHT, ahead + give), view.along(hand === 'l' ? 0.7 : -0.7, -1, -0.2));
    aimBone(person, `hand_${hand}`, `middle_01_${hand}`, view.along(hand === 'l' ? -0.55 : 0.55, 0.1, 0.6));
  };
  grip(side > 0 ? 'l' : 'r', 0.36);
  grip(side > 0 ? 'r' : 'l', 0.12);
  aimBone(person, 'neck_01', 'Head', view.along(0, 1, 0.22), 0.6);
});

/** Both arms thrown up, again and again, with a spring in the knees. */
export const rejoice = laidOver((person, phase) => {
  const beat = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  person.model.position.set(0, -0.09 * (1 - beat), 0);
  const view = viewOf(person);
  bendBack(person, view, 0.08 - 0.2 * beat);
  for (const [s, left] of [
    ['l', 1],
    ['r', -1],
  ]) {
    stepTo(person, s, view.at(left * 0.13, ANKLE, 0.02), view.along(left * 0.2, 0, 1));
    const fist = view.at(left * (0.34 - 0.06 * beat), person.height * lerp(0.98, 1.2, beat), 0.16);
    reach(person, s, fist, view.along(left, -0.4, 0.1));
  }
  aimBone(person, 'neck_01', 'Head', view.along(0, 1, -0.12), 0.7);
});

/* ------------------------------------------------------------ carving */

const CHISEL = 0.24;
const HAMMER = 0.3;
const RAISING = 0.7; // share of the time in which the hammer goes up

/** Height of the hammer over a blow, from 0 (it strikes) to 1. */
const swing = (phase) => (phase < RAISING ? smoothstep(phase, 0, RAISING) : 1 - ((phase - RAISING) / (1 - RAISING)) ** 2.4);

/** A mason at the wall. `point` (in the world) is where the chisel bites, `out` points out of the stone. */
export const carve = laidOver((person, tools, point, out, phase) => {
  const raised = swing(phase);
  const view = viewOf(person);
  const low = clamp((person.height * 0.72 - (point.y - view.at(0, 0, 0).y)) / 0.8, 0, 1);
  if (low > 0) {
    person.model.position.y = -0.3 * low;
    person.root.updateMatrixWorld(true);
    bendBack(person, view, 0.75 * low);
    for (const [s, left] of [
      ['l', 0.17],
      ['r', -0.17],
    ])
      stepTo(person, s, view.at(left, ANKLE, left * 0.9), view.along(left, 0.2, 1));
  }
  turnBone(person, 'spine_03', UP, 0.12 - 0.3 * raised);

  const { hammerGrip, hammerHead } = placeTools(tools, point, out, view.along(-1, 0, 0), raised);
  reach(person, 'l', point.clone().addScaledVector(out, CHISEL * 0.55), view.along(0.8, -1, -0.2));
  reach(person, 'r', hammerGrip, view.along(-1, -0.7, -0.3));
  aimBone(person, 'hand_l', 'middle_01_l', view.along(-0.7, 0.2, 0.5));
  aimBone(
    person,
    'hand_r',
    'middle_01_r',
    hammerHead
      .sub(hammerGrip)
      .normalize()
      .add(view.along(0.5, 0, 0.6)),
  );
  person.look = point;
});

/** Puts hammer and chisel to the stone; nobody needs to hold them. */
export function placeTools({ hammer, chisel }, point, out, aside, raised) {
  const end = point.clone().addScaledVector(out, CHISEL);
  const handle = aside.clone().multiplyScalar(0.55).addScaledVector(UP, -0.75).addScaledVector(out, 0.35).normalize();
  const hinge = out.clone().cross(UP).normalize();
  const away = handle.clone().applyAxisAngle(hinge, 1.1 * raised);
  const hammerGrip = end
    .clone()
    .addScaledVector(handle, HAMMER)
    .addScaledVector(UP, 0.22 * raised)
    .addScaledVector(out, 0.12 * raised);
  const hammerHead = hammerGrip.clone().addScaledVector(away, -HAMMER);
  setInWorld(chisel, end, point, UP);
  setInWorld(hammer, hammerGrip, hammerHead, out);
  return { hammerGrip, hammerHead };
}

/** Tools live in the picture's own group, which stands somewhere above the hills. */
function setInWorld(tool, grip, head, facing) {
  const local = (point) => tool.parent.worldToLocal(point.clone());
  holdTool(tool, local(grip), local(head), facing);
}

/* ------------------------------------------------------------- digging */

const PICK = 0.92;

/** Moves the pick of a digger who stands at `root`. Returns the points for the hands. */
export function swingPick(pick, root, phase, view = viewOf({ root })) {
  const raised = swing(phase);
  const angle = lerp(-0.42, 2.25, raised); // 0 is level with the ground, pointing ahead
  const grip = view.at(0, lerp(0.62, 1.42, raised), lerp(0.42, 0.24, raised));
  const reachOut = view.along(0, Math.sin(angle), Math.cos(angle));
  setInWorld(pick, grip, grip.clone().addScaledVector(reachOut, PICK), view.along(0, Math.cos(angle), -Math.sin(angle)));
  return { left: grip, right: grip.clone().addScaledVector(reachOut, lerp(0.22, 0.42, raised)) };
}

/** A digger: the pick goes up over the shoulder, then down into the rock before the feet. */
export const dig = laidOver((person, pick, phase) => {
  const raised = swing(phase);
  person.model.position.set(0, lerp(-0.2, -0.03, raised), 0);
  const view = viewOf(person);
  bendBack(person, view, lerp(0.95, -0.12, raised));
  stepTo(person, 'l', view.at(0.17, ANKLE, 0.26), view.along(0.2, 0.2, 1));
  stepTo(person, 'r', view.at(-0.17, ANKLE, -0.2), view.along(-0.2, 0.2, 1));
  const { left, right } = swingPick(pick, person.root, phase, view);
  reach(person, 'l', left, view.along(0.8, -0.6, -0.3));
  reach(person, 'r', right, view.along(-0.8, -0.6, -0.3));
});

/** How far before the feet the point of the pick meets the ground, for the dust. */
export const DIG_REACH = 1.2;

/* ------------------------------------------------------------ carrying */

/** Keeps the head level under a load, with one hand raised to steady it. */
export const steadyLoad = laidOver((person) => {
  const view = viewOf(person);
  aimBone(person, 'neck_01', 'Head', UP);
  const crown = person.bones.Head.getWorldPosition(new THREE.Vector3());
  reach(person, 'r', crown.add(view.along(-0.23, 0.27, 0.04)), view.along(-1, -0.2, 0.2));
});

/** A shallow basket of broken stone on the head, for the people of a Gang. */
export function basketOfStone(crowd, { head }, height) {
  const outline = [
    [0.001, 0.01],
    [0.13, 0.02],
    [0.23, 0.11],
    [0.26, 0.18],
    [0.235, 0.17],
    [0.001, 0.13],
  ].map(([radius, y]) => new THREE.Vector2(radius, y));
  const onHead = { x: 0, y: height + 0.01, z: 0.01 };
  crowd.addLoad(new THREE.TorusGeometry(0.075, 0.025, 6, 14), 0xe6d8b8, head, { ...onHead, tiltX: Math.PI / 2 });
  crowd.addLoad(new THREE.LatheGeometry(outline, 14), 0xa8783c, head, onHead);
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const block = new THREE.BoxGeometry(0.11, 0.09, 0.13).rotateY(angle).rotateX(i);
    crowd.addLoad(block, 0xa8604e, head, {
      x: Math.sin(angle) * 0.02 * i,
      y: height + 0.2 + (i % 2) * 0.04,
      z: Math.cos(angle) * 0.02 * i,
    });
  }
}

/* --------------------------------------------------------------- tools */

const wood = () => new THREE.MeshStandardMaterial({ ...Assets.pair('planks', 1, 2), color: 0xa87c50, roughness: 0.8 });
const iron = new THREE.MeshStandardMaterial({ color: 0x4a4744, metalness: 0.75, roughness: 0.5 });

function tool(...parts) {
  const group = new THREE.Group();
  for (const [geometry, material] of parts) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Every tool is made along +Y, with the hand at the origin and the head at the far end. */
export const createChisel = () => tool([new THREE.CylinderGeometry(0.004, 0.012, CHISEL, 6).translate(0, CHISEL / 2, 0), iron]);

export const createHammer = () =>
  tool(
    [new THREE.CylinderGeometry(0.013, 0.015, HAMMER + 0.1, 7).translate(0, HAMMER / 2 - 0.03, 0), wood()],
    [new THREE.BoxGeometry(0.055, 0.055, 0.13).translate(0, HAMMER, 0), iron],
  );

export function createPick() {
  const head = new THREE.CylinderGeometry(0.004, 0.026, 0.3, 6).rotateX(-Math.PI / 2).translate(0, PICK, -0.13);
  const heel = new THREE.BoxGeometry(0.06, 0.05, 0.16).translate(0, PICK, 0.06);
  return tool(
    [new THREE.CylinderGeometry(0.016, 0.019, PICK + 0.12, 7).translate(0, PICK / 2 - 0.03, 0), wood()],
    [head, iron],
    [heel, iron],
  );
}

/** Tools that nobody holds shine with their own light. */
export function enchant(...tools) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9a30, emissiveIntensity: 1.4, roughness: 0.5 });
  for (const enchanted of tools)
    enchanted.traverse((node) => {
      if (node.isMesh) node.material = gold;
    });
}

/* --------------------------------------------------------------- gangs */

const COTTON = [0xffffff, 0xf2e2c2, 0xe0c9a0, 0xcbb188, 0xd8d2c4];

/** The small mesh of a gang takes its colours from the painted skin, which may still be on its way. */
async function skinLoaded(person) {
  const { map } = person.model.getObjectByName('skin').material;
  while (!map.image) await new Promise((resolve) => setTimeout(resolve, 30));
}

/**
 * Many people who do the same work, drawn by the graphics card at the price of a few.
 * `movements` names what they can do: each is a function (person, phase) that poses the body for one moment of the cycle.
 */
export class Gang {
  static async create(parent, kind, people, movements, load, isFar) {
    const person = await Character.create(kind);
    await skinLoaded(person);
    return new Gang(parent, person, people, movements, load, isFar);
  }

  /** `load(crowd, bones, height)` may give everyone something to carry. `isFar` draws simpler bodies. */
  constructor(parent, person, people, movements, load, isFar = false) {
    this.people = people.map((details, i) => ({
      phase: (i * 0.37) % 1,
      skin: 0.8 + ((i * 0.61) % 1) * 0.45,
      tone: new THREE.Color(COTTON[i % COTTON.length]).multiplyScalar(0.82 + ((i * 0.43) % 1) * 0.25).toArray(),
      scale: 0.95 + ((i * 0.29) % 1) * 0.09,
      ...details,
    }));
    const body = new CrowdMesh();
    const bones = addPerson(body, person, isFar);
    load?.(body, bones, person.height);
    const still = new THREE.Vector3();
    this.movements = {};
    for (const [name, pose] of Object.entries(movements)) {
      const atFrame = (frame) => {
        person.model.position.set(0, 0, 0);
        pose(person, frame / FRAMES);
        person.root.updateMatrixWorld(true);
        return still;
      };
      this.movements[name] = createCrowd(parent, body, atFrame, people.length);
    }
    this.show(null);
  }

  /** Everyone changes to another movement, or leaves the picture (`null`). */
  show(name) {
    this.current = this.movements[name];
    for (const movement of Object.values(this.movements)) movement.mesh.visible = movement === this.current;
  }

  /** `placeOf(person, i)` returns { x, y, z, yaw, phase }. */
  update(placeOf) {
    if (!this.current) return;
    const { mesh, moment, tone, coat } = this.current;
    const [position, rotation, size, matrix] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4()];
    this.people.forEach((person, i) => {
      const { x, y, z, yaw, phase } = placeOf(person, i);
      rotation.setFromAxisAngle(UP, yaw);
      mesh.setMatrixAt(i, matrix.compose(position.set(x, y, z), rotation, size.setScalar(person.scale)));
      setStride(moment, i, phase, person.skin);
      tone.setXYZ(i, ...person.tone);
      coat.setXYZ(i, 1, 1, 1);
    });
    mesh.count = this.people.length;
    mesh.instanceMatrix.needsUpdate = moment.needsUpdate = tone.needsUpdate = coat.needsUpdate = true;
  }

  dispose() {
    for (const { baked } of Object.values(this.movements)) for (const texture of Object.values(baked)) texture.dispose();
  }
}

/** Poses a person by one of the recorded animations, for a Gang. */
export const recorded = (clip) => (person, phase) => {
  if (person.current?.getClip().name !== clip) {
    person.mixer.stopAllAction();
    person.current = null;
    person.play(clip, 0);
  }
  person.mixer.setTime(person.current.getClip().duration * phase);
};

/** The same, with work laid over the first moment of a recorded animation. */
export const working = (clip, work) => (person, phase) => {
  recorded(clip)(person, 0);
  work(person, phase);
};
