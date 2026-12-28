"use client";

import * as THREE from "three";
import { Peel } from "@/stage/fruit/peel";
import { createRelitMaterial } from "@/stage/materials/relight";
import { LabCanvas, type Setup } from "../harness";

/**
 * t opens the peel, 0 to 1. With `turn=tilt,spin` it stands the way it does on
 * the site: spun round its own stem, then tilted to the camera.
 */
const setup: Setup = async ({ assets, lighting, root }) => {
  const [peel, twig, fruit, green] = await Promise.all([
    Promise.all([assets.cube("rind-color", true), assets.cube("rind-relief")]).then(
      ([color, relief]) => Peel.load(assets, lighting.uniforms, { color, relief }),
    ),
    assets.geometries("twig"),
    assets.geometries("fruit"),
    assets.baked("twig"),
  ]);
  const material = createRelitMaterial(lighting.uniforms, { ...green, roughness: 0.34 });
  const button = new THREE.Group();
  button.add(new THREE.Mesh(twig.Calyx, material), new THREE.Mesh(twig.Stub, material));
  peel.carry(button);

  // Stands in for the segments
  const ball = new THREE.Mesh(
    fruit.Fruit,
    new THREE.MeshBasicMaterial({ color: "#c9720f" }),
  );
  ball.scale.setScalar(0.9);
  root.add(peel.object, ball);

  return (p) => {
    const turn = p.get("turn", "");
    if (turn) {
      const [x, y] = turn.split(",").map(Number);
      root.matrix.makeRotationFromEuler(new THREE.Euler(x, y, 0));
    }
    button.visible = p.num("button", 1) > 0;
    ball.visible = p.num("ball", 1) > 0;
    peel.open(p.num("t", 1));
  };
};

export function PeelLab() {
  return <LabCanvas setup={setup} />;
}
