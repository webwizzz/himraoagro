import * as THREE from "three";
import { clamp, mulberry32 } from "@/lib/math";
import type { Lighting } from "../lighting";
import type { FruitParts } from "../fruit/kinnow";
import { createRelitMaterial } from "../materials/relight";
import { createSkinMaterial } from "../materials/skin";

const STEP = 1 / 120;
const GRAVITY = -13;
/** Collision ball inside a fruit that is wider than it is tall */
const HULL = 0.93;
const DEPTH = 0.85;

/**
 * Loose kinnow poured into the bottom of the screen.
 *
 * Position based: predict, push overlapping balls apart, read velocity back.
 * Drawn between the last two steps, so motion is even at any refresh rate.
 */
export class Pile {
  readonly group = new THREE.Group();
  private fruit: THREE.InstancedMesh;
  private buttons: THREE.InstancedMesh[];
  private neighbours: THREE.DataTexture;
  private reach: number;
  private pos: Float32Array;
  private prev: Float32Array;
  private shown: Float32Array;
  private radius: Float32Array;
  private quat: THREE.Quaternion[];
  private pouring = false;
  private asleep = true;
  private carry = 0;
  private random = mulberry32(99);
  private pointer = new THREE.Vector3(0, -99, 0);

  constructor(
    lighting: Lighting,
    parts: FruitParts,
    private count: number,
    reach = 9,
  ) {
    this.reach = reach;
    this.pos = new Float32Array(count * 3);
    this.prev = new Float32Array(count * 3);
    this.shown = new Float32Array(count * 3);
    this.radius = new Float32Array(count);
    this.quat = Array.from({ length: count }, () =>
      new THREE.Quaternion().setFromEuler(
        // Mostly stem up or tilted, the way fruit settles, and any way round
        new THREE.Euler(
          (this.random() - 0.35) * 2.6,
          this.random() * 6.3,
          (this.random() - 0.5) * 2.2,
        ),
      ),
    );
    this.neighbours = new THREE.DataTexture(
      new Float32Array(reach * count * 4),
      reach,
      count,
      THREE.RGBAFormat,
      THREE.FloatType,
    );

    this.fruit = new THREE.InstancedMesh(
      parts.fruit.FruitSmall,
      createSkinMaterial(lighting.uniforms, parts.skin, {
        neighbours: this.neighbours,
        count: reach,
      }),
      count,
    );
    const green = createRelitMaterial(lighting.uniforms, parts.green);
    this.buttons = [parts.twig.Calyx, parts.twig.Stub].map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, green, count);
      mesh.setColorAt(0, WHITE);
      return mesh;
    });
    for (const mesh of [this.fruit, ...this.buttons]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.visible = false;
  }

  private pour(half: THREE.Vector2) {
    const base = clamp(half.x / 12, 0.3, 0.46);
    for (let i = 0; i < this.count; i++) {
      this.radius[i] = base * (0.86 + this.random() * 0.3);
      const o = i * 3;
      this.pos[o] = (this.random() * 2 - 1) * half.x * 0.85;
      this.pos[o + 1] = half.y + 1 + (i / this.count) * half.y * 5;
      this.pos[o + 2] = (this.random() - 0.5) * 2 * DEPTH;
    }
    this.prev.set(this.pos);
  }

  update(amount: number, half: THREE.Vector2, pointer: THREE.Vector2, dt: number) {
    const pouring = amount > 0.5;
    if (pouring && this.asleep) {
      this.pour(half);
      this.asleep = false;
    }
    this.pouring = pouring;
    this.group.visible = !this.asleep;
    if (this.asleep) return;

    this.pointer.set(pointer.x * half.x, pointer.y * half.y, 0.4);
    this.carry = Math.min(this.carry + dt, STEP * 8);
    while (this.carry >= STEP) {
      this.step(half);
      this.carry -= STEP;
    }
    this.write(this.carry / STEP, dt);
  }

  private step(half: THREE.Vector2) {
    const { pos, prev, radius, count } = this;
    for (let i = 0; i < count * 3; i++) {
      const v = (pos[i] - prev[i]) * 0.994;
      prev[i] = pos[i];
      pos[i] += v + (i % 3 === 1 ? GRAVITY * STEP * STEP : 0);
    }

    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < count; i++) {
        const a = i * 3;
        for (let j = i + 1; j < count; j++) {
          const b = j * 3;
          const min = (radius[i] + radius[j]) * HULL;
          const dx = pos[b] - pos[a];
          if (dx > min || dx < -min) continue;
          const dy = pos[b + 1] - pos[a + 1];
          if (dy > min || dy < -min) continue;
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
          // Touching skins drag on each other, so the heap comes to rest
          for (let c = 0; c < 3; c++) {
            const slip = (pos[a + c] - prev[a + c] - pos[b + c] + prev[b + c]) * 0.02;
            prev[a + c] += slip;
            prev[b + c] -= slip;
          }
        }
      }
      for (let i = 0; i < count; i++) {
        const o = i * 3;
        const r = radius[i] * HULL;
        // The cursor is a slow, invisible hand
        const px = pos[o] - this.pointer.x;
        const py = pos[o + 1] - this.pointer.y;
        const pd = Math.hypot(px, py);
        const reach = r + 0.45;
        if (pd < reach && pd > 0) {
          const k = ((reach - pd) / pd) * 0.09;
          pos[o] += px * k;
          pos[o + 1] += py * k;
        }
        pos[o] = clamp(pos[o], -half.x + r * 0.7, half.x - r * 0.7);
        pos[o + 2] = clamp(pos[o + 2], -DEPTH, DEPTH);
        const floor = -half.y + r * 0.9;
        if (this.pouring && pos[o + 1] < floor) {
          pos[o + 1] = floor;
          prev[o] += (pos[o] - prev[o]) * 0.1;
          prev[o + 2] += (pos[o + 2] - prev[o + 2]) * 0.1;
        }
      }
    }
    // What is left of tiny movements in a settled heap is only solver noise
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      const v = Math.hypot(
        pos[o] - prev[o],
        pos[o + 1] - prev[o + 1],
        pos[o + 2] - prev[o + 2],
      );
      const keep = clamp((v / STEP - 0.02) / 0.1);
      if (keep < 1)
        for (let c = o; c < o + 3; c++) pos[c] = prev[c] + (pos[c] - prev[c]) * keep;
    }
    if (!this.pouring) {
      let gone = true;
      for (let i = 0; i < count; i++) if (pos[i * 3 + 1] > -half.y - 1.5) gone = false;
      if (gone) this.asleep = true;
    }
  }

  private matrix = new THREE.Matrix4();
  private position = new THREE.Vector3();
  private size = new THREE.Vector3();
  private axis = new THREE.Vector3();
  private turn = new THREE.Quaternion();
  private tint = new THREE.Color();

  private write(between: number, dt: number) {
    const { pos, prev, radius, shown } = this;
    for (let i = 0; i < shown.length; i++)
      shown[i] = prev[i] + (pos[i] - prev[i]) * between;

    for (let i = 0; i < this.count; i++) {
      const o = i * 3;
      const vx = (pos[o] - prev[o]) / STEP;
      const vz = (pos[o + 2] - prev[o + 2]) / STEP;
      const speed = Math.hypot(vx, vz);
      if (speed > 0.02) {
        // Roll in the direction of travel
        this.axis.set(vz / speed, 0, -vx / speed);
        this.turn.setFromAxisAngle(this.axis, (speed / radius[i]) * dt);
        this.quat[i].premultiply(this.turn);
      }
      this.position.fromArray(shown, o);
      this.size.setScalar(radius[i]);
      this.matrix.compose(this.position, this.quat[i], this.size);
      this.fruit.setMatrixAt(i, this.matrix);
      this.tint.setScalar(this.look(i));
      for (const mesh of this.buttons) {
        mesh.setMatrixAt(i, this.matrix);
        mesh.setColorAt(i, this.tint);
      }
    }
    this.fruit.instanceMatrix.needsUpdate = true;
    for (const mesh of this.buttons) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    this.neighbours.needsUpdate = true;
  }

  private near = new Float32Array(64);
  private who = new Int32Array(64);

  /** Lists the closest neighbours of a fruit. Returns the light at its stem end. */
  private look(i: number) {
    const { shown, radius, count, near, who, reach } = this;
    const data = this.neighbours.image.data as Float32Array;
    const o = i * 3;
    let found = 0;
    for (let j = 0; j < count; j++) {
      if (j === i) continue;
      const dx = shown[j * 3] - shown[o];
      const dy = shown[j * 3 + 1] - shown[o + 1];
      const dz = shown[j * 3 + 2] - shown[o + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / (radius[i] + radius[j]);
      if (d > 2) continue;
      let k = Math.min(found, reach - 1);
      if (found >= reach && d >= near[k]) continue;
      for (; k > 0 && near[k - 1] > d; k--) {
        near[k] = near[k - 1];
        who[k] = who[k - 1];
      }
      near[k] = d;
      who[k] = j;
      found = Math.min(found + 1, reach);
    }
    this.axis.set(0, 1, 0).applyQuaternion(this.quat[i]);
    let open = 1;
    for (let k = 0; k < reach; k++) {
      const t = (i * reach + k) * 4;
      if (k >= found) {
        data[t + 3] = 0;
        continue;
      }
      const j = who[k];
      const x = shown[j * 3];
      const y = shown[j * 3 + 1];
      const z = shown[j * 3 + 2];
      // Far ones shrink away, so nothing pops when the list changes
      const r = radius[j] * 0.95 * clamp((2 - near[k]) / 0.6);
      data[t] = x;
      data[t + 1] = y;
      data[t + 2] = z;
      data[t + 3] = r;
      const px = x - shown[o] - this.axis.x * radius[i] * 0.8;
      const py = y - shown[o + 1] - this.axis.y * radius[i] * 0.8;
      const pz = z - shown[o + 2] - this.axis.z * radius[i] * 0.8;
      const d2 = px * px + py * py + pz * pz;
      const facing =
        (px * this.axis.x + py * this.axis.y + pz * this.axis.z) / Math.sqrt(d2);
      open *= 1 - Math.max(0, facing * 0.8 + 0.2) * Math.min(1, (r * r) / d2);
    }
    return open;
  }

  dispose() {
    this.neighbours.dispose();
    this.fruit.dispose();
    for (const mesh of this.buttons) mesh.dispose();
  }
}

const WHITE = new THREE.Color("#ffffff");
