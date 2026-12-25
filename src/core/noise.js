const h = (x, z) => {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
export function fbm(x, z, o = 4) {
  let a = 0.5,
    s = 0;
  for (let i = 0; i < o; i++) {
    s += a * noise(x, z);
    x = x * 2.03 + 17.1;
    z = z * 2.01 + 9.7;
    a *= 0.5;
  }
  return s;
}
export function ridge(x, z, o = 5) {
  let a = 0.5,
    s = 0,
    p = 1;
  for (let i = 0; i < o; i++) {
    const n = 1 - Math.abs(noise(x, z) * 2 - 1);
    s += a * n * n * p;
    p = n;
    x = x * 2.07 + 3.3;
    z = z * 2.03 + 7.9;
    a *= 0.5;
  }
  return s;
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;
