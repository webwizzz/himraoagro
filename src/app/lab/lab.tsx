"use client";

import * as THREE from "three";
import { createRelitMaterial } from "@/stage/materials/relight";
import { createSkinMaterial } from "@/stage/materials/skin";
import { LabCanvas, type Setup } from "./harness";

const setup: Setup = async ({ assets, lighting, root }) => {
  const fruit = await assets.geometries("fruit");
  const skin = createSkinMaterial(lighting.uniforms, {
    color: await assets.cube("rind-color", true),
    relief: await assets.cube("rind-relief"),
    turn: await assets.cube("turn-relief"),
  });
  const body = new THREE.Mesh(fruit.Fruit, skin);
  const twig = new THREE.Group();
  const material = createRelitMaterial(lighting.uniforms, {
    ...(await assets.baked("twig")),
    roughness: 0.34,
  });
  for (const g of Object.values(await assets.geometries("twig")))
    twig.add(new THREE.Mesh(g, material));
  root.add(body, twig);
  return (p) => {
    twig.visible = p.num("twig", 1) > 0;
    skin.uniforms.uShaded.value = p.num("twig", 1);
    skin.uniforms.uRipe.value = p.num("ripe", 1);
  };
};

export function Lab() {
  return <LabCanvas setup={setup} />;
}
