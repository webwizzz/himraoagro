"use client";

import * as THREE from "three";
import { Pile } from "@/stage/scenes/pile";
import { LabCanvas, type Setup } from "../harness";

const setup: Setup = async ({ assets, lighting, scene, camera }, first) => {
  const pile = new Pile(
    lighting,
    {
      fruit: await assets.geometries("fruit"),
      twig: await assets.geometries("twig"),
      skin: {
        color: await assets.cube("rind-color", true),
        relief: await assets.cube("rind-relief"),
        turn: await assets.cube("turn-relief"),
      },
      green: { ...(await assets.baked("twig")), roughness: 0.34 },
    },
    first.num("n", 120),
  );
  scene.add(pile.group);
  Object.assign(window, { pile });
  let clock = 0;
  return (p) => {
    camera.position.set(0, 0, 12);
    const half = new THREE.Vector2(3 * camera.aspect, 3).multiplyScalar(0.99733);
    const pointer = new THREE.Vector2(p.num("px", 9), p.num("py", 9));
    for (const end = p.num("t", 4); clock < end; clock += 1 / 60)
      pile.update(1, half, pointer, 1 / 60);
  };
};

export function PileLab() {
  return <LabCanvas setup={setup} />;
}
