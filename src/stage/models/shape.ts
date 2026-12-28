import * as THREE from "three";

/** Kinnow are wider than tall. Applied as a scale on the whole fruit. */
export const OBLATE = 0.86;

/** Distance from centre to rind along a unit direction. */
export function rindRadius(d: THREE.Vector3) {
  const fromTop = Math.acos(THREE.MathUtils.clamp(d.y, -1, 1));
  const fromBase = Math.PI - fromTop;
  const azimuth = Math.atan2(d.z, d.x);
  const stemDip = 0.12 * Math.exp(-((fromTop / 0.24) ** 2));
  const baseDip = 0.045 * Math.exp(-((fromBase / 0.2) ** 2));
  const ribs =
    0.014 * Math.cos(azimuth * 7 + 0.6) * Math.exp(-(((fromTop - 0.34) / 0.24) ** 2));
  const wobble =
    0.011 * Math.sin(d.x * 3.1 + 1.3) +
    0.009 * Math.sin(d.z * 3.7 + d.y * 2.1) +
    0.007 * Math.sin(d.x * 5.3 - d.z * 4.1 + 2.0);
  return 1 - stemDip - baseDip + ribs + wobble;
}

const e = 1e-3;
const reference = new THREE.Vector3();
const u = new THREE.Vector3();
const v = new THREE.Vector3();
const p0 = new THREE.Vector3();
const p1 = new THREE.Vector3();
const p2 = new THREE.Vector3();

/** Surface normal by finite differences, so neighbouring petals agree exactly. */
export function rindNormal(d: THREE.Vector3, out: THREE.Vector3) {
  reference.set(0, Math.abs(d.y) > 0.9 ? 0 : 1, 0);
  if (reference.y === 0) reference.x = 1;
  else reference.x = 0;
  u.crossVectors(reference, d).normalize();
  v.crossVectors(d, u);
  p0.copy(d).multiplyScalar(rindRadius(d));
  p1.copy(d).addScaledVector(u, e).normalize();
  p1.multiplyScalar(rindRadius(p1));
  p2.copy(d).addScaledVector(v, e).normalize();
  p2.multiplyScalar(rindRadius(p2));
  return out.crossVectors(p1.sub(p0), p2.sub(p0)).normalize();
}

/** A plain closed fruit, for the pile. */
export function createFruitGeometry(widthSegments = 36, heightSegments = 24) {
  const geometry = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const d = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    d.fromBufferAttribute(position, i).normalize();
    rindNormal(d, n);
    d.multiplyScalar(rindRadius(d));
    position.setXYZ(i, d.x, d.y, d.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}
