import * as THREE from "three";

export const SEGMENTS = 10;
const RADIUS = 0.9;

/** Smooth maximum: rounds the corners where the wedge's planes meet. */
const softMax = (values: number[], k: number) =>
  k * Math.log(values.reduce((sum, v) => sum + Math.exp(v / k), 0));

/** One segment: a rounded wedge swept from the base of the fruit to the top. */
export function createSegmentGeometry(around = 40, along = 36) {
  const half = (Math.PI / SEGMENTS) * 0.97;
  const inside = (x: number, z: number) =>
    softMax(
      [
        z * Math.cos(half) - x * Math.sin(half),
        -z * Math.cos(half) - x * Math.sin(half),
        Math.hypot(x, z) - 1,
      ],
      0.028,
    );

  // March out from the middle of the wedge to find its rounded outline.
  const cx = 0.68;
  const outline = Array.from({ length: around }, (_, i) => {
    const angle = (i / around) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    let lo = 0;
    let hi = 1.2;
    for (let step = 0; step < 30; step++) {
      const mid = (lo + hi) / 2;
      if (inside(cx + dx * mid, dz * mid) < 0) lo = mid;
      else hi = mid;
    }
    return [cx + dx * lo, dz * lo] as const;
  });

  const position: number[] = [];
  const index: number[] = [];
  for (let row = 0; row <= along; row++) {
    const s = (row / along) * Math.PI;
    const ring = Math.pow(Math.sin(s), 0.85) * RADIUS;
    // Slightly shorter than the peel, with a dip where the segments meet
    const y = -Math.cos(s) * RADIUS * 0.94;
    for (const [x, z] of outline) position.push(x * ring, y, z * ring);
  }
  for (let row = 0; row < along; row++) {
    for (let i = 0; i < around; i++) {
      const j = (i + 1) % around;
      const a = row * around + i;
      const b = row * around + j;
      index.push(a, a + around, b, b, a + around, b + around);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
