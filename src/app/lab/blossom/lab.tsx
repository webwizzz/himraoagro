"use client";

import * as THREE from "three";
import { Blossom } from "@/stage/fruit/blossom";
import { createRelitMaterial } from "@/stage/materials/relight";
import { createSkinMaterial } from "@/stage/materials/skin";
import { LabCanvas, type Setup } from "../harness";

/**
 * b is the bloom, 0 to 2, and t the time in seconds. With `turn=tilt,spin` the
 * flower stands the way it does on the site: spun about its stalk, then tipped.
 */
const setup: Setup = async ({ assets, lighting, root }) => {
  const [blossom, twig, fruit, green, color, relief, turn] = await Promise.all([
    Blossom.load(assets, lighting.uniforms),
    assets.geometries("twig"),
    assets.geometries("fruit"),
    assets.baked("twig"),
    assets.cube("rind-color", true),
    assets.cube("rind-relief"),
    assets.cube("turn-relief"),
  ]);
  const leaves = new THREE.Mesh(
    twig.Twig,
    createRelitMaterial(lighting.uniforms, { ...green, roughness: 0.34 }),
  );
  // The fruit itself, still tiny
  const skin = createSkinMaterial(lighting.uniforms, { color, relief, turn });
  skin.uniforms.uRipe.value = skin.uniforms.uShaded.value = 0;
  const ovary = new THREE.Mesh(fruit.Fruit, skin);
  root.add(blossom.object, leaves, ovary);

  return (p) => {
    const [tilt, spin] = p.get("turn", "").split(",").map(Number);
    if (spin) root.matrix.makeRotationFromEuler(new THREE.Euler(tilt, spin, 0));
    leaves.visible = p.num("twig", 1) > 0;
    blossom.update(p.num("b", 1), p.num("t", 0));
    ovary.scale.setScalar(0.13 * blossom.growth);
    ovary.position.y = 0.77 - 0.64 * blossom.growth;
  };
};

export function BlossomLab() {
  return <LabCanvas setup={setup} />;
}
