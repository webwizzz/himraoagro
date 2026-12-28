import * as THREE from "three";
import { mulberry32 } from "@/lib/math";

/** GLSL value noise and fbm, shared by the skin, fog and juice shaders. */
export const noiseGlsl = /* glsl */ `
float hash13(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x),
        mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
        mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; }
  return s;
}
`;

/**
 * Tileable height map of citrus oil glands: a jittered grid of soft pits.
 * R is the height used for bumps, G is the pit centre used to tint colour.
 */
export function createPoreTexture(size = 256, cells = 15) {
  const random = mulberry32(7);
  const points = Array.from({ length: cells * cells }, () => ({
    x: 0.5 + (random() - 0.5) * 0.75,
    y: 0.5 + (random() - 0.5) * 0.75,
    r: 0.3 + random() * 0.28,
  }));
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const gx = (px / size) * cells;
      const gy = (py / size) * cells;
      const cx = Math.floor(gx);
      const cy = Math.floor(gy);
      let height = 1;
      let pit = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const ix = (cx + ox + cells) % cells;
          const iy = (cy + oy + cells) % cells;
          const p = points[iy * cells + ix];
          const d = Math.hypot(cx + ox + p.x - gx, cy + oy + p.y - gy) / p.r;
          if (d < 1) {
            const k = 1 - d * d;
            height = Math.min(height, 1 - k * k);
            pit = Math.max(pit, k * k * k);
          }
        }
      }
      const o = (py * size + px) * 4;
      data[o] = height * 255;
      data[o + 1] = pit * 255;
      data[o + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
