"use client";

import { Segments } from "@/stage/fruit/segments";
import { LabCanvas, type Setup } from "../harness";

/**
 * e: explode, t: time in seconds, site=x,y: turned the way the site turns the
 * fruit (rotX, rotY) instead of by r, only: one segment by itself at the origin.
 */
const setup: Setup = async ({ assets, lighting, root }) => {
  const segments = await Segments.load(assets, lighting.uniforms);
  root.add(segments.object);
  return (p) => {
    const site = p.get("site", "");
    segments.object.rotation.set(0, 0, 0);
    if (site) {
      const [x, y] = site.split(",").map(Number);
      root.matrix.identity();
      segments.object.rotation.set(x, y, 0);
    }
    segments.update(p.num("e", 0), p.num("t", 0));
    const only = p.get("only", "");
    for (const mesh of segments.object.children) {
      mesh.visible = !only || mesh.name === `Segment${only}`;
      if (only) mesh.position.set(p.num("x", 0), 0, 0);
      if (only) mesh.quaternion.identity();
    }
  };
};

export function SegmentsLab() {
  return <LabCanvas setup={setup} />;
}
