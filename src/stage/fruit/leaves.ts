import * as THREE from "three";
import type { Bend } from "../materials/relight";

/** Stiffness and drag of the two stalks. The second leaf is a little looser. */
const SPRINGS = [
  { pull: 120, drag: 7 },
  { pull: 88, drag: 5.6 },
];
const STEP = 1 / 120;
/** Furthest a leaf turns about its stalk, in radians */
const LIMIT = 0.34;

const glsl = /* glsl */ `
uniform vec3 uLeaves[2];

/** Turns each leaf about the foot of its stalk, the tip more than the base. */
mat3 bend(inout vec3 p) {
  float reach = smoothstep(.1, 1.05, length(p.xz));
  vec3 foot = vec3(0., p.x > 0. ? 1.13 : 1.17, 0.);
  vec3 a = (p.x > 0. ? uLeaves[0] : uLeaves[1]) * reach;
  vec3 arm = p - foot;
  vec3 moved = arm + cross(a, arm);
  p = foot + moved * (length(arm) / max(length(moved), 1e-4));
  return mat3(1., a.z, -a.y, -a.z, 1., a.x, a.y, -a.x, 1.);
}`;

/**
 * Leaves on springy stalks. When the fruit starts to turn they stay behind,
 * when it stops they swing on, and a faint breeze never lets them freeze.
 */
export class Leaves {
  private angles = [new THREE.Vector3(), new THREE.Vector3()];
  private speeds = [new THREE.Vector3(), new THREE.Vector3()];
  private last = new THREE.Quaternion();
  private spin = new THREE.Vector3();
  private started = false;
  readonly bend: Bend = { glsl, uniforms: { uLeaves: { value: this.angles } } };

  update(turned: THREE.Quaternion, time: number, dt: number) {
    if (dt <= 0) return;
    // How fast the fruit turns, seen from the fruit itself
    const step = this.last.invert().multiply(turned);
    if (step.w < 0) step.set(-step.x, -step.y, -step.z, -step.w);
    const spin = new THREE.Vector3(step.x, step.y, step.z);
    const sine = spin.length();
    spin.multiplyScalar(
      sine > 1e-6 ? (2 * Math.atan2(sine, step.w)) / (sine * dt) : 2 / dt,
    );
    this.last.copy(turned);
    if (!this.started) this.spin.copy(spin);
    this.started = true;
    const jolt = this.spin.sub(spin).clampLength(0, 5);

    this.angles.forEach((angle, i) => {
      const speed = this.speeds[i].add(jolt);
      const { pull, drag } = SPRINGS[i];
      const breeze = new THREE.Vector3(
        Math.sin(time * 1.3 + i * 2.1) * 0.012,
        Math.sin(time * 0.9 + i * 1.7) * 0.02,
        Math.sin(time * 1.7 + i * 2.6) * 0.022,
      );
      const steps = Math.ceil(dt / STEP);
      for (let s = 0; s < steps; s++) {
        const h = dt / steps;
        speed.addScaledVector(breeze.clone().sub(angle), pull * h);
        speed.multiplyScalar(Math.exp(-drag * h));
        angle.addScaledVector(speed, h);
      }
      angle.clampLength(0, LIMIT);
    });
    this.spin.copy(spin);
  }
}
