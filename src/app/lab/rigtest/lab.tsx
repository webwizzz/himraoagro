"use client";

import * as THREE from "three";
import { placeGlsl, relightGlsl } from "@/stage/materials/relight";
import { LabCanvas, type Setup } from "../harness";

const setup: Setup = async ({ assets, lighting, root }) => {
  const { scene, meshes, animations } = await assets.model("rigtest");
  const weights = { value: [0, 0, 0, 0] };
  const mesh = meshes.Peel as THREE.SkinnedMesh;
  mesh.frustumCulled = false;
  mesh.material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...lighting.uniforms, uPose: weights },
    vertexShader: `
      attribute vec3 _nrm; attribute float _kind;
      attribute vec4 _light0, _light1, _light2, _light3;
      uniform float uPose[4];
      varying vec3 vWorld, vN; varying vec4 vL; varying float vKind; varying mat3 vTurn;
      ${placeGlsl}
      void main() {
        vWorld = place(position, vTurn); vN = _nrm; vKind = _kind;
        vL = uPose[0]*_light0 + uPose[1]*_light1 + uPose[2]*_light2 + uPose[3]*_light3;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: `
      varying vec3 vWorld, vN; varying vec4 vL; varying float vKind; varying mat3 vTurn;
      ${relightGlsl}
      void main() {
        vec3 base = mix(vec3(.9,.3,.02), vec3(.8,.7,.55), vKind);
        gl_FragColor = vec4(base * vL.w * softLight(vTurn * vL.xyz), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  root.add(scene);
  const mixer = new THREE.AnimationMixer(scene);
  const clip = animations[0];
  mixer.clipAction(clip).play();
  console.info("clip", clip.name, clip.duration, clip.tracks.length);
  return (p) => {
    const t = p.num("t", 0);
    mixer.setTime(Math.min(t, 0.9999) * clip.duration);
    weights.value = [0, 1, 2, 3].map((i) => Math.max(0, 1 - Math.abs(t * 3 - i)));
  };
};

export function RigLab() {
  return <LabCanvas setup={setup} />;
}
