import * as THREE from "three";
import { noiseGlsl } from "./noise";

export type RindUniforms = {
  uRipe: { value: number };
  uOpen: { value: number };
  uPores: { value: THREE.Texture };
};

/**
 * Bends one peel petal around its hinge at the base of the fruit.
 *
 * Every vertex is split into a point on the petal's centre line (arc length s
 * from the base) plus an offset. Lowering the curvature k of that centre line
 * unrolls the petal, and carrying the offset along in the moving frame keeps
 * width and thickness exact. At k = 1 this is the untouched fruit.
 */
const bendGlsl = /* glsl */ `
attribute vec3 aPetal; // azimuth, delay, stiffness
uniform float uOpen;
float petalCurve() {
  float o = clamp(uOpen * 1.45 - aPetal.y * .45, 0., 1.);
  o = o * o * (3. - 2. * o);
  return mix(1., .26 + .2 * aPetal.z, o);
}
vec3 bendVector(vec3 v, float s, float k) {
  vec2 A = vec2(cos(aPetal.x), sin(aPetal.x)), B = vec2(-A.y, A.x);
  float vr = dot(v.xz, A), vl = dot(v.xz, B);
  float a = vr * cos(s) + v.y * sin(s);
  float b = vr * sin(s) - v.y * cos(s);
  float r = a * cos(k * s) + b * sin(k * s);
  vec2 xz = A * r + B * vl;
  return vec3(xz.x, a * sin(k * s) - b * cos(k * s), xz.y);
}
float petalArc(vec3 p) { return acos(clamp(-p.y / length(p), -1., 1.)); }
vec3 bendPoint(vec3 p, float s, float k) {
  vec2 A = vec2(cos(aPetal.x), sin(aPetal.x));
  vec3 centre = vec3(A.x * sin(s), -cos(s), A.y * sin(s));
  float r = sin(k * s) / k;
  vec3 bent = vec3(A.x * r, -1. + (1. - cos(k * s)) / k, A.y * r);
  return bent + bendVector(p - centre, s, k);
}
`;

const rindFragment = /* glsl */ `
varying vec3 vRest;
varying float vShell;
varying float vTint;
uniform float uRipe;
uniform sampler2D uPores;
${noiseGlsl}
vec2 pores(vec3 p, vec3 w) {
  p *= 3.6;
  return texture2D(uPores, p.zy).rg * w.x
       + texture2D(uPores, p.xz + .37).rg * w.y
       + texture2D(uPores, p.xy + .71).rg * w.z;
}
vec3 rindWeights(vec3 p) {
  vec3 w = pow(abs(normalize(p)), vec3(6.));
  return w / (w.x + w.y + w.z);
}
vec3 rindColor(vec3 p, float pit) {
  float blotch = fbm(p * 1.7 + vTint * 9.);
  float top = smoothstep(.55, 1.05, p.y);
  // Colour breaks in patches and reaches the shoulder around the stem last.
  float r = smoothstep(0., 1., uRipe * 1.9 - blotch * .75 - top * .28 + vTint * .08);
  vec3 green = mix(vec3(.028,.095,.008), vec3(.075,.17,.012), blotch);
  vec3 turning = vec3(.62,.36,.012);
  vec3 orange = mix(vec3(.95,.2,.002), vec3(1.,.29,.004), blotch);
  vec3 c = r < .5 ? mix(green, turning, r * 2.) : mix(turning, orange, r * 2. - 1.);
  c = mix(c, c * vec3(.8,.62,.5), pit * .55);
  // Dry green-brown button where the stem was
  float stem = smoothstep(.17, .1, length(p.xz)) * step(0., p.y);
  return mix(c, vec3(.13,.15,.03), stem * .8);
}
`;

export function createRindMaterial(
  uniforms: RindUniforms,
  options: { bend?: boolean; instanced?: boolean } = {},
) {
  const material = new THREE.MeshPhysicalMaterial({
    roughness: 0.4,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    // Citrus oil tints its own highlights, so they stay orange instead of chalky
    specularColor: new THREE.Color("#ffb070"),
    specularIntensity: 0.7,
    envMapIntensity: 0.55,
    side: THREE.FrontSide,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRest; varying float vShell; varying float vTint;
        ${options.bend ? `attribute float aShell; ${bendGlsl}` : ""}
        ${options.instanced ? "attribute float aTint;" : ""}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        options.bend
          ? `float arc = petalArc(position); float curve = petalCurve();
             vec3 objectNormal = bendVector(normal, arc, curve);`
          : "#include <beginnormal_vertex>",
      )
      .replace(
        "#include <begin_vertex>",
        `vRest = position;
         vShell = ${options.bend ? "aShell" : "0."};
         vTint = ${options.instanced ? "aTint" : "0."};
         ${
           options.bend
             ? "vec3 transformed = bendPoint(position, arc, curve);"
             : "#include <begin_vertex>"
         }`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${rindFragment}`)
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        vec3 rw = rindWeights(vRest);
        vec2 pore = pores(vRest, rw);
        float pith = smoothstep(.08, .3, vShell);
        float fibre = fbm(vRest * vec3(9., 5., 9.));
        vec3 pithColor = mix(vec3(.98,.76,.43), vec3(1.,.9,.7), fibre);
        diffuseColor.rgb = mix(rindColor(vRest, pore.y), pithColor, pith);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = mix(roughness + (1. - pore.x) * .12, .95, pith);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
        {
          // Bump from screen derivatives, so pores follow the peel as it bends.
          vec3 px = dFdx(vRest), py = dFdy(vRest);
          float h0 = pore.x + fibre * pith * .8;
          float hx = pores(vRest + px, rw).x - pore.x;
          float hy = pores(vRest + py, rw).x - pore.x;
          float amount = mix(.0065, .004, pith);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          float worldScale = length(sx) / max(length(px), 1e-6);
          vec3 grad = sign(det) * (hx * r1 + hy * r2) * amount * worldScale;
          normal = normalize(abs(det) * normal - grad);
        }`,
      )
      .replace(
        "#include <clearcoat_normal_fragment_begin>",
        "vec3 clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .65));",
      )
      .replace(
        "#include <lights_fragment_end>",
        /* glsl */ `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Light bleeding through the rind around the terminator
          vec3 through = -normalize(directionalLights[0].direction + normal * .5);
          float glow = pow(saturate(dot(geometryViewDir, through)), 3.);
          reflectedLight.directDiffuse += diffuseColor.rgb * (glow * mix(.5, 1.3, pith) + mix(.12, .4, pith));
        #endif
        material.clearcoat *= 1. - pith;`,
      );
  };
  material.customProgramCacheKey = () =>
    `rind-${options.bend ? "bend" : "rigid"}-${options.instanced ? "inst" : "one"}`;
  return material;
}

/** Shadow pass for the bending peel. */
export function createPeelDepthMaterial(uniforms: RindUniforms) {
  const material = new THREE.MeshDepthMaterial();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${bendGlsl}`)
      .replace(
        "#include <begin_vertex>",
        "vec3 transformed = bendPoint(position, petalArc(position), petalCurve());",
      );
  };
  return material;
}
