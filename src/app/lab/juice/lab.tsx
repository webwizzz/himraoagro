"use client";

import * as THREE from "three";
import { Juice } from "@/stage/scenes/juice";
import { createSkinMaterial } from "@/stage/materials/skin";
import { LabCanvas, type Setup } from "../harness";

const setup: Setup = async ({ assets, lighting, scene, camera }) => {
  const juice = await Juice.load(assets, lighting.uniforms);
  const fruit = await assets.geometries("fruit");
  const skin = createSkinMaterial(lighting.uniforms, {
    color: await assets.cube("rind-color", true),
    relief: await assets.cube("rind-relief"),
    turn: await assets.cube("turn-relief"),
  });
  const body = new THREE.Mesh(fruit.Fruit, skin);
  scene.add(juice.group, body);
  camera.position.set(0, 0, 12);
  juice.resize(camera);
  let flood = 0;
  let time = 0;
  const pointer = new THREE.Vector2(9, 9);
  const standing = {
    balls: [new THREE.Vector4(0.6, -0.6, 0, 0.93)],
    color: new THREE.Color("#c85a08"),
  };
  return (p) => {
    camera.position.set(0, 0, 12);
    body.position.set(0.6, -0.6, 0);
    const end = p.num("flood", 0.4);
    const rate = p.num("rate", 0.5);
    do {
      flood = Math.min(end, flood + rate / 60);
      time += 1 / 60;
      juice.update(flood, standing, pointer, time, 1 / 60);
    } while (flood < end);
    for (let i = 0; i < p.num("rest", 0) * 60; i++)
      juice.update(flood, standing, pointer, (time += 1 / 60), 1 / 60);
  };
};

export function JuiceLab() {
  return <LabCanvas setup={setup} />;
}
