import * as THREE from "three";
import { clamp, hermite, smoothstep } from "@/lib/math";
import type { Assets } from "../assets";
import type { LightUniforms } from "../lighting";
import { placeGlsl, relightGlsl } from "../materials/relight";

/**
 * Where each segment hangs at explode 1 and how it is turned (a quaternion), in
 * the fruit's frame. Chosen so that from above none hides another, and no two
 * touch at any point on the way.
 */
const BOUQUET = [
  { at: [0.863, 0.252, 0.871], turn: [0.328, -0.774, 0.466, 0.275] },
  { at: [-0.926, 0.203, -0.136], turn: [-0.094, -0.336, 0.61, 0.711] },
  { at: [-0.114, 0.114, 1.427], turn: [-0.444, -0.59, -0.427, 0.522] },
  { at: [-0.778, 0.156, 1.036], turn: [0.341, 0.863, -0.373, -0.021] },
  { at: [-1.299, 0.155, 0.357], turn: [0.519, 0.829, 0.14, -0.155] },
  { at: [-0.776, 0.549, -0.927], turn: [-0.073, 0.944, -0.316, 0.056] },
  { at: [0.178, -0.006, -0.27], turn: [0.727, 0.621, 0.175, 0.236] },
  { at: [0.373, 0.736, -1.242], turn: [-0.416, 0.663, -0.509, -0.358] },
  { at: [0.933, 0.504, -0.648], turn: [0.652, -0.053, 0.683, 0.325] },
  { at: [1.47, 0.269, 0.141], turn: [-0.264, -0.389, 0.197, 0.86] },
];
/** How far a segment is pulled straight out of the ball before it may turn off */
const PULL = 0.75;

/** 0 to 1, after which it drifts on at the speed it arrived with. */
const drift = (t: number, leave: number, arrive: number) =>
  t > 1 ? 1 + (t - 1) * arrive : hermite(0, 1, leave, arrive, Math.max(t, 0));

/** The ball of segments inside the peel, which comes apart and drifts away. */
export class Segments {
  readonly object = new THREE.Group();
  readonly material: THREE.ShaderMaterial;
  private flying: Flying[];
  private core: THREE.Mesh;
  /** How far the segments are free of each other, 0 to 1 */
  private free = 0;

  static async load(assets: Assets, lights: LightUniforms) {
    const [{ meshes }, maps, packed] = await Promise.all([
      assets.model("segments"),
      assets.baked("segments"),
      assets.texture("segments-packed", true),
    ]);
    return new Segments(meshes, createMaterial(lights, { ...maps, packed }));
  }

  private constructor(
    meshes: Record<string, THREE.Mesh>,
    material: THREE.ShaderMaterial,
  ) {
    this.material = material;
    this.core = meshes.Core;
    this.flying = BOUQUET.map((end, i) => {
      const mesh = meshes[`Segment${i}`];
      const from = mesh.position.clone();
      const out = from.clone().normalize();
      return {
        mesh,
        from,
        via: from.clone().add(out.setY(0.12).multiplyScalar(PULL)),
        to: new THREE.Vector3().fromArray(end.at),
        rest: mesh.quaternion.clone(),
        turned: new THREE.Quaternion().fromArray(end.turn).normalize(),
      };
    });
    this.object.add(this.core, ...this.flying.map(({ mesh }) => mesh));
    const { uFree, uCurl } = material.uniforms;
    for (const mesh of this.object.children as THREE.Mesh[]) {
      mesh.material = material;
      mesh.frustumCulled = false;
      mesh.onBeforeRender = () => {
        uFree.value = this.free;
        uCurl.value = mesh === this.core ? 0 : this.free;
        material.uniformsNeedUpdate = true;
      };
    }
    this.update(0, 0);
  }

  /** explode: 0 is the closed ball, 1 is apart and up to 1.35 drifts further. */
  update(explode: number, time: number) {
    const out = drift(explode, 0.25, 0.35);
    const turn = drift((explode - 0.1) / 0.9, 0, 0.25);
    this.free = smoothstep(clamp((explode - 0.03) / 0.55));
    this.flying.forEach(({ mesh, from, via, to, rest, turned }, i) => {
      if (out < 1) {
        const back = 1 - out;
        mesh.position
          .copy(from)
          .multiplyScalar(back * back)
          .addScaledVector(via, 2 * out * back)
          .addScaledVector(to, out * out);
      } else
        mesh.position
          .subVectors(to, via)
          .multiplyScalar(2 * out - 2)
          .add(to);
      mesh.quaternion.slerpQuaternions(rest, turned, turn);

      const phase = i * 2.4;
      const sway = 0.022 * this.free;
      mesh.position.x += Math.sin(time * 0.43 + phase) * sway;
      mesh.position.y += Math.sin(time * 0.61 + phase * 1.7) * sway;
      SWAY.set(Math.sin(time * 0.37 + phase), 0, Math.sin(time * 0.29 + phase * 1.3), 40);
      mesh.quaternion.slerp(
        TURN.multiplyQuaternions(SWAY.normalize(), mesh.quaternion),
        this.free,
      );
    });
  }
}

type Flying = {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  via: THREE.Vector3;
  to: THREE.Vector3;
  rest: THREE.Quaternion;
  turned: THREE.Quaternion;
};

const SWAY = new THREE.Quaternion();
const TURN = new THREE.Quaternion();

type Maps = Record<"light" | "packed" | "direction" | "normal", THREE.Texture>;

/**
 * Juice sacs in a clear wet skin. The colour is baked with the ball closed and
 * with every segment on its own, and uFree goes from one to the other.
 *
 * uShell 1 turns on the shade of the peel: `_inside` holds how much light is
 * left at each vertex with the peel open by 0, 1/3, 2/3 and 1, uOpen says where
 * the peel is.
 */
function createMaterial(lights: LightUniforms, maps: Maps) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lights,
      uLight: { value: maps.light },
      uPacked: { value: maps.packed },
      uDirection: { value: maps.direction },
      uNormal: { value: maps.normal },
      uFree: { value: 0 },
      uCurl: { value: 0 },
      uShell: { value: 0 },
      uOpen: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 _inside;
      uniform float uFree, uCurl, uShell, uOpen;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying mat3 vTurn;
      varying float vShade;
      ${placeGlsl}

      /** Nothing holds a free segment straight any more: it fills out and curls. */
      mat3 relax(inout vec3 p) {
        p.z *= 1. + .1 * uCurl * exp(-p.x * p.x * 9.77 - p.y * p.y * 4.);
        float bow = uCurl * .13, k = max(uCurl, 1e-3) * .25;
        float lean = 4.08 * bow * p.y;
        float x = p.x - bow * (2.04 * p.y * p.y - .35), a = k * p.y;
        float c = cos(a), s = sin(a), h = sin(a * .5);
        p.xy = vec2(x * c - 2. * h * h / k, x * s + s / k);
        return mat3(c, s, 0., -s, c, 0., 0., 0., 1.) *
          mat3(1., lean, 0., 0., 1., 0., 0., 0., 1.);
      }

      void main() {
        vUv = uv;
        vec3 p = position;
        mat3 bent = relax(p);
        vWorld = place(p, vTurn);
        vTurn = vTurn * bent;
        vec3 open = clamp(uOpen * 3. - vec3(0., 1., 2.), 0., 1.);
        float shade = mix(mix(mix(_inside.x, _inside.y, open.x), _inside.z, open.y), _inside.w, open.z);
        vShade = mix(1., shade, uShell * (1. - uFree));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLight, uPacked, uDirection, uNormal;
      uniform float uFree;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying mat3 vTurn;
      varying float vShade;
      ${relightGlsl}
      void main() {
        vec3 free = texture(uLight, vUv).rgb;
        vec3 base = mix(texture(uPacked, vUv).rgb, free, uFree);
        vec3 baked = texture(uDirection, vUv).xyz * 2. - 1.;
        vec3 m = normalize(vTurn * baked) * length(baked);
        vec3 n = normalize(vTurn * (texture(uNormal, vUv).xyz * 2. - 1.));
        vec3 v = normalize(cameraPosition - vWorld);
        float pith = smoothstep(.3, .62, free.b / free.r);
        vec3 color = base * softLight(m);
        float lit = glossShadow(n, v, m) * mix(1., .25, pith);
        color += (gloss(n, v, .3, .03) * .6 + gloss(n, v, .12, .03)) * lit;
        gl_FragColor = vec4(color * vShade, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = dither(gl_FragColor.rgb);
      }`,
  });
}
