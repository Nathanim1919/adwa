const FAR = 1e9;
const LIGHT = normalise([-0.45, -0.7, 0.62]); // from the upper left, toward the viewer

function normalise(v) {
  const length = Math.hypot(...v);
  return v.map((part) => part / length);
}

/** Squared distance to the nearest zero along one line (Felzenszwalb and Huttenlocher). */
function transformLine(line, count) {
  const out = new Float64Array(count);
  const vertex = new Int32Array(count);
  const border = new Float64Array(count + 1);
  let k = 0;
  border[0] = -FAR;
  border[1] = FAR;
  for (let q = 1; q < count; q++) {
    let cut;
    do {
      const v = vertex[k];
      cut = (line[q] + q * q - line[v] - v * v) / (2 * q - 2 * v);
    } while (cut <= border[k] && --k > -1);
    k++;
    vertex[k] = q;
    border[k] = cut;
    border[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < count; q++) {
    while (border[k + 1] < q) k++;
    out[q] = (q - vertex[k]) ** 2 + line[vertex[k]];
  }
  return out;
}

/** For every pixel of a drawing: how opaque it is, and how far it lies from the edge of the shape. */
export function distanceInside(pen) {
  const { width, height } = pen.canvas;
  const { data } = pen.getImageData(0, 0, width, height);
  const alpha = Float32Array.from({ length: width * height }, (_, i) => data[i * 4 + 3] / 255);
  const field = Float64Array.from(alpha, (a) => (a > 0.5 ? 1e7 : 0));
  for (let x = 0; x < width; x++) {
    const column = transformLine(
      Float64Array.from({ length: height }, (_, y) => field[y * width + x]),
      height,
    );
    for (let y = 0; y < height; y++) field[y * width + x] = column[y];
  }
  for (let y = 0; y < height; y++) field.set(transformLine(field.subarray(y * width, (y + 1) * width), width), y * width);
  return { width, height, alpha, distance: Float32Array.from(field, Math.sqrt) };
}

const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Lights a flat shape as if it were cast in metal: a gold rim `rim` pixels wide, and stone sunk inside it.
 * `round` is the width of the rounded edge. An endless rim gives solid gold.
 */
export function cast({ width, height, alpha, distance }, { rim, round, stone }) {
  const grain = (i) => (stone[i * 4] + stone[i * 4 + 1] + stone[i * 4 + 2]) / 765;
  const solid = rim === Infinity;
  const heights = new Float32Array(width * height);
  for (let i = 0; i < heights.length; i++) {
    const d = distance[i];
    if (!d) continue;
    if (solid) heights[i] = round * Math.sqrt(1 - (1 - Math.min(1, d / round)) ** 2);
    else {
      const ridge = Math.sin(Math.min(1, d / rim) * Math.PI) * 6 + 4;
      const face = 2 + 3 * smooth(rim, rim + round, d) + grain(i) * 4;
      heights[i] = d < rim ? ridge : face;
    }
  }
  const relief = blur(heights, width, height);

  const image = new ImageData(width, height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (!alpha[i]) continue;
      const normal = normalise([relief[i - 1] - relief[i + 1], relief[i - width] - relief[i + width], 1.5]);
      const lit = Math.max(0, normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]);
      const isGold = distance[i] < rim;
      const color = isGold ? gold(normal, lit) : carvedStone(lit, grain(i), distance[i] - rim, y / height);
      image.data.set([...color, alpha[i] * 255], i * 4);
    }
  }
  return image;
}

function blur(source, width, height) {
  const out = new Float32Array(source.length);
  for (let i = width + 1; i < source.length - width - 1; i++) {
    let sum = 0;
    for (const row of [-width, 0, width]) sum += source[i + row - 1] + source[i + row] + source[i + row + 1];
    out[i] = sum / 9;
  }
  return out;
}

/** Polished metal shows bands of a bright sky above and dark ground below. */
function gold(normal, lit) {
  const mirror = 0.5 - normal[1] * 0.5;
  const band = 0.38 + 0.5 * smooth(0.35, 0.85, mirror) + 0.18 * Math.sin(mirror * 14);
  const shine = lit ** 14 * 0.9;
  const light = band * 0.75 + lit * 0.42;
  return [light * 238 + shine * 160, light * 172 + shine * 150, light * 66 + shine * 105];
}

function carvedStone(lit, grain, depth, down) {
  const shade = 0.45 + 0.55 * smooth(0, 14, depth); // the rim throws a shadow on the stone
  const light = (0.5 + lit * 0.6) * shade * (0.62 + grain * 1.25) * (1.12 - down * 0.35);
  return [light * 232, light * 206, light * 166];
}
