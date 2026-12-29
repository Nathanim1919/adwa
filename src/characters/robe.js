import * as THREE from 'three';

const COLUMNS = 96; // around the body; must divide by four
const ROWS = 36;
const MOMENTS = 4; // times each pose is measured, so the cloth fits the whole movement
const EVERY = 3; // measuring one point in three is exact enough
const ARM = /^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/;
const FOREARM = /^(lowerarm|hand|thumb|index|middle|ring|pinky)/;

/** Which part of the body each kind of cloth has to go around. */
export const COVERS = {
  shoulders: (bone) => !FOREARM.test(bone) && !/^(Head|neck|thigh|calf|foot|ball)/.test(bone), // the forearms stay free
  arms: (bone) => !/^(Head|neck|thigh|calf|foot|ball)/.test(bone), // a long cloak, over the hands as well
  legs: (bone) => !ARM.test(bone),
};

/**
 * Hangs a stiff ceremonial cloth around a person, from `top` down to `bottom` (metres above the ground).
 * It is measured on the given `poses`, so its wearer should keep to them.
 * `paint(width, length, side)` returns the material of the 'front' or the 'back'.
 */
export function wearRobe(ch, { poses, top, bottom, covers, bone, clearance = 0.02, flare = 0.02, paint }) {
  const points = measureBody(ch, { poses, top, bottom, covers });
  const cloth = hangFrom(points, { top, bottom, clearance, flare });
  const halfWidth = Math.max(...cloth.rows.flat().map((point) => Math.abs(point.x))) + 0.001;

  const robe = new THREE.Group();
  for (const side of ['front', 'back']) {
    const panel = new THREE.Mesh(panelGeometry(cloth, side, halfWidth), paint(halfWidth * 2, cloth.length, side));
    panel.castShadow = panel.receiveShadow = true;
    robe.add(panel);
  }
  ch.root.add(robe);
  ch.root.updateMatrixWorld(true);
  ch.bones[bone].attach(robe); // from here on it moves with the body
  return robe;
}

/** Points of the clothes and skin over several moments of the poses, in the space of the person. */
function measureBody(ch, { poses, top, bottom, covers }) {
  const points = [];
  for (const pose of poses) {
    ch.play(pose, 0);
    const step = ch.current.getClip().duration / MOMENTS;
    for (let moment = 0; moment < MOMENTS; moment++) {
      ch.mixer.update(step);
      ch.root.updateMatrixWorld(true);
      const toPerson = ch.root.matrixWorld.clone().invert();
      ch.model.traverse((node) => {
        if (!node.isSkinnedMesh || !['tunic', 'trousers', 'sash', 'skin'].includes(node.name)) return;
        const { skinIndex, position } = node.geometry.attributes;
        for (let i = 0; i < position.count; i += EVERY) {
          if (!covers(node.skeleton.bones[skinIndex.getX(i)].name)) continue; // the first bone is the strongest
          const point = node.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(node.matrixWorld).applyMatrix4(toPerson);
          if (point.y > bottom && point.y < top + 0.06) points.push(point);
        }
      });
    }
  }
  ch.play(poses[0], 0);
  ch.mixer.update(0.01);
  return points;
}

/** Cloth hangs straight down from the widest point above it, so each row wraps everything higher up. */
function hangFrom(points, { top, bottom, clearance, flare }) {
  const sorted = points.sort((a, b) => b.y - a.y);
  const collar = sorted.filter((point) => point.y > top - 0.03);
  const centre = new THREE.Box3().setFromPoints(collar).getCenter(new THREE.Vector3());
  const angles = Array.from({ length: COLUMNS }, (_, i) => (i / COLUMNS) * Math.PI * 2);
  const reach = angles.map(() => 0); // the furthest point so far in each direction
  const radii = [];

  let next = 0;
  for (let row = 0; row <= ROWS; row++) {
    const y = THREE.MathUtils.lerp(top, bottom, row / ROWS);
    for (; next < sorted.length && sorted[next].y >= y; next++) {
      const x = sorted[next].x - centre.x;
      const z = sorted[next].z - centre.z;
      for (let i = 0; i < COLUMNS; i++) reach[i] = Math.max(reach[i], x * Math.sin(angles[i]) + z * Math.cos(angles[i]));
    }
    radii.push(
      angles.map((angle) => {
        let radius = Infinity;
        for (let i = 0; i < COLUMNS; i++) {
          const facing = Math.cos(angle - angles[i]);
          if (facing > 0.05) radius = Math.min(radius, reach[i] / facing);
        }
        return radius;
      }),
    );
  }

  const rows = radii.map((ring, row) => {
    const down = row / ROWS;
    return ring.map((radius, i) => {
      const fold = Math.sin(angles[i] * 13) * Math.sin(angles[i] * 5 + 1) * 0.012 * down;
      const r = radius + clearance + flare * down + fold;
      return new THREE.Vector3(
        centre.x + Math.sin(angles[i]) * r,
        THREE.MathUtils.lerp(top, bottom, down),
        centre.z + Math.cos(angles[i]) * r,
      );
    });
  });

  // how far down the cloth each row lies, measured along the front: over a lap that is more than the height
  const along = [0];
  for (let row = 1; row <= ROWS; row++) along.push(along[row - 1] + rows[row][0].distanceTo(rows[row - 1][0]));
  return { rows, along, length: along.at(-1) };
}

/** One half of the cloth. The picture is projected straight on, so medals stay round. */
function panelGeometry({ rows, along, length }, side, halfWidth) {
  const quarter = COLUMNS / 4;
  const across = COLUMNS / 2 + 1;
  const first = side === 'front' ? -quarter : quarter;
  const mirror = side === 'front' ? 1 : -1;
  const at = (row, column) => rows[row][(column + COLUMNS) % COLUMNS];
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];

  for (let row = 0; row <= ROWS; row++) {
    for (let i = 0; i < across; i++) {
      const column = first + i;
      const point = at(row, column);
      const around = at(row, column + 1)
        .clone()
        .sub(at(row, column - 1));
      const down = at(Math.min(ROWS, row + 1), column)
        .clone()
        .sub(at(Math.max(0, row - 1), column));
      position.push(...point);
      normal.push(...down.cross(around).normalize());
      uv.push(0.5 + (mirror * point.x) / (halfWidth * 2), 1 - along[row] / length);
      if (row === ROWS || i === across - 1) continue;
      const a = row * across + i;
      const b = a + across;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}
