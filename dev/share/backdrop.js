import { seeded } from './random.js';

const HORIZON = 0.6; // share of the height
const SUN = { x: 0.5, y: 0.4 };

/** Evening sky, the flat-topped mountains of Adwa, and the army on the nearest ridge. */
export function paintBackdrop(pen, width, height) {
  paintSky(pen, width, height);
  paintRays(pen, width, height);
  const ridges = [
    { base: 0.5, rise: 0.2, color: '#9a5a3c', seed: 11 },
    { base: 0.56, rise: 0.16, color: '#6b3527', seed: 5 },
    { base: 0.62, rise: 0.1, color: '#3d1d17', seed: 23, army: true },
  ];
  for (const ridge of ridges) paintRidge(pen, width, height, ridge);
}

function paintSky(pen, width, height) {
  const sky = pen.createLinearGradient(0, 0, 0, height * HORIZON);
  sky.addColorStop(0, '#1d1a2b');
  sky.addColorStop(0.35, '#5b2a30');
  sky.addColorStop(0.7, '#c0622c');
  sky.addColorStop(1, '#f2b45a');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, height);

  const glow = pen.createRadialGradient(width * SUN.x, height * SUN.y, 0, width * SUN.x, height * SUN.y, width * 0.48);
  glow.addColorStop(0, 'rgba(255,226,150,.95)');
  glow.addColorStop(0.3, 'rgba(255,170,80,.5)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, width, height);
}

function paintRays(pen, width, height) {
  const random = seeded(7);
  pen.save();
  pen.globalCompositeOperation = 'screen';
  pen.translate(width * SUN.x, height * SUN.y);
  for (let i = 0; i < 34; i++) {
    const angle = (i / 34) * Math.PI * 2 + random() * 0.1;
    const spread = 0.02 + random() * 0.05;
    const ray = pen.createRadialGradient(0, 0, width * 0.05, 0, 0, width * 0.62);
    ray.addColorStop(0, `rgba(255,205,120,${0.1 + random() * 0.14})`);
    ray.addColorStop(1, 'rgba(255,170,80,0)');
    pen.fillStyle = ray;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(Math.cos(angle - spread) * width, Math.sin(angle - spread) * width);
    pen.lineTo(Math.cos(angle + spread) * width, Math.sin(angle + spread) * width);
    pen.fill();
  }
  pen.restore();
}

/** Ambas: steep sides, flat tops. A clipped wave gives both. */
function ridgeShape(seed) {
  const random = seeded(seed);
  const waves = [2.2, 4.1, 7.3].map((frequency) => ({ frequency: frequency * (0.85 + random() * 0.3), phase: random() * 7 }));
  const rough = Array.from({ length: 6 }, (_, i) => ({ frequency: 18 * 1.8 ** i, phase: random() * 7, size: 0.05 / 1.5 ** i }));
  return (across) => {
    const wave = waves.reduce((sum, { frequency, phase }, i) => sum + Math.sin(across * frequency * 2.4 + phase) / (i + 1), 0);
    const amba = Math.min(1, Math.max(0, 0.5 + wave * 0.9));
    return amba * 0.85 + rough.reduce((sum, { frequency, phase, size }) => sum + Math.sin(across * frequency + phase) * size, 0);
  };
}

function paintRidge(pen, width, height, { base, rise, color, seed, army }) {
  const shape = ridgeShape(seed);
  const top = (x) => height * (base - rise * shape(x / width));
  pen.fillStyle = color;
  pen.beginPath();
  pen.moveTo(0, height);
  for (let x = 0; x <= width; x += 3) pen.lineTo(x, top(x));
  pen.lineTo(width, height);
  pen.fill();
  if (army) paintArmy(pen, width, height, top);
}

function paintArmy(pen, width, height, top) {
  const random = seeded(3);
  pen.fillStyle = pen.strokeStyle = '#2a120f';
  for (let x = 0; x < width; x += 9 + random() * 13) {
    const size = height * (0.018 + random() * 0.006);
    const y = top(x) + 3;
    pen.beginPath();
    pen.ellipse(x, y - size * 0.55, size * 0.24, size * 0.6, 0, 0, 7);
    pen.ellipse(x, y - size * 1.3, size * 0.16, size * 0.19, 0, 0, 7);
    pen.fill();
    if (random() < 0.55) {
      pen.lineWidth = 1.8;
      pen.beginPath();
      pen.moveTo(x + size * 0.3, y);
      pen.lineTo(x + size * (0.3 + random() * 0.3), y - size * 2.4);
      pen.stroke();
    }
  }
}

/** In front of the people: warm haze, sparks, and darkness toward the edges and under the title. */
export function paintAtmosphere(pen, width, height) {
  const random = seeded(19);
  pen.save();
  pen.globalCompositeOperation = 'screen';
  for (let i = 0; i < 150; i++) {
    const x = random() * width;
    const y = random() * height * 0.8;
    const radius = 1.5 + random() ** 4 * 9;
    const spark = pen.createRadialGradient(x, y, 0, x, y, radius);
    spark.addColorStop(0, `rgba(255,214,130,${0.3 + random() * 0.6})`);
    spark.addColorStop(1, 'rgba(255,150,50,0)');
    pen.fillStyle = spark;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  pen.restore();

  const floor = pen.createLinearGradient(0, height * 0.57, 0, height);
  floor.addColorStop(0, 'rgba(20,10,6,0)');
  floor.addColorStop(0.3, 'rgba(20,10,6,.7)');
  floor.addColorStop(0.55, 'rgba(18,9,5,.94)');
  floor.addColorStop(1, 'rgba(14,7,4,1)');
  pen.fillStyle = floor;
  pen.fillRect(0, 0, width, height);

  const edges = pen.createRadialGradient(width / 2, height * 0.45, width * 0.36, width / 2, height * 0.45, width * 0.64);
  edges.addColorStop(0, 'rgba(15,7,5,0)');
  edges.addColorStop(1, 'rgba(15,7,5,.62)');
  pen.fillStyle = edges;
  pen.fillRect(0, 0, width, height);
}
