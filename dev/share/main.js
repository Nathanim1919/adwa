import '@fontsource/noto-serif-ethiopic/900.css';
import { paintBackdrop, paintAtmosphere } from './backdrop.js';
import { renderCast } from './cast.js';
import { paintFrame, paintTitle } from './title.js';

const WIDTH = 1200;
const HEIGHT = 630;
const OVERSAMPLING = 2; // painted larger, then reduced, for clean edges

const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });

async function paint() {
  const large = canvasOf(WIDTH * OVERSAMPLING, HEIGHT * OVERSAMPLING);
  const pen = large.getContext('2d');
  await document.fonts.load('900 100px "Noto Serif Ethiopic"', 'አድዋ ADWA');

  paintBackdrop(pen, large.width, large.height);
  pen.drawImage(await renderCast(large.width, large.height), 0, 0);
  paintAtmosphere(pen, large.width, large.height);
  await paintTitle(pen, large.width, large.height);
  paintFrame(pen, large.width, large.height);

  const picture = document.getElementById('picture');
  Object.assign(picture, { width: WIDTH, height: HEIGHT });
  const reduced = picture.getContext('2d');
  reduced.imageSmoothingQuality = 'high';
  reduced.drawImage(large, 0, 0, WIDTH, HEIGHT);
}

await paint();
window.ready = true;
