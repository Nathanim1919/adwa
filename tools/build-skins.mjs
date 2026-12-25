// Prepares the photographed CC0 skins: colour at full size, plus a normal map so pores and creases catch the light.
// Usage: node tools/build-skins.mjs <raw-source-dir> <public/assets>
import path from 'node:path';
import sharp from 'sharp';
const [, , SRC, OUT] = process.argv,
  S = 2048;
for (const [from, to] of [
  ['young_darkskinned_male', 'skin_young'],
  ['old_darkskinned_male', 'skin_old'],
  ['young_darkskinned_female', 'skin_woman'],
  ['young_lightskinned_male', 'skin_recruit'],
  ['middleage_lightskinned_male', 'skin_italian'],
]) {
  const src = path.join(SRC, 'mhsys', from + '_diffuse.png'),
    file = (n) => path.join(OUT, 'textures', n + '.webp');
  // torso and hips are always clothed: replace that area with plain skin tone
  const { data: t } = await sharp(src)
    .removeAlpha()
    .extract({ left: 400, top: 600, width: 720, height: 240 })
    .resize(1, 1, { kernel: 'cubic' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mask = await sharp(
    Buffer.from(`<svg width="${S}" height="${S}"><rect x="400" y="480" width="720" height="800" fill="#fff"/></svg>`),
  )
    .blur(60)
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer();
  const im = await sharp(src).removeAlpha().raw().toBuffer();
  for (let i = 0; i < S * S; i++) {
    const a = mask[i] / 255;
    for (let c = 0; c < 3; c++) im[i * 3 + c] = im[i * 3 + c] * (1 - a) + t[c] * a;
  }
  const raw = { raw: { width: S, height: S, channels: 3 } };
  await sharp(im, raw).webp({ quality: 88 }).toFile(file(to));
  const grey = (r) => {
      const p = sharp(im, raw).greyscale();
      return (r ? p.blur(r) : p).extractChannel(0).raw().toBuffer();
    },
    [g, b1, b2, b9] = await Promise.all([grey(0), grey(1.5), grey(2.5), grey(9)]);
  const cl = (v, m) => Math.max(-m, Math.min(m, v)),
    h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = (cl(g[i] - b2[i], 10) * 0.55 + cl(b1[i] - b9[i], 14) * 0.8) * (g[i] < 38 ? 0.3 : 1);
  const n = Buffer.alloc(S * S * 3);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const at = (a, b) => h[((b + S) % S) * S + ((a + S) % S)],
        dx = (at(x - 1, y) - at(x + 1, y)) * 0.06,
        dy = (at(x, y - 1) - at(x, y + 1)) * 0.06,
        l = Math.hypot(dx, dy, 1),
        i = (y * S + x) * 3;
      n[i] = ((dx / l) * 0.5 + 0.5) * 255;
      n[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      n[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
    }
  await sharp(n, raw)
    .webp({ quality: 86 })
    .toFile(file(to + '_n'));
}
