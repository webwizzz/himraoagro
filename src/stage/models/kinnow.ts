import * as THREE from "three";
import { clamp, smoothstep } from "@/lib/math";
import { createPeelDepthMaterial, createRindMaterial } from "../materials/rind";
import { createPulpMaterial } from "../materials/pulp";
import type { StageNumbers } from "../state";
import { createLeafGeometry, createLeafMaterial, createPetalGeometry } from "./foliage";
import { createPeelGeometry } from "./peel";
import { createSegmentGeometry, SEGMENTS } from "./segments";
import { createFruitGeometry, OBLATE } from "./shape";

/** The hero fruit: peel, segments, stem and leaves, and the flower it came from. */
export class Kinnow {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  /** Uncut rind, shown while closed so no petal seams can catch the light */
  private whole: THREE.Mesh;
  private peel: THREE.Mesh;
  private segments: THREE.Mesh[] = [];
  private cap = new THREE.Group();
  private flower = new THREE.Group();
  private petals: THREE.Mesh[] = [];
  private uniforms;

  constructor(pores: THREE.Texture, detail: "high" | "low") {
    this.uniforms = {
      uRipe: { value: 1 },
      uOpen: { value: 0 },
      uPores: { value: pores },
    };
    const high = detail === "high";

    this.whole = new THREE.Mesh(
      createFruitGeometry(high ? 128 : 80, high ? 88 : 56),
      createRindMaterial(this.uniforms),
    );
    this.whole.castShadow = true;
    this.body.add(this.whole);

    this.peel = new THREE.Mesh(
      createPeelGeometry(high ? 80 : 52, high ? 14 : 9),
      createRindMaterial(this.uniforms, { bend: true }),
    );
    this.peel.customDepthMaterial = createPeelDepthMaterial(this.uniforms);
    this.peel.castShadow = this.peel.receiveShadow = true;
    this.peel.frustumCulled = false;
    this.body.add(this.peel);

    const segment = createSegmentGeometry(high ? 40 : 28, high ? 36 : 24);
    const pulp = createPulpMaterial();
    for (let i = 0; i < SEGMENTS; i++) {
      const mesh = new THREE.Mesh(segment, pulp);
      mesh.castShadow = mesh.receiveShadow = true;
      this.segments.push(mesh);
      this.body.add(mesh);
    }

    this.buildCap();
    this.buildFlower();
    this.body.scale.y = OBLATE;
    this.group.add(this.body);
  }

  private buildCap() {
    const wood = new THREE.MeshStandardMaterial({ color: "#4d5a26", roughness: 0.8 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.34, 10), wood);
    stem.position.y = 1.0;
    stem.rotation.z = -0.16;
    const calyx = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 0.05, 5), wood);
    calyx.position.y = 0.885;
    this.cap.add(stem, calyx);

    const leaf = createLeafGeometry();
    const material = createLeafMaterial();
    const place = (az: number, tilt: number, size: number) => {
      const arm = new THREE.Group();
      const mesh = new THREE.Mesh(leaf, material);
      mesh.rotation.x = tilt;
      mesh.scale.setScalar(size);
      mesh.castShadow = true;
      arm.rotation.y = az;
      arm.position.y = 1.06;
      arm.add(mesh);
      this.cap.add(arm);
    };
    place(1.05, 1.12, 0.92);
    place(-1.35, 0.92, 0.72);
    this.body.add(this.cap);
  }

  private buildFlower() {
    const geometry = createPetalGeometry();
    const material = new THREE.MeshPhysicalMaterial({
      color: "#fffaf0",
      roughness: 0.6,
      // Thin petals pass light, so the shaded side never goes grey
      emissive: new THREE.Color("#fff4e2"),
      emissiveIntensity: 0.32,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 5; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i / 5) * Math.PI * 2;
      const mesh = new THREE.Mesh(geometry, material);
      arm.add(mesh);
      this.petals.push(mesh);
      this.flower.add(arm);
    }
    const filament = new THREE.CylinderGeometry(0.035, 0.05, 1, 6).translate(0, -0.5, 0);
    const anther = new THREE.SphereGeometry(0.1, 8, 6)
      .scale(1, 1.6, 1)
      .translate(0, -1.02, 0);
    const white = new THREE.MeshStandardMaterial({ color: "#fdf6e3", roughness: 0.7 });
    const yellow = new THREE.MeshStandardMaterial({ color: "#f5b321", roughness: 0.6 });
    for (let i = 0; i < 16; i++) {
      const arm = new THREE.Group();
      const az = (i / 16) * Math.PI * 2;
      arm.add(new THREE.Mesh(filament, white), new THREE.Mesh(anther, yellow));
      arm.position.set(Math.cos(az) * 0.5, -0.05, Math.sin(az) * 0.5);
      arm.rotation.set(Math.sin(az) * -0.28, 0, Math.cos(az) * 0.28);
      arm.scale.setScalar(1.15 + (i % 3) * 0.12);
      this.flower.add(arm);
    }
    this.group.add(this.flower);
  }

  update(
    state: StageNumbers,
    unit: number,
    half: THREE.Vector2,
    time: number,
    spin: number,
  ) {
    const visible = state.scale > 0.004;
    this.group.visible = visible;
    if (!visible) return;

    const size = state.scale * unit;
    this.group.scale.setScalar(size);
    this.group.position.set(
      state.x * half.x,
      state.y * half.y + Math.sin(time * 0.7) * 0.02 * unit,
      0,
    );
    this.group.rotation.set(
      state.rotX + Math.sin(time * 0.43) * 0.03,
      state.rotY + spin,
      state.rotZ + Math.sin(time * 0.31) * 0.025,
    );

    this.uniforms.uRipe.value = state.ripe;
    this.uniforms.uOpen.value = state.open;

    // Stem and leaves lift away before the peel moves.
    const lift = clamp(state.open * 4);
    const attached = state.leaves * (1 - smoothstep(lift));
    this.cap.visible = attached > 0.01;
    this.cap.scale.setScalar(Math.max(attached, 0.001));
    this.cap.position.y = lift * 1.1;
    this.cap.rotation.y = lift * 1.6;

    const showSegments = state.open > 0.004;
    this.whole.visible = !showSegments;
    this.peel.visible = showSegments;
    for (let i = 0; i < this.segments.length; i++) {
      const mesh = this.segments[i];
      mesh.visible = showSegments;
      if (!showSegments) continue;
      const az = ((i + 0.5) / this.segments.length) * Math.PI * 2;
      const breathe = 1 + Math.sin(time * 0.9 + i * 1.7) * 0.03;
      const push = state.explode * breathe;
      const far = 0.62 + (i % 2) * 0.22;
      mesh.position.set(
        Math.cos(az) * push * far,
        push * (0.28 + (i % 3) * 0.13),
        Math.sin(az) * push * far,
      );
      mesh.rotation.set(0, -az, 0);
      mesh.rotateZ(-push * 0.42);
      mesh.rotateY(push * 0.25 * (i % 2 ? 1 : -1));
    }

    // Inside the open flower the fruit is only a small green ovary.
    const bloom = state.bloom;
    const swell = 1 - bloom * 0.6;
    this.body.scale.set(swell, OBLATE * swell, swell);
    this.flower.visible = bloom > 0.01;
    if (this.flower.visible) {
      this.flower.scale.setScalar(0.35 + bloom * 0.85);
      this.petals.forEach((petal, i) => {
        // Closed bud at 0, open star at 1
        petal.rotation.z = (1 - bloom) * -1.2 + Math.sin(time * 0.8 + i) * 0.04;
      });
    }
  }
}
