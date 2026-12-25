// Simplify scanned Poly Haven props (CC0) and embed small textures. usage: node build-props.mjs <raw-dir> <out-dir>
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { KHRTextureTransform } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, flatten, join, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const [, , RAW, OUT] = process.argv,
  io = new NodeIO().registerExtensions([KHRTextureTransform]);
await MeshoptSimplifier.ready;
const P = {
  namaqualand_boulder_04: ['boulderA', 1000],
  namaqualand_boulder_05: ['boulderB', 1000],
  shrub_03: ['shrubA', 2600],
  shrub_04: ['shrubB', 3000],
  wicker_basket_01: ['basket', 3500],
  brass_pot_01: ['pot', 2500],
  planter_pot_clay: ['claypot', 2000],
  jug_01: ['jug', 2500],
  wooden_stool_01: ['stool', 2500],
  ceramic_vase_02: ['vase', 2000],
};
for (const [src, [name, tris]] of Object.entries(P)) {
  const d = await io.read(path.join(RAW, 'phm', src, src + '.gltf'));
  let n = 0;
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += p.getIndices().getCount() / 3;
  await d.transform(
    dedup(),
    flatten(),
    join(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, tris / n), error: 0.05, lockBorder: false }),
    prune(),
  );
  let k = 0;
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) k += p.getIndices().getCount() / 3;
  await io.write(path.join(OUT, name + '.glb'), d);
  console.log(
    name,
    n | 0,
    '->',
    k | 0,
    d
      .getRoot()
      .listMaterials()
      .map((m) => m.getName() + ':' + m.getAlphaMode())
      .join(),
  );
}
