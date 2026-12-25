import * as THREE from 'three';

/**
 * Hair made of cards (see tools/strands.mjs). Every card shows a tuft of fine strands, each with its own length and shade.
 * uv = across the card, root to tip. uv1 = from dark to light, and a number that differs from card to card.
 */
export function strandMaterial({ dark, middle, light, strandsPerCard = 12, roughness = 0.62 }) {
  const material = new THREE.MeshStandardMaterial({ roughness, side: THREE.DoubleSide, alphaTest: 0.4 });
  material.onBeforeCompile = (shader) => {
    const tones = [dark, middle, light].map((tone) => new THREE.Color(tone));
    Object.assign(shader.uniforms, { uTones: { value: tones }, uStrands: { value: strandsPerCard } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 uv1;\nvarying vec2 vStrand, vTint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrand = uv; vTint = uv1;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTones[3];
        uniform float uStrands;
        varying vec2 vStrand, vTint;
        float strandHash(float n) { return fract(sin(n * 78.233 + vTint.y * 437.1) * 43758.5453); }`,
      )
      .replace(
        '#include <map_fragment>',
        `
        float along = vStrand.y;
        float lane = vStrand.x * uStrands + sin(along * 5. + vTint.y * 40.) * .35 * along;
        float strand = floor(lane);
        float chance = strandHash(strand);
        float blur = fwidth(lane);
        float thickness = mix(.5, .10, along * along);
        float cover = 1. - smoothstep(thickness, thickness + max(blur, .06), abs(fract(lane) - .5));
        cover = mix(cover, 1. - along * .55, smoothstep(.6, 1.6, blur)); // far away, single strands melt together
        cover *= step(along, .55 + .45 * chance);
        float tone = clamp(vTint.x + (chance - .5) * .45, 0., 1.);
        vec3 hair = tone < .5 ? mix(uTones[0], uTones[1], tone * 2.) : mix(uTones[1], uTones[2], tone * 2. - 1.);
        diffuseColor.rgb = hair * mix(.32, 1.15, smoothstep(0., .7, along));
        diffuseColor.a = cover;`,
      );
  };
  material.customProgramCacheKey = () => 'strands';
  return material;
}
