import * as THREE from "three";
import { clamp, mapRange, mulberry32, smoothstep } from "@/lib/math";
import type { Assets } from "../assets";
import type { LightUniforms } from "../lighting";
import { placeGlsl, relightGlsl } from "../materials/relight";

/** Height of the twig's end, where the flower hangs from */
const STEM_END = 0.77;
/** Bloom at which there is a bud, an open flower, and only its cup */
const [BUD, OPEN, GONE] = [0.25, 1, 2];
/** Parts that open, wither and fall together. 0 to 4 are petals, 7 is the cup. */
const [CROWN, SIDE, PARTS] = [5, 6, 8];
/** The bone of a petal that shows best how far it has opened */
const MIDDLE = 3;

const [X, Y, Z] = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, 0, 1),
];

/** Smooth step from 0 at a to 1 at b. */
const ease = (v: number, a: number, b: number) => smoothstep(mapRange(v, a, b));

const vertexGlsl = /* glsl */ `
attribute vec3 _push, _tilt, _look;
uniform vec2 uParts[${PARTS}];
varying vec2 vUv, vPart, vLook;
varying vec3 vWorld;
varying mat3 vTurn;
${placeGlsl}

/** Rotation about r, by its length. */
mat3 rotation(vec3 r) {
  float angle = length(r);
  vec3 k = r / max(angle, 1e-4);
  mat3 cross = mat3(0., k.z, -k.y, -k.z, 0., k.x, k.y, -k.x, 0.);
  return mat3(1.) + sin(angle) * cross + (1. - cos(angle)) * cross * cross;
}

void main() {
  vUv = uv;
  vLook = _look.xy;
  vPart = uParts[int(_look.z * ${PARTS}. + .5)];
  // Bones only fold a petal. This wraps it around the bud. See web_mesh in blossom.py
  vWorld = place(position + _push * .12 * vPart.x, vTurn);
  vTurn = vTurn * rotation(_tilt * PI * vPart.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;

const fragmentGlsl = /* glsl */ `
varying vec2 vUv, vPart, vLook;
varying vec3 vWorld;
varying mat3 vTurn;
uniform sampler2D uLight, uPacked, uDirection, uNormal;
uniform float uYoung;
${relightGlsl}
void main() {
  vec3 base = mix(texture(uLight, vUv).rgb, texture(uPacked, vUv).rgb, vPart.x);
  base *= mix(vec3(1.), vec3(.62, .78, .34), uYoung);
  base = mix(base, dot(base, vec3(.3, .5, .2)) * vec3(.72, .46, .2), vPart.y);
  vec3 m = vTurn * (texture(uDirection, vUv).xyz * 2. - 1.);
  vec3 n = normalize(vTurn * (texture(uNormal, vUv).xyz * 2. - 1.));
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 color = base * softLight(m) * mix(1.1, 1.6, vLook.y);
  color += gloss(n, v, vLook.x, .035) * glossShadow(n, v, m) * (1. - .7 * vPart.y);
  gl_FragColor = vec4(color, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = dither(gl_FragColor.rgb);
}`;

/** How a part falls. Times are in bloom, angles in radians. */
type Fall = {
  from: number;
  lasts: number;
  /** Where it goes if it hangs from the very top or bottom: -1 left, 1 right */
  side: number;
  /** How far it rocks from side to side, and where in that it starts */
  sway: number;
  phase: number;
  /** How far it tips over towards the visitor, and turns about the vertical */
  tip: number;
  spin: number;
};

const PETAL_FALLS: Fall[] = [
  { from: 1.34, lasts: 0.4, side: 1, sway: 0.24, phase: 0.4, tip: 1.3, spin: -1.5 },
  { from: 1.1, lasts: 0.4, side: -1, sway: 0.3, phase: 2.6, tip: 1.6, spin: 1.9 },
  { from: 1.18, lasts: 0.38, side: -1, sway: 0.22, phase: 1.2, tip: 1.1, spin: -2.2 },
  { from: 1.02, lasts: 0.42, side: 1, sway: 0.28, phase: 3.9, tip: 1.5, spin: 1.3 },
  { from: 1.27, lasts: 0.38, side: 1, sway: 0.26, phase: 5.2, tip: 1.2, spin: 2.4 },
];

/** A row of bones: one petal, stamen or side bud, or the style. */
class Chain {
  private rest: THREE.Quaternion[];
  private keys: (THREE.Interpolant | undefined)[];
  /** The axis of each bone to curl about, in its own space */
  private axes: THREE.Vector3[];
  readonly root = new THREE.Vector3();
  readonly middle = new THREE.Vector3();
  /** Level direction away from the flower's stalk */
  readonly outward = new THREE.Vector3();

  constructor(
    private bones: THREE.Bone[],
    clip: THREE.AnimationClip,
    curlTo?: THREE.Vector3,
  ) {
    this.root.copy(bones[0].position);
    this.middle.setFromMatrixPosition(bones[bones.length >> 1].matrixWorld);
    this.outward.copy(this.middle).setY(0).normalize();
    this.rest = bones.map((bone) => bone.quaternion.clone());
    this.keys = bones.map((bone) => {
      const track = clip.tracks.find(({ name }) => name === `${bone.name}.quaternion`);
      return track && new THREE.QuaternionLinearInterpolant(track.times, track.values, 4);
    });
    const towards = curlTo ?? this.outward.clone().negate();
    this.axes = bones.map((bone) => {
      const turn = new THREE.Quaternion().setFromRotationMatrix(bone.matrixWorld);
      const axis = Y.clone().applyQuaternion(turn).cross(towards).normalize();
      return axis.applyQuaternion(turn.invert());
    });
  }

  private key(bone: number, t: number, out: THREE.Quaternion) {
    const key = this.keys[bone];
    return key ? out.fromArray(Array.from(key.evaluate(t))) : out.copy(this.rest[bone]);
  }

  /** Bones as the clip has them at time t, each curled a little further. */
  pose(t: number, curl: (bone: number) => number) {
    this.bones[0].position.copy(this.root);
    this.bones.forEach((bone, i) => {
      this.key(i, t, bone.quaternion);
      bone.quaternion.multiply(spare.setFromAxisAngle(this.axes[i], curl(i)));
    });
  }

  /** Which way a bone points at time t. */
  aim(bone: number, t: number) {
    const aim = new THREE.Quaternion();
    for (let i = 0; i <= bone; i++) aim.multiply(this.key(i, t, spare));
    return aim;
  }

  /** Takes the whole chain away: turned about its middle, then shifted. */
  carry(shift: THREE.Vector3, turn: THREE.Quaternion) {
    const { position, quaternion } = this.bones[0];
    position.sub(this.middle).applyQuaternion(turn).add(this.middle).add(shift);
    quaternion.premultiply(turn);
  }

  set size(size: number) {
    this.bones[0].scale.setScalar(size);
  }
}

const spare = new THREE.Quaternion();

/**
 * The kinnow flower. A bud grows at the end of the twig and opens, then petals,
 * stamens and style drop until only the green cup is left for the fruit.
 */
export class Blossom {
  readonly object = new THREE.Group();
  private grown = new THREE.Group();
  private flower: THREE.Mesh;
  private petals: Chain[];
  private stamens: Chain[];
  private style: Chain;
  private buds: Chain[];
  private falls: Map<Chain, Fall>;
  private closed: { open: THREE.Quaternion; angle: number }[];
  /** Per part: how closed it is, and how withered */
  private parts = Array.from({ length: PARTS }, () => new THREE.Vector2());
  private young = { value: 1 };
  /** How the visitor sees the flower: its rotation and size in the world */
  private seen = { turn: new THREE.Quaternion(), size: new THREE.Vector3() };

  static async load(assets: Assets, lights: LightUniforms) {
    const [model, baked, packed] = await Promise.all([
      assets.model("blossom"),
      assets.baked("blossom"),
      assets.texture("blossom-packed", true),
    ]);
    return new Blossom(model, lights, { ...baked, packed });
  }

  private constructor(
    { scene, meshes, animations: [clip] }: Awaited<ReturnType<Assets["model"]>>,
    lights: LightUniforms,
    maps: Record<"light" | "direction" | "normal" | "packed", THREE.Texture>,
  ) {
    const uniforms = {
      ...lights,
      uLight: { value: maps.light },
      uPacked: { value: maps.packed },
      uDirection: { value: maps.direction },
      uNormal: { value: maps.normal },
      uParts: { value: this.parts },
      uYoung: this.young,
    };
    for (const mesh of Object.values(meshes)) {
      mesh.material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: vertexGlsl,
        fragmentShader: fragmentGlsl,
      });
      // Bones carry it far outside of its bounds at rest
      mesh.frustumCulled = false;
    }
    this.flower = meshes.Flower;
    this.grown.add(scene);
    this.object.add(this.grown);

    const rows = new Map<string, THREE.Bone[]>();
    scene.traverse((o) => {
      if (!(o instanceof THREE.Bone)) return;
      const name = o.name.slice(0, -2);
      rows.set(name, [...(rows.get(name) ?? []), o]);
    });
    const chains = (kind: string, curlTo?: THREE.Vector3) =>
      [...rows]
        .filter(([name]) => name.startsWith(kind))
        .map(([, bones]) => new Chain(bones, clip, curlTo));
    this.petals = chains("Petal", Y.clone().negate());
    this.stamens = chains("Stamen");
    this.buds = chains("Bud");
    [this.style] = chains("Style", X);
    this.closed = this.petals.map((petal) => {
      const open = petal.aim(MIDDLE, clip.duration);
      return { open, angle: open.angleTo(petal.aim(MIDDLE, 0)) };
    });

    const random = mulberry32(5);
    const loose = (from: number, lasts: number): Fall => ({
      from,
      lasts,
      side: random() < 0.5 ? -1 : 1,
      sway: 0.04 + random() * 0.08,
      phase: random() * 6,
      tip: random() * 2 - 1,
      spin: random() * 4 - 2,
    });
    this.falls = new Map([
      ...this.petals.map((petal, i) => [petal, PETAL_FALLS[i]] as const),
      ...this.stamens.map(
        (stamen) => [stamen, loose(1.5 + random() * 0.26, 0.2)] as const,
      ),
      ...this.buds.map((bud, i) => [bud, loose(1.42 + i * 0.12, 0.3)] as const),
      [this.style, loose(1.78, 0.2)] as const,
    ]);
    this.update(0, 0);
  }

  /** How large the whole flower is, 0 to 1. It grows from the end of the twig. */
  get growth() {
    return this.grown.scale.x;
  }

  /**
   * bloom: 0 nothing, 0.25 a bud, 1 open, 2 only the cup is left.
   * time: seconds, for a slight breeze.
   */
  update(bloom: number, time: number) {
    const b = clamp(bloom, 0, GONE);
    const growth = 0.84 * ease(b, 0, BUD) + 0.16 * ease(b, BUD * 0.7, 0.55);
    this.grown.visible = growth > 0;
    this.grown.scale.setScalar(growth);
    this.grown.position.y = STEM_END * (1 - growth);
    this.young.value = 1 - ease(b, 0.05, 0.36);
    this.flower.visible = b < GONE;
    if (!this.flower.visible) return;

    this.grown.updateWorldMatrix(true, false);
    this.grown.matrixWorld.decompose(spot, this.seen.turn, this.seen.size);

    const t = mapRange(b, BUD, OPEN);
    let closed = 0;
    this.petals.forEach((petal, i) => {
      const { open, angle } = this.closed[i];
      const left = petal.aim(MIDDLE, t).angleTo(open) / angle;
      closed += left / this.petals.length;
      const { from, lasts, phase } = PETAL_FALLS[i];
      this.parts[i].set(left, 0.12 * ease(b, from - 0.06, from + 0.2));
      const gone = mapRange(b, from, from + lasts);
      petal.pose(
        t,
        (bone) =>
          Math.sin(time * 1.2 + i * 1.9 - bone * 0.5) * 0.005 * (1 - left) +
          (0.03 + Math.sin(phase + gone * 11 - bone * 0.5) * 0.045) * ease(gone, 0, 0.35),
      );
    });

    const dry = ease(b, 1.3, 1.62);
    this.parts[CROWN].set(closed, dry);
    this.stamens.forEach((stamen, i) =>
      stamen.pose(
        t,
        (bone) =>
          Math.sin(time * 1.7 + i * 2.4 - bone) * 0.006 +
          dry * (0.2 + 0.22 * Math.sin(i * 7.3 + bone) ** 2),
      ),
    );
    this.style.pose(t, () => dry * 0.12);

    const shrunk = ease(b, 1.25, 1.6);
    this.parts[SIDE].set(0, shrunk * 0.8);
    this.buds.forEach((bud, i) =>
      bud.pose(t, (bone) => Math.sin(time * 0.9 + i * 2) * 0.008 + shrunk * 0.1 * bone),
    );
    for (const [chain, fall] of this.falls)
      this.drop(chain, fall, b, this.buds.includes(chain) ? 1 - 0.3 * shrunk : 1);
  }

  /** Lets go of its place, then rocks, tips over and turns on its way down. */
  private drop(chain: Chain, fall: Fall, bloom: number, size: number) {
    const gone = mapRange(bloom, fall.from, fall.from + fall.lasts);
    chain.size = gone < 1 ? size : 0;
    if (gone <= 0 || gone >= 1) return;
    const { turn, size: scale } = this.seen;
    const place = spot.copy(chain.outward).applyQuaternion(turn);
    const side = clamp(place.x * 2.5 + fall.side * 0.9, -1, 1);
    const high = Math.max(0, place.y);
    const free = mapRange(gone, 0.1, 1);
    const rock = Math.sin(fall.phase + free * 9) * ease(free, 0, 0.35);

    // First its joint gives way and it swings down about its foot
    const swing = new THREE.Quaternion()
      .setFromAxisAngle(Z, -side * (0.3 + 0.8 * high) * ease(gone, 0, 0.34))
      .multiply(spare.setFromAxisAngle(X, 0.35 * high * ease(gone, 0, 0.3)));
    const toWorld = (q: THREE.Quaternion) =>
      q.premultiply(spare.copy(turn).invert()).multiply(turn);
    toWorld(swing);
    const foot = new THREE.Vector3().subVectors(chain.root, chain.middle);
    const shift = foot.clone().sub(foot.applyQuaternion(swing));

    // Then it is on its own. The way down is long enough to leave any view
    const over = fall.tip * (1 - 2 * ease(-place.y, 0, 0.6)) * ease(free, 0.02, 0.6);
    const tumble = new THREE.Quaternion()
      .setFromAxisAngle(Y, fall.spin * free * ease(free, 0, 0.5))
      .multiply(spare.setFromAxisAngle(Z, side * 0.2 * free + rock * fall.sway * 1.6))
      .multiply(spare.setFromAxisAngle(X, over));
    const path = new THREE.Vector3(
      side * (0.3 + 0.35 * high) * ease(free, 0, 0.7) + rock * fall.sway,
      0,
      (0.2 + 0.35 * high) * ease(free, 0, 0.35),
    ).multiplyScalar(scale.x);
    path.y = (-(3.8 + 1.4 * scale.x) * free * free * 1.5) / (free + 0.5);
    path.applyQuaternion(spare.copy(turn).invert()).divideScalar(scale.x);
    chain.carry(shift.add(path), toWorld(tumble).multiply(swing));
  }
}

const spot = new THREE.Vector3();
