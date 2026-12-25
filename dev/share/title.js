import { cast, distanceInside } from './relief.js';

const TITLE = 'ADWA';
const TITLE_AMHARIC = 'አድዋ';
const DATES = ['የካቲት ፳፫ ቀን ፲፰፻፹፰', '1 MARCH 1896'];
const LETTERS = '900 268px "Noto Serif Ethiopic"';
const DATE_FONT = '900 36px "Noto Serif Ethiopic"';
const GOLD_TEXT = '#e9bd62';
const TIBEB = ['#a3271d', '#d9a23c', '#2f6b40', '#d9a23c'];

const layer = (width, height) => {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  return canvas.getContext('2d', { willReadFrequently: true });
};

async function loadPixels(url, width, height) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const pen = layer(width, height);
  pen.fillStyle = pen.createPattern(image, 'repeat');
  pen.fillRect(0, 0, width, height);
  return pen.getImageData(0, 0, width, height).data;
}

/** The name in both scripts: carved stone set in gold, with a woven cross between them. */
export async function paintTitle(pen, width, height) {
  const area = { width, height: 400, y: height - 446 };
  const baseline = 262;
  const stone = await loadPixels('/assets/textures/rock.webp', area.width, area.height);

  const letters = layer(area.width, area.height);
  letters.font = LETTERS;
  letters.fillStyle = '#fff';
  letters.letterSpacing = '8px';
  const gap = 240; // room for the cross
  const left = (width - letters.measureText(TITLE).width - gap - letters.measureText(TITLE_AMHARIC).width) / 2;
  const crossX = left + letters.measureText(TITLE).width + gap / 2;
  letters.fillText(TITLE, left, baseline);
  letters.fillText(TITLE_AMHARIC, crossX + gap / 2, baseline);
  const middle = width / 2;

  const ornaments = layer(area.width, area.height);
  ornaments.fillStyle = ornaments.strokeStyle = '#fff';
  paintCross(ornaments, crossX, 160, 92);
  paintDateRules(ornaments, middle, 336);

  for (const [mask, look] of [
    [ornaments, { rim: Infinity, round: 9 }],
    [letters, { rim: 11, round: 15 }],
  ]) {
    const relief = cast(distanceInside(mask), { ...look, stone });
    const canvas = layer(area.width, area.height);
    canvas.putImageData(relief, 0, 0);
    pen.save();
    pen.shadowColor = 'rgba(0,0,0,.9)';
    pen.shadowBlur = 26;
    pen.shadowOffsetY = 12;
    pen.drawImage(canvas.canvas, 0, area.y);
    pen.shadowColor = 'rgba(255,170,60,.35)';
    pen.shadowBlur = 40;
    pen.shadowOffsetY = 0;
    pen.drawImage(canvas.canvas, 0, area.y);
    pen.restore();
  }
  paintDates(pen, middle, area.y + 336);
}

/** A lattice cross in the manner of Ethiopian processional crosses. */
function paintCross(pen, x, y, size) {
  pen.save();
  pen.translate(x, y);
  pen.lineWidth = 11;
  const diamond = (cx, cy, r) => {
    pen.beginPath();
    pen.moveTo(cx, cy - r);
    pen.lineTo(cx + r, cy);
    pen.lineTo(cx, cy + r);
    pen.lineTo(cx - r, cy);
    pen.closePath();
  };
  diamond(0, 0, size * 0.62);
  pen.stroke();
  diamond(0, 0, size * 0.27);
  pen.fill();
  for (let i = 0; i < 4; i++) {
    pen.rotate(Math.PI / 2);
    diamond(0, -size * 0.8, size * 0.24);
    pen.stroke();
    pen.beginPath();
    pen.arc(0, -size * 1.16, 9, 0, 7);
    pen.fill();
    pen.fillRect(-5, -size * 0.6, 10, size * 0.36);
    pen.beginPath();
    pen.arc(size * 0.44, -size * 0.44, 10, 0, 7);
    pen.fill();
  }
  pen.restore();
}

/** Tapering gold lines on both sides of the dates. */
function paintDateRules(pen, middle, y) {
  for (const side of [-1, 1]) {
    const from = middle + side * 640;
    const to = middle + side * 1050;
    pen.beginPath();
    pen.moveTo(from, y - 6);
    pen.lineTo(to, y - 1);
    pen.lineTo(to, y + 1);
    pen.lineTo(from, y + 6);
    pen.fill();
    for (const [offset, r] of [
      [0, 17],
      [44, 10],
    ]) {
      const x = from + side * offset;
      pen.beginPath();
      pen.moveTo(x, y - r);
      pen.lineTo(x + r, y);
      pen.lineTo(x, y + r);
      pen.lineTo(x - r, y);
      pen.fill();
    }
  }
}

function paintDates(pen, middle, y) {
  pen.save();
  pen.fillStyle = GOLD_TEXT;
  pen.shadowColor = 'rgba(0,0,0,.9)';
  pen.shadowBlur = 8;
  pen.textBaseline = 'middle';
  pen.font = DATE_FONT;
  pen.letterSpacing = '4px';
  const space = 88;
  const [amharic, english] = DATES.map((date) => pen.measureText(date).width);
  const dot = middle + (english - amharic) / 2;
  pen.textAlign = 'right';
  pen.fillText(DATES[1], dot - space / 2, y);
  pen.textAlign = 'left';
  pen.fillText(DATES[0], dot + space / 2, y);
  pen.beginPath();
  pen.arc(dot, y, 7, 0, 7);
  pen.fill();
  pen.restore();
}

/** A woven tibeb border along the bottom and a thin gold line around the picture. */
export function paintFrame(pen, width, height) {
  const band = 26;
  const step = 24;
  for (let x = 0, i = 0; x < width; x += step, i++) {
    pen.fillStyle = TIBEB[i % 4];
    pen.fillRect(x, height - band, step, band);
    pen.fillStyle = TIBEB[(i + 2) % 4];
    pen.beginPath();
    pen.moveTo(x + step / 2, height - band + 4);
    pen.lineTo(x + step - 3, height - band / 2);
    pen.lineTo(x + step / 2, height - 4);
    pen.lineTo(x + 3, height - band / 2);
    pen.fill();
  }
  pen.fillStyle = '#d9a23c';
  pen.fillRect(0, height - band - 5, width, 5);

  const inset = 22;
  pen.strokeStyle = 'rgba(224,176,86,.75)';
  pen.lineWidth = 3;
  pen.strokeRect(inset, inset, width - inset * 2, height - band - 5 - inset * 2);
  for (const x of [inset, width - inset]) {
    for (const y of [inset, height - band - 5 - inset]) {
      pen.fillStyle = '#e0b056';
      pen.save();
      pen.translate(x, y);
      pen.rotate(Math.PI / 4);
      pen.fillRect(-10, -10, 20, 20);
      pen.fillStyle = '#7d1c17';
      pen.fillRect(-5, -5, 10, 10);
      pen.restore();
    }
  }
}
