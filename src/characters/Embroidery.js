import * as THREE from 'three';

const CLOTH_ROUGHNESS = 0.9;
const METAL_ROUGHNESS = 0.42;
const METALNESS = 0.55;

const byte = (value) => Math.round(value * 255);

/**
 * Paints cloth and metal thread on one canvas, in metres, with x = 0 at the centre and y = 0 at the top.
 * A second canvas records what is metal, so gold thread shines and stands above the cloth.
 */
export class Embroidery {
  constructor(width, height, cloth, pixelsPerMetre = 1300) {
    this.width = width;
    this.height = height;
    this.color = this.createLayer(pixelsPerMetre);
    this.surface = this.createLayer(pixelsPerMetre);
    this.rect(-width / 2, 0, width, height, cloth);
  }

  createLayer(pixelsPerMetre) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(this.width * pixelsPerMetre);
    canvas.height = Math.round(this.height * pixelsPerMetre);
    const layer = canvas.getContext('2d');
    layer.scale(pixelsPerMetre, pixelsPerMetre);
    layer.translate(this.width / 2, 0);
    layer.lineCap = layer.lineJoin = 'round';
    return layer;
  }

  /** Runs one drawing on both layers. `height` is how far the thread stands out, from 0 to 1. */
  paint(color, metal, height, draw) {
    const roughness = metal ? METAL_ROUGHNESS : CLOTH_ROUGHNESS;
    this.color.fillStyle = this.color.strokeStyle = color;
    // the channels Three.js reads: red = bump, green = roughness, blue = metalness
    this.surface.fillStyle = this.surface.strokeStyle = `rgb(${byte(height)}, ${byte(roughness)}, ${byte(metal ? METALNESS : 0)})`;
    draw(this.color);
    draw(this.surface);
  }

  rect(x, y, width, height, color, { metal = false, height: relief = 0.2 } = {}) {
    this.paint(color, metal, relief, (layer) => layer.fillRect(x, y, width, height));
  }

  circle(x, y, radius, color, { metal = false, height = 0.6 } = {}) {
    this.paint(color, metal, height, (layer) => {
      layer.beginPath();
      layer.arc(x, y, radius, 0, Math.PI * 2);
      layer.fill();
    });
  }

  ring(x, y, radius, lineWidth, color, { metal = true, height = 0.8 } = {}) {
    this.paint(color, metal, height, (layer) => {
      layer.lineWidth = lineWidth;
      layer.beginPath();
      layer.arc(x, y, radius, 0, Math.PI * 2);
      layer.stroke();
    });
  }

  polygon(points, color, { metal = false, height = 0.6 } = {}) {
    this.paint(color, metal, height, (layer) => {
      layer.beginPath();
      for (const [x, y] of points) layer.lineTo(x, y);
      layer.closePath();
      layer.fill();
    });
  }

  line(points, lineWidth, color, { metal = true, height = 0.8 } = {}) {
    this.paint(color, metal, height, (layer) => {
      layer.lineWidth = lineWidth;
      layer.beginPath();
      for (const [x, y] of points) layer.lineTo(x, y);
      layer.stroke();
    });
  }

  /** A star of `rays` points; many thin rays make a sunburst or a medal. */
  star(x, y, outer, inner, rays, color, options) {
    const points = Array.from({ length: rays * 2 }, (_, i) => {
      const angle = (i / rays) * Math.PI;
      const radius = i % 2 ? inner : outer;
      return [x + Math.sin(angle) * radius, y - Math.cos(angle) * radius];
    });
    this.polygon(points, color, options);
  }

  /** A curl of gold thread that opens to one side (`turn` is 1 or -1). */
  scroll(x, y, size, turn, angle, lineWidth, color) {
    const points = Array.from({ length: 26 }, (_, i) => {
      const t = i / 25;
      const bend = angle + turn * t * 7.5;
      return [x + Math.cos(bend) * size * (1 - t * 0.85), y + Math.sin(bend) * size * (1 - t * 0.85)];
    });
    this.line(points, lineWidth, color);
  }

  material() {
    const map = new THREE.CanvasTexture(this.color.canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const surface = new THREE.CanvasTexture(this.surface.canvas);
    map.anisotropy = surface.anisotropy = 8;
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap: surface,
      bumpScale: 1.6,
      roughnessMap: surface,
      metalnessMap: surface,
      metalness: 1,
      roughness: 1,
      side: THREE.DoubleSide,
    });
  }
}
