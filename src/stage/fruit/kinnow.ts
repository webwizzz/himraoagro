import * as THREE from "three";
import { clamp, damp, lerp, smoothstep } from "@/lib/math";
import type { LightUniforms } from "../lighting";
import { createRelitMaterial, type RelitOptions } from "../materials/relight";
import { createSkinMaterial, type SkinMaps } from "../materials/skin";
import type { StageNumbers } from "../state";
import type { Blossom } from "./blossom";
import { Leaves } from "./leaves";
import type { Peel } from "./peel";
import type { Segments } from "./segments";

/** Height of the stem's end above the middle of a full grown fruit */
const STEM_END = 0.77;
/** Size of the green dot inside a flower, and the height of its top on the flower's stalk */
const OVARY = 0.13;
const OVARY_TOP = 0.23;
/** Size at which the fruit has taken up the stalk and sits right at the twig */
const SEATED = 0.55;

/** What the closed fruit is made of. The pile shares it. */
export type FruitParts = {
  fruit: Record<string, THREE.BufferGeometry>;
  twig: Record<string, THREE.BufferGeometry>;
  skin: Required<SkinMaps>;
  green: RelitOptions;
};

/** One kinnow through its whole life: flower, green fruit, ripe, opened. */
export class Kinnow {
  readonly group = new THREE.Group();
  /** Turns about the middle of whatever the fruit is right now */
  private middle = new THREE.Group();
  /** Grows from the end of the stem */
  private body = new THREE.Group();
  private skin: THREE.ShaderMaterial;
  private whole: THREE.Mesh;
  private button = new THREE.Group();
  private twig: THREE.Mesh;
  private leaves = new Leaves();
  private flower?: Blossom;
  private inside?: { peel: Peel; segments: Segments };
  /** Eases late models in, so nothing pops when they arrive mid-scroll */
  private arrived = { flower: 0, inside: 0 };
  /** What the juice sees of it: balls to flow around and mirror */
  readonly standing = {
    balls: Array.from({ length: 10 }, () => new THREE.Vector4()),
    color: new THREE.Color(),
  };

  constructor(lights: LightUniforms, parts: FruitParts) {
    this.skin = createSkinMaterial(lights, parts.skin);
    this.whole = new THREE.Mesh(parts.fruit.Fruit, this.skin);
    const green = createRelitMaterial(lights, parts.green);
    this.button.add(
      new THREE.Mesh(parts.twig.Calyx, green),
      new THREE.Mesh(parts.twig.Stub, green),
    );
    this.twig = new THREE.Mesh(
      parts.twig.Twig,
      createRelitMaterial(lights, { ...parts.green, bend: this.leaves.bend }),
    );
    this.body.add(this.whole, this.button);
    this.middle.add(this.body, this.twig);
    this.group.add(this.middle);
  }

  addFlower(flower: Blossom) {
    this.flower = flower;
    this.middle.add(flower.object);
  }

  addInside(peel: Peel, segments: Segments) {
    this.inside = { peel, segments };
    peel.carry(this.button.clone());
    this.body.add(peel.object, segments.object);
  }

  update(
    state: StageNumbers,
    view: { unit: number; half: THREE.Vector2; time: number },
    dt: number,
  ) {
    this.group.visible = state.scale > 0.004;
    for (const ball of this.standing.balls) ball.w = 0;
    if (!this.group.visible) return;

    const { unit, half, time } = view;
    this.group.scale.setScalar(state.scale * unit);
    this.group.position.set(
      state.x * half.x,
      state.y * half.y + Math.sin(time * 0.7) * 0.02 * unit,
      0,
    );
    this.group.rotation.set(
      state.rotX + Math.sin(time * 0.43) * 0.03,
      state.rotY + Math.sin(time * 0.37) * 0.13,
      state.rotZ + Math.sin(time * 0.31) * 0.025,
    );
    this.leaves.update(this.group.quaternion, time, dt);
    this.grow(state, time, dt);
    this.open(state, time, dt);

    const { balls } = this.standing;
    const size = state.grow * state.scale * unit;
    if (this.whole.visible) {
      const { x, y } = this.group.position;
      balls[0].set(x, y, 0, 0.93 * size);
    } else {
      // Where the segments were a frame ago, which nobody can tell in the waves
      this.inside?.segments.object.children.slice(0, balls.length).forEach((part, i) => {
        const { elements } = part.matrixWorld;
        balls[i].set(elements[12], elements[13], elements[14], 0.38 * size);
      });
    }
    this.standing.color.lerpColors(GREEN, ORANGE, state.ripe);
  }

  /**
   * From nothing to full size. While there is a flower the fruit is the dot in
   * its cup. Then it swells, and takes up the flower's stalk on its way.
   */
  private grow({ grow, ripe, bloom }: StageNumbers, time: number, dt: number) {
    const taken = smoothstep(clamp((grow - OVARY) / (SEATED - OVARY)));
    const out = this.hang(taken < 1 ? bloom : 0, 1 - taken, time, dt);
    const size = Math.max(grow, OVARY * out);
    const centre = lerp(STEM_END, OVARY_TOP, out * (1 - taken)) - STEM_END * size;
    this.body.visible = size > 0.003;
    this.body.scale.setScalar(Math.max(size, 0.003));
    this.body.position.y = centre;
    this.middle.position.y = -centre;
    this.skin.uniforms.uRipe.value = ripe;

    // Its button comes out of the flower's cup, and hardly grows later
    const shows = smoothstep(clamp((size - OVARY * out) / 0.22));
    const button = (lerp(size, 1, 0.55) * shows) / this.body.scale.x;
    this.button.scale.setScalar(Math.max(button, 0.001));
    this.button.position.y = STEM_END * (1 - button);
  }

  /** Hangs the flower from the twig. Returns how far out it is, 0 to 1. */
  private hang(bloom: number, stalk: number, time: number, dt: number) {
    const { flower, arrived } = this;
    if (!flower) return 0;
    arrived.flower = Math.min(1, arrived.flower + dt / 0.9);
    flower.object.visible = bloom > 0;
    if (!flower.object.visible) return 0;
    flower.update(bloom, time);
    const eased = smoothstep(arrived.flower);
    // The cup draws in a little before the fruit's own button covers it
    const wide = eased * lerp(0.62, 1, smoothstep(clamp(stalk * 2)));
    const long = eased * Math.max(stalk, 0.02);
    flower.object.scale.set(wide, long, wide);
    flower.object.position.y = STEM_END * (1 - long);
    return flower.growth * eased;
  }

  private open(state: StageNumbers, time: number, dt: number) {
    const lift = 1 - state.leaves;
    this.twig.visible = lift < 0.999;
    this.twig.position.y = lift * lift * 3.6;
    this.twig.rotation.set(0, lift * 1.4, lift * -0.5);
    this.skin.uniforms.uShaded.value =
      smoothstep(clamp(1 - lift * 2.5)) * smoothstep(clamp(state.grow * 2 - 1));

    const { inside } = this;
    if (!inside) return;
    const { arrived } = this;
    arrived.inside = Math.min(
      1,
      arrived.inside + damp(2.2, dt) * (1.02 - arrived.inside),
    );
    const open = state.open * arrived.inside;
    const opened = open > 0.0005;
    this.whole.visible = this.button.visible = !opened;
    inside.peel.object.visible = inside.segments.object.visible = opened;
    if (!opened) return;
    inside.peel.open(open);
    inside.segments.update(state.explode * arrived.inside, time);
  }
}

const GREEN = new THREE.Color("#3d5a1c");
const ORANGE = new THREE.Color("#c85a08");
