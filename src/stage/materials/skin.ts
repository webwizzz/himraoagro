import * as THREE from "three";
import type { LightUniforms } from "../lighting";
import { crowdGlsl, type Crowd } from "./crowd";
import { placeGlsl, relightGlsl } from "./relight";

export type SkinMaps = {
  color: THREE.CubeTexture;
  relief: THREE.CubeTexture;
  /** When each spot turns from green to orange. Only the whole fruit needs it. */
  turn?: THREE.CubeTexture;
};

/** Slopes of +-0.5 are stored as 0..1. Matches SLOPE_RANGE in textures/rind.py. */
export const skinGlsl = /* glsl */ `
uniform samplerCube uSkinColor;
uniform samplerCube uSkinRelief;

/** Normal with every oil gland in it, in object space. d is the rest direction. */
vec3 skinNormal(vec3 d, vec3 smoothNormal, vec2 slope) {
  vec3 t1 = normalize(vec3(d.z, 0., -d.x) + vec3(1e-5, 0., 0.));
  vec3 t2 = cross(d, t1);
  t1 = normalize(t1 - smoothNormal * dot(t1, smoothNormal));
  t2 = normalize(t2 - smoothNormal * dot(t2, smoothNormal));
  return normalize(smoothNormal - slope.x * t1 - slope.y * t2);
}

/** Glands too small to see still scatter the shine, so roughness takes over. */
float skinRoughness(float base, vec3 d) {
  float texels = length(fwidth(d)) * float(textureSize(uSkinRelief, 0).x) * .5;
  float lost = smoothstep(1.5, 14., texels);
  return sqrt(base * base + lost * .055);
}

/**
 * Skin: soft light that has travelled through the rind, wax shine on top.
 * sun is the baked light vector and open how much light gets here at all.
 */
vec3 shadeSkin(vec3 albedo, vec3 n, vec3 soft, vec3 sun, vec3 v, float open, float roughness, float shine) {
  // The gland relief bends the baked light vector the way it bends the normal
  vec3 bent = sun + (n - soft) * length(sun);
  // Red light travels furthest inside the rind, so its shading is the softest
  vec3 fine = softLight(bent);
  vec3 wide = softLight(mix(bent, sun, .75) * .9);
  vec3 light = vec3(mix(fine.r, wide.r, .42), mix(fine.g, wide.g, .18), fine.b);
  shine *= sqrt(open) * mix(.45, 1., glossShadow(n, v, sun));
  return albedo * light * open + (gloss(n, v, roughness, .036) + gloss(n, v, .19, .04) * .35) * shine;
}
vec3 shadeSkin(vec3 albedo, vec3 n, vec3 soft, vec3 sun, vec3 v, float open, float roughness) {
  return shadeSkin(albedo, n, soft, sun, v, open, roughness, 1.);
}
`;

const linear = (hex: string) =>
  `vec3(${new THREE.Color(hex)
    .toArray()
    .map((c) => c.toFixed(4))
    .join(",")})`;

const ripeningGlsl = /* glsl */ `
uniform samplerCube uSkinTurn;

/** Skin colour while it ripens: 0 is hard and green, 1 is ready to pick. */
vec3 skinColor(vec3 d, float gland, float ripe) {
  vec3 orange = texture(uSkinColor, d).rgb;
  if (ripe > .999) return orange;
  vec3 turn = texture(uSkinTurn, d).rgb;
  // Oil glands hold on to their green a little longer than the skin between them
  float r = (ripe * 1.46 - turn.r - (turn.b - .5) * .2 - gland * .1) / .5;
  vec3 green = mix(${linear("#33531a")}, ${linear("#5f7d2b")}, turn.g);
  green = mix(green, ${linear("#83973f")}, gland * .42);
  vec3 lime = mix(${linear("#98a02c")}, ${linear("#7d8c26")}, gland);
  vec3 gold = mix(${linear("#e0a31f")}, ${linear("#c98a1a")}, gland);
  vec3 c = mix(green, lime, smoothstep(0., .42, r));
  c = mix(c, gold, smoothstep(.3, .72, r));
  return mix(c, orange, smoothstep(.6, 1., r));
}
`;

const wholeGlsl = /* glsl */ `
attribute float _shade;
attribute vec3 _sun;
uniform float uShaded;
varying vec4 vSun;
`;

/**
 * The closed fruit, shaded by its own leaves. With `crowd` it is one of a
 * heap instead, shaded by the fruit around it.
 */
export function createSkinMaterial(
  lights: LightUniforms,
  maps: SkinMaps & { turn: THREE.CubeTexture },
  crowd?: Crowd,
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lights,
      uSkinColor: { value: maps.color },
      uSkinRelief: { value: maps.relief },
      uSkinTurn: { value: maps.turn },
      uRipe: { value: 1 },
      uShaded: { value: 1 },
      uNeighbours: { value: crowd?.neighbours },
    },
    vertexShader: /* glsl */ `
      attribute vec3 _dir;
      attribute vec3 _nrm;
      varying vec3 vDir, vSmooth, vWorld;
      varying mat3 vTurn;
      ${crowd ? "flat varying int vRow;" : wholeGlsl}
      ${placeGlsl}
      void main() {
        vDir = _dir;
        vSmooth = _nrm;
        ${
          crowd
            ? "vRow = gl_InstanceID;"
            : "vSun = vec4(mix(_nrm, _sun, uShaded), mix(1., _shade, uShaded));"
        }
        vWorld = place(position, vTurn);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uRipe;
      varying vec3 vDir, vSmooth, vWorld;
      varying mat3 vTurn;
      ${relightGlsl}
      ${skinGlsl}
      ${ripeningGlsl}
      ${crowd ? crowdGlsl(crowd.count) : "varying vec4 vSun;"}
      void main() {
        vec3 d = normalize(vDir);
        vec3 relief = texture(uSkinRelief, d${crowd ? ", -.8" : ""}).rgb;
        vec3 smoothN = normalize(vSmooth);
        vec3 n = vTurn * skinNormal(d, smoothN, (relief.xy - .5)${crowd ? " * 1.7" : ""});
        vec3 soft = vTurn * smoothN;
        vec3 v = normalize(cameraPosition - vWorld);
        float rough = skinRoughness(.33, d);
        ${
          crowd
            ? /* glsl */ `
        // No two in a load are quite the same colour
        float own = fract(float(vRow) * .618034);
        vec3 albedo = skinColor(d, relief.b, 1.02 - own * own * .22);
        albedo *= mix(vec3(1.05, .93, .8), vec3(.98, 1.07, 1.1), fract(own * 7.3));
        Heap heap = crowd(vWorld, soft, reflect(-v, soft));
        float shine = heap.mirror * mix(heap.open, 1., .35);
        vec3 color = shadeSkin(albedo, n, soft, soft + heap.shift, v, heap.open, rough, shine);
        vec3 key = mix(uKeyFog, uKeyNight, uNight) * max(dot(n, uKeyDir), 0.);
        color -= albedo * key * heap.open * (1. - heap.key) * .9;
        // Neighbours are orange too: they glow into the shade and show in the shine
        color += albedo * vec3(.17, .04, .003) * (1. - heap.open);
        color += vec3(.05, .013, .001) * (1. - heap.mirror) * heap.open;
        color = max(color, albedo * .03);`
            : /* glsl */ `
        vec3 albedo = skinColor(d, relief.b, uRipe);
        vec3 color = shadeSkin(albedo, n, soft, vTurn * vSun.xyz, v, vSun.w, rough);`
        }
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = dither(gl_FragColor.rgb);
      }`,
  });
}
