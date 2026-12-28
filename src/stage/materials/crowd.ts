import * as THREE from "three";

/** Shade and bounced light from the nearest neighbours in a heap of fruit. */
export type Crowd = {
  /** One row per fruit, one texel per neighbour: centre and radius. 0 ends it. */
  neighbours: THREE.DataTexture;
  count: number;
};

export const crowdGlsl = (count: number) => /* glsl */ `
#define NEIGHBOURS ${count}
uniform sampler2D uNeighbours;
uniform vec3 uKeyDir;
uniform vec3 uKeyFog;
uniform vec3 uKeyNight;
flat varying int vRow;

struct Heap {
  float open;    // sky left over
  vec3 shift;    // how far neighbours push the light vector away
  float key;     // how much of the key light gets past them
  float mirror;  // how much of the reflection is sky, not fruit
};

/** Share of a soft beam from p along dir that a ball lets past. */
float past(vec3 to, float along, float radius, float blur) {
  if (along <= 0.) return 1.;
  float miss = sqrt(max(dot(to, to) - along * along, 0.));
  float edge = blur * along;
  return smoothstep(radius - edge, radius + edge, miss);
}

Heap crowd(vec3 p, vec3 n, vec3 mirrored) {
  Heap h = Heap(1., vec3(0.), 1., 1.);
  for (int i = 0; i < NEIGHBOURS; i++) {
    vec4 ball = texelFetch(uNeighbours, ivec2(i, vRow), 0);
    if (ball.w == 0.) break;
    vec3 to = ball.xyz - p;
    float d2 = dot(to, to);
    vec3 dir = to / sqrt(d2);
    float cover = max(0., .2 + .8 * dot(n, dir)) * min(1., 1.12 * ball.w * ball.w / d2);
    h.open *= 1. - cover * .96;
    h.shift -= dir * cover;
    h.key *= past(to, dot(to, uKeyDir), ball.w, .3);
    h.mirror *= past(to, dot(to, mirrored), ball.w * .97, .22);
  }
  return h;
}
`;
