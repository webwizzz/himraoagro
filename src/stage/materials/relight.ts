import * as THREE from "three";
import type { LightUniforms } from "../lighting";

/**
 * Shared shading for every Blender asset.
 *
 * Diffuse light uses a "light vector" m: its direction is where a point gathers
 * light from and its length is how directional that light is. A hard open surface
 * has length 1. Flesh, petals and corners in shadow have less, and it was all
 * measured by Cycles, so scattering and contact shadows come along for free.
 */
export const relightGlsl = /* glsl */ `
uniform samplerCube uEnvFog;
uniform samplerCube uEnvNight;
uniform float uEnvMaxLod;
uniform float uNight;
uniform vec3 uSh[9];

vec3 softLight(vec3 m) {
  float k = length(m);
  vec3 n = m / max(k, 1e-4);
  vec3 e = .886227 * uSh[0];
  e += k * 1.023328 * (uSh[1] * n.y + uSh[2] * n.z + uSh[3] * n.x);
  e += k * k * (.858086 * (uSh[4] * n.x * n.y + uSh[5] * n.y * n.z + uSh[7] * n.x * n.z)
     + uSh[6] * (.743125 * n.z * n.z - .247708)
     + uSh[8] * .429043 * (n.x * n.x - n.y * n.y));
  return max(e, 0.) * .3183099;
}

vec3 reflection(vec3 dir, float roughness) {
  float lod = uEnvMaxLod * roughness * (2. - roughness);
  if (uNight < .001) return textureLod(uEnvFog, dir, lod).rgb;
  if (uNight > .999) return textureLod(uEnvNight, dir, lod).rgb;
  return mix(textureLod(uEnvFog, dir, lod).rgb, textureLod(uEnvNight, dir, lod).rgb, uNight);
}

vec2 dfg(float roughness, float nv) {
  vec4 r = roughness * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a + r.zw;
}

/** Gloss from the surroundings. f0 is reflectance at normal incidence. */
vec3 gloss(vec3 n, vec3 v, float roughness, float f0) {
  float nv = clamp(dot(n, v), 1e-3, 1.);
  vec3 r = reflect(-v, n);
  r = normalize(mix(r, n, pow(roughness, 4.)));
  vec2 ab = dfg(roughness, nv);
  return reflection(r, roughness) * (f0 * ab.x + ab.y);
}

/** Corners that see little light also have little to reflect. */
float glossShadow(vec3 n, vec3 v, vec3 m) {
  vec3 r = reflect(-v, n);
  return smoothstep(-.55, .35, dot(r, m)) ;
}

vec3 dither(vec3 c) {
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  return c + (n - .5) / 255.;
}
`;

/**
 * Vertex half of every material. `place` puts a rest-pose point into the world,
 * through bones and instances if the mesh has them, and gives back the rotation
 * that baked light vectors and normals have to follow.
 */
export const placeGlsl = /* glsl */ `
#include <skinning_pars_vertex>
vec3 place(vec3 p, out mat3 turn) {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  #ifdef USE_SKINNING
    m = m * bindMatrixInverse * (
      skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y) +
      skinWeight.z * getBoneMatrix(skinIndex.z) + skinWeight.w * getBoneMatrix(skinIndex.w)
    ) * bindMatrix;
  #endif
  turn = mat3(normalize(m[0].xyz), normalize(m[1].xyz), normalize(m[2].xyz));
  return (m * vec4(p, 1.)).xyz;
}
`;

/**
 * Moves points of the rest pose before they are placed. The code defines
 * `mat3 bend(inout vec3 p)`, which gives back how much the surface turned.
 */
export type Bend = { glsl: string; uniforms: Record<string, THREE.IUniform> };

export type RelitOptions = {
  light: THREE.Texture;
  direction: THREE.Texture;
  normal: THREE.Texture;
  roughness?: number;
  f0?: number;
  bend?: Bend;
};

/** Material for an asset baked with blender/lib/bake.py. */
export function createRelitMaterial(lights: LightUniforms, options: RelitOptions) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lights,
      uLight: { value: options.light },
      uDirection: { value: options.direction },
      uNormal: { value: options.normal },
      uRoughness: { value: options.roughness ?? 0.4 },
      uF0: { value: options.f0 ?? 0.04 },
      ...options.bend?.uniforms,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying mat3 vTurn;
      varying vec3 vTint;
      ${placeGlsl}
      ${options.bend?.glsl ?? ""}
      void main() {
        vTint = vec3(1.);
        #ifdef USE_INSTANCING_COLOR
          vTint = instanceColor;
        #endif
        vUv = uv;
        vec3 p = position;
        ${options.bend ? "mat3 bent = bend(p);" : ""}
        vWorld = place(p, vTurn);
        ${options.bend ? "vTurn = vTurn * bent;" : ""}
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      varying mat3 vTurn;
      varying vec3 vTint;
      uniform sampler2D uLight, uDirection, uNormal;
      uniform float uRoughness, uF0;
      ${relightGlsl}
      void main() {
        vec3 base = texture(uLight, vUv).rgb;
        vec3 m = vTurn * (texture(uDirection, vUv).xyz * 2. - 1.);
        vec3 n = normalize(vTurn * (texture(uNormal, vUv).xyz * 2. - 1.));
        vec3 v = normalize(cameraPosition - vWorld);
        vec3 color = base * softLight(m);
        color += gloss(n, v, uRoughness, uF0) * glossShadow(n, v, m);
        color *= vTint;
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = dither(gl_FragColor.rgb);
      }`,
  });
}
