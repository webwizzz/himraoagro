import * as THREE from "three";
import { mulberry32 } from "@/lib/math";
import type { Assets } from "../assets";

const GROUND = -1.9;
const ROWS = [1.7, 5.1, 8.5];
const GAP = 2.5;
const FIRST = 1.5;
/** Every other row stands this much further back, so no two trees face each other. */
const STAGGER = 0.9;

/** Where blender/scenes/orchard.py put each tree in the sheet: x, y, width, height. */
const SHEET = [2880, 3114];
const CELLS = [
  [0, 0, 1440, 1730],
  [1440, 0, 1440, 1730],
  [0, 1730, 1152, 1384],
  [1152, 1730, 1152, 1384],
];
/** Which tree follows which down a row, right and left of the path. */
const ORDER = [
  [0, 2, 1, 3],
  [1, 3, 0, 2],
];

/** The winter fog with the low sun inside it, for every shader in the orchard. */
const airGlsl = /* glsl */ `
uniform vec3 uPage;
uniform float uAmount;
uniform float uTime;

const vec3 SUN_COLOR = vec3(1., .967, .895);

/** How much of the sun's patch covers a direction. Fades to exactly nothing. */
float haze(vec3 dir) {
  vec2 away = (dir.xy / -dir.z - vec2(.07, .1)) / vec2(.42, .3);
  float r = dot(away, away);
  float wide = max(0., 1. - r), core = max(0., 1. - r * 9.);
  return uAmount * (.62 * wide * wide * wide + .26 * core * core);
}

/** Colour of the fog in linear light. It has to match the page behind the canvas
    exactly, so it is mixed the way the browser blends, on encoded colours. */
vec3 air(vec3 dir) {
  return pow((mix(uPage, SUN_COLOR, haze(dir)) + .055) / 1.055, vec3(2.4));
}

/** What is left of a colour after the fog between it and the eye. */
float clearness(vec3 world, float density) {
  float far = distance(world, cameraPosition) - 9.8 * sqrt(uAmount);
  far = .5 * (far + sqrt(far * far + 1.));
  float low = exp(-max(world.y + 1.9, 0.) / .7);
  float drift = sin(world.x * .55 + uTime * .11) * sin(world.z * .4 - uTime * .07 + world.x * .2);
  float thick = density * (.18 + .03 * low) * (1. + .2 * drift);
  return exp(-far * thick / max(uAmount, 1e-3));
}
`;

/** Less than one step of noise, so slow gradients do not turn into rings. */
const grainGlsl = /* glsl */ `
float grain() {
  return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
}
`;

const treeVertex = /* glsl */ `
attribute vec4 aCell;
attribute vec4 aPlace;
attribute vec2 aLook;
uniform sampler2D uData;
varying vec2 vUv;
varying vec4 vAir;
varying vec2 vLight;
${airGlsl}

// The camera the trees were rendered with, see blender/scenes/orchard.py
const float EYE = 1.9, REACH = 8.5, DEEP = 2.8;
const vec4 FRAME = vec4(-1.353, -.25, 1.353, 3.);

void main() {
  float mirror = aLook.x, turn = aPlace.z, scale = aPlace.w;
  vec3 foot = (modelMatrix * vec4(aPlace.x, 0., aPlace.y, 1.)).xyz;
  if (clearness(foot + vec3(0., 2., 0.), 1.) < .004) {
    gl_Position = vec4(0., 0., 2., 1.);
    return;
  }
  vUv = aCell.xy + vec2(uv.x, 1. - uv.y) * aCell.zw;

  // Push each point out to where Blender saw it
  float away = 1. + (.5 - textureLod(uData, vUv, 1.).r) * DEEP / REACH;
  vec3 p = vec3(mix(FRAME.xy, FRAME.zw, uv), 0.) - vec3(0., EYE, REACH);
  p = p * away + vec3(0., EYE, REACH);
  p *= vec3(mirror, 1., 1.) * scale;

  // Hardly any wind: the whole crown leans a little, shoots stir on their own
  float t = uTime + aPlace.x * 1.7 + aPlace.y * .6;
  float free = smoothstep(.2, 2.6, p.y) * (.35 + .65 * smoothstep(.2, 1.1, length(p.xz)));
  float gust = .65 + .35 * sin(t * .23);
  p.x += p.y * p.y * .0022 * (sin(t * .61) + .5 * sin(t * 1.07 + 1.));
  p += free * gust * vec3(
    .007 * sin(t * 1.13 + p.y * 4. + p.z * 3.) + .004 * sin(t * 2.3 + p.y * 15. + p.x * 9.),
    .005 * sin(t * .97 + p.x * 5. - p.z * 2.) + .004 * sin(t * 1.9 + p.x * 16. - p.y * 8.),
    0.
  );

  float c = cos(turn), s = sin(turn);
  vec3 world = foot + vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  vec3 dir = normalize(world - cameraPosition);
  vAir = vec4(air(dir), clearness(world, 1.));
  vLight = vec2(aLook.y, haze(dir));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}
`;

const treeFragment = /* glsl */ `
uniform sampler2D uTrees, uData;
varying vec2 vUv;
varying vec4 vAir;
varying vec2 vLight;
${grainGlsl}
void main() {
  vec4 tree = texture(uTrees, vUv);
  // Leaves between the eye and the sun glow
  float sun = texture(uData, vUv).b;
  float glow = 1.3 * vLight.y * sun * sun / (dot(tree.rgb, vec3(.33)) + .02);
  gl_FragColor = vec4(mix(vAir.rgb, tree.rgb * (vLight.x + glow), vAir.a), 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb + grain(), 1.) * tree.a;
}
`;

const plainVertex = /* glsl */ `
varying vec3 vWorld;
varying vec2 vPlace;
void main() {
  vPlace = position.xz;
  vWorld = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}
`;

const skyFragment = /* glsl */ `
varying vec3 vWorld;
${airGlsl}${grainGlsl}
void main() {
  vec3 dir = normalize(vWorld - cameraPosition);
  if (haze(dir) <= 0.) discard;
  gl_FragColor = vec4(air(dir), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += grain();
}
`;

const groundFragment = /* glsl */ `
uniform sampler2D uGround;
varying vec3 vWorld;
varying vec2 vPlace;
${airGlsl}${grainGlsl}
void main() {
  // One alley from trunk to trunk. Its neighbours are mirrored and moved along.
  vec2 at = vec2(vPlace.x / 3.4 + .5, vPlace.y / 20.);
  vec2 dx = dFdx(at), dy = dFdy(at);
  at.y += floor(at.x) * .375;
  vec3 color = textureGrad(uGround, at, dx, dy).rgb;
  vec3 dir = normalize(vWorld - cameraPosition);
  gl_FragColor = vec4(mix(air(dir), color, clearness(vWorld, .6)), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb += grain();
}
`;

/** Every tree as instance data, farthest first, so they blend in the right order. */
function plant(rows: number, deep: number) {
  const random = mulberry32(12);
  const trees = [];
  for (let k = 0; k < deep; k++) {
    for (let r = 0; r < rows; r++) {
      for (const [i, side] of [1, -1].entries()) {
        const back = (r + i) % 2 ? 0 : STAGGER;
        const x = side * ROWS[r] + (random() - 0.5) * 0.2;
        const z = FIRST - k * GAP - back + (random() - 0.5) * 0.3;
        // Each card faces the spot on the walk where it is seen best
        const turn = Math.atan2(x, Math.max(8.5 - z, Math.abs(x) / 0.36));
        const [u, v, w, h] = CELLS[ORDER[i][(k + r) % 4]];
        trees.push({
          z,
          cell: [u / SHEET[0], v / SHEET[1], w / SHEET[0], h / SHEET[1]],
          place: [x, z, turn, 0.93 + random() * 0.14],
          look: [side, 0.92 + random() * 0.16],
        });
      }
    }
  }
  return trees.sort((a, b) => a.z - b.z);
}

/** Rows of kinnow trees fading into winter fog. */
export class Orchard {
  readonly group = new THREE.Group();
  private walking = new THREE.Group();
  private uniforms = {
    uPage: { value: new THREE.Color() },
    uAmount: { value: 1 },
    uTime: { value: 0 },
  };

  static async load(assets: Assets, detail: "high" | "low") {
    const [sheet, data, soil] = await Promise.all([
      assets.texture("orchard-trees-cutout", true),
      assets.texture("orchard-trees-depth"),
      assets.texture("orchard-ground-tile", true),
    ]);
    soil.wrapS = THREE.MirroredRepeatWrapping;
    soil.wrapT = THREE.RepeatWrapping;
    return new Orchard(sheet, data, soil, detail);
  }

  private constructor(
    sheet: THREE.Texture,
    data: THREE.Texture,
    soil: THREE.Texture,
    detail: "high" | "low",
  ) {
    const high = detail === "high";
    const layer = (
      geometry: THREE.BufferGeometry,
      vertexShader: string,
      fragmentShader: string,
      maps: Record<string, THREE.IUniform> = {},
    ) => {
      const material = new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, ...maps },
        vertexShader,
        fragmentShader,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      return mesh;
    };

    // The sun's patch of light, far behind everything
    const sky = layer(
      new THREE.PlaneGeometry(60, 43).translate(4.9, 7, -58),
      plainVertex,
      skyFragment,
    );
    const ground = layer(
      new THREE.PlaneGeometry(60, 50).rotateX(-Math.PI / 2).translate(0, 0, -18),
      plainVertex,
      groundFragment,
      { uGround: { value: soil } },
    );
    const card = new THREE.PlaneGeometry(1, 1, high ? 44 : 32, high ? 53 : 38);
    const crowns = new THREE.InstancedBufferGeometry();
    crowns.index = card.index;
    crowns.setAttribute("position", card.attributes.position);
    crowns.setAttribute("uv", card.attributes.uv);
    const planted = plant(high ? 3 : 2, 9);
    const attribute = (name: string, size: number, values: number[]) =>
      crowns.setAttribute(
        name,
        new THREE.InstancedBufferAttribute(new Float32Array(values), size),
      );
    attribute(
      "aCell",
      4,
      planted.flatMap((tree) => tree.cell),
    );
    attribute(
      "aPlace",
      4,
      planted.flatMap((tree) => tree.place),
    );
    attribute(
      "aLook",
      2,
      planted.flatMap((tree) => tree.look),
    );
    const trees = layer(crowns, treeVertex, treeFragment, {
      uTrees: { value: sheet },
      uData: { value: data },
    });
    [sky, ground, trees].forEach((mesh, i) => (mesh.renderOrder = i - 3));
    this.walking.add(ground, trees);
    this.walking.position.y = GROUND;
    this.group.add(sky, this.walking);
  }

  /**
   * amount: 1 is fully there, towards 0 the fog closes in. walk: distance walked
   * down the row. page: colour of the page behind the canvas, in linear light.
   */
  update(view: { amount: number; walk: number; time: number; page: THREE.Color }) {
    this.group.visible = view.amount > 0;
    if (!this.group.visible) return;
    this.uniforms.uAmount.value = view.amount;
    this.uniforms.uTime.value = view.time;
    this.uniforms.uPage.value.copy(view.page).convertLinearToSRGB();
    this.walking.position.z = view.walk;
  }
}
