"use client";

import * as THREE from "three";
import { Orchard } from "@/stage/scenes/orchard";
import { LabCanvas, type Setup } from "../harness";

/**
 * amount, walk and t as on the site. mx and my move the cursor from -1 to 1,
 * bg is the page colour, detail is high or low.
 */
const setup: Setup = async ({ assets, scene, camera, root }, first) => {
  const orchard = await Orchard.load(assets, first.get("detail", "high") as "high");
  root.removeFromParent();
  scene.add(orchard.group);
  const page = new THREE.Color();
  return (p) => {
    camera.position.set(p.num("mx", 0) * 0.25, p.num("my", 0) * 0.1, 12);
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      -0.24 * innerHeight,
      innerWidth,
      innerHeight,
    );
    page.set(`#${p.get("bg", "d3ddd8")}`);
    orchard.update({
      amount: p.num("amount", 1),
      walk: p.num("walk", 0),
      time: p.num("t", 0),
      page,
    });
  };
};

export function OrchardLab() {
  return <LabCanvas setup={setup} />;
}
