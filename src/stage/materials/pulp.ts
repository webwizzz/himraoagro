import * as THREE from "three";
import { noiseGlsl } from "./noise";

/** Segment material: juice sacs under a thin membrane, lit partly from behind. */
export function createPulpMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    roughness: 0.34,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    specularColor: new THREE.Color("#ffcf90"),
    envMapIntensity: 0.5,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vRest;
        ${noiseGlsl}
        // Distance to the nearest juice sac, stretched along the radius
        float sacs(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          float d1 = 9., d2 = 9.;
          for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 g = vec3(float(x), float(y), float(z));
            vec3 c = i + g;
            vec3 o = vec3(hash13(c), hash13(c + 17.3), hash13(c + 41.7));
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
          return d2 - d1;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        float cell = sacs(vRest * vec3(5.5, 11., 13.));
        float gap = smoothstep(.0, .22, cell);
        float mottled = fbm(vRest * 4.);
        vec3 pulp = mix(vec3(.95,.2,.004), vec3(1.,.36,.015), mottled);
        pulp = mix(vec3(1.,.5,.1), pulp, gap);
        // White threads of pith clinging to the membrane
        float thread = smoothstep(.045, .0, abs(vnoise(vRest * vec3(7., 3.4, 7.) + 3.) - .5));
        thread *= smoothstep(.45, .85, vnoise(vRest * 2.6 + 11.));
        float back = smoothstep(.62, .92, length(vRest));
        diffuseColor.rgb = mix(pulp, vec3(1.,.82,.55), thread * back * .75);`,
      )
      .replace(
        "#include <lights_fragment_end>",
        /* glsl */ `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 through = -normalize(directionalLights[0].direction + normal * .35);
          float glow = pow(saturate(dot(geometryViewDir, through)), 2.);
          float rim = pow(1. - saturate(dot(normal, geometryViewDir)), 2.);
          reflectedLight.directDiffuse += vec3(1.,.36,.02) * (glow * 1.2 + rim * .35 + .5) * mix(.65, 1., gap);
        #endif`,
      );
  };
  return material;
}
