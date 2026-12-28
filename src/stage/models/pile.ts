import * as THREE from "three";
import { clamp, mulberry32 } from "@/lib/math";
import { createRindMaterial } from "../materials/rind";
import { createFruitGeometry, OBLATE } from "./shape";

const STEP = 1 / 90;
const GRAVITY = -13;

/**
 * Loose kinnow poured into the bottom of the screen.
 * Position-based: predict, push overlapping spheres apart, read velocity back.
 */
export class Pile {
  readonly mesh: THREE.InstancedMesh;
  private count: number;
  private pos: Float32Array;
  private prev: Float32Array;
  private radius: Float32Array;
  private quat: THREE.Quaternion[];
  private pouring = false;
  private asleep = true;
  private carry = 0;
  private random = mulberry32(99);
  private pointer = new THREE.Vector3(0, -99, 0);

  constructor(pores: THREE.Texture, count: number) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.prev = new Float32Array(count * 3);
    this.radius = new Float32Array(count);
    this.quat = Array.from({ length: count }, () =>
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(this.random() * 6.3, this.random() * 6.3, this.random() * 6.3),
      ),
    );

    const geometry = createFruitGeometry(32, 22);
    geometry.scale(1, OBLATE, 1);
    const tint = new Float32Array(count).map(() => this.random());
    geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 1));

    this.mesh = new THREE.InstancedMesh(
      geometry,
      createRindMaterial(
        { uRipe: { value: 1 }, uOpen: { value: 0 }, uPores: { value: pores } },
        { instanced: true },
      ),
      count,
    );
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get active() {
    return !this.asleep;
  }

  private pour(half: THREE.Vector2) {
    const base = clamp(half.x / 13, 0.26, 0.44);
    for (let i = 0; i < this.count; i++) {
      this.radius[i] = base * (0.86 + this.random() * 0.3);
      const o = i * 3;
      this.pos[o] = (this.random() * 2 - 1) * half.x * 0.85;
      this.pos[o + 1] = half.y + 1 + (i / this.count) * half.y * 4.5;
      this.pos[o + 2] = (this.random() - 0.5) * 1.6;
      this.prev.set(this.pos.subarray(o, o + 3), o);
    }
  }

  update(amount: number, half: THREE.Vector2, pointer: THREE.Vector2, dt: number) {
    const pouring = amount > 0.5;
    if (pouring && this.asleep) {
      this.pour(half);
      this.asleep = false;
    }
    this.pouring = pouring;
    this.mesh.visible = !this.asleep;
    if (this.asleep) return;

    this.pointer.set(pointer.x * half.x, pointer.y * half.y, 0.4);
    this.carry = Math.min(this.carry + dt, STEP * 5);
    while (this.carry >= STEP) {
      this.step(half);
      this.carry -= STEP;
    }
    this.write(dt);
  }

  private step(half: THREE.Vector2) {
    const { pos, prev, radius, count } = this;
    for (let i = 0; i < count * 3; i++) {
      const v = (pos[i] - prev[i]) * 0.992;
      prev[i] = pos[i];
      pos[i] += v + (i % 3 === 1 ? GRAVITY * STEP * STEP : 0);
    }

    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < count; i++) {
        const a = i * 3;
        for (let j = i + 1; j < count; j++) {
          const b = j * 3;
          const min = radius[i] + radius[j];
          const dx = pos[b] - pos[a];
          if (dx > min || dx < -min) continue;
          const dy = (pos[b + 1] - pos[a + 1]) * 1.08;
          const dz = pos[b + 2] - pos[a + 2];
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          pos[a] -= dx * push;
          pos[a + 1] -= dy * push;
          pos[a + 2] -= dz * push;
          pos[b] += dx * push;
          pos[b + 1] += dy * push;
          pos[b + 2] += dz * push;
        }
      }
      for (let i = 0; i < count; i++) {
        const o = i * 3;
        const r = radius[i];
        // The cursor is a slow, invisible hand
        const px = pos[o] - this.pointer.x;
        const py = pos[o + 1] - this.pointer.y;
        const pd = Math.hypot(px, py);
        const reach = r + 0.45;
        if (pd < reach && pd > 0) {
          const k = ((reach - pd) / pd) * 0.12;
          pos[o] += px * k;
          pos[o + 1] += py * k;
        }
        pos[o] = clamp(pos[o], -half.x + r, half.x - r);
        pos[o + 2] = clamp(pos[o + 2], -0.75, 0.75);
        const floor = -half.y + r * OBLATE;
        if (this.pouring && pos[o + 1] < floor) {
          pos[o + 1] = floor;
          // Friction, so the heap settles
          prev[o] += (pos[o] - prev[o]) * 0.12;
          prev[o + 2] += (pos[o + 2] - prev[o + 2]) * 0.12;
        }
      }
    }
    if (!this.pouring) {
      let lowest = true;
      for (let i = 0; i < count; i++) if (pos[i * 3 + 1] > -half.y - 1.5) lowest = false;
      if (lowest) this.asleep = true;
    }
  }

  private matrix = new THREE.Matrix4();
  private position = new THREE.Vector3();
  private size = new THREE.Vector3();
  private axis = new THREE.Vector3();
  private turn = new THREE.Quaternion();

  private write(dt: number) {
    const { pos, prev, radius } = this;
    for (let i = 0; i < this.count; i++) {
      const o = i * 3;
      const vx = (pos[o] - prev[o]) / STEP;
      const vz = (pos[o + 2] - prev[o + 2]) / STEP;
      const speed = Math.hypot(vx, vz);
      if (speed > 0.05) {
        // Roll in the direction of travel
        this.axis.set(vz / speed, 0, -vx / speed);
        this.turn.setFromAxisAngle(this.axis, (speed / radius[i]) * dt);
        this.quat[i].premultiply(this.turn);
      }
      this.position.set(pos[o], pos[o + 1], pos[o + 2]);
      this.size.setScalar(radius[i]);
      this.matrix.compose(this.position, this.quat[i], this.size);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
