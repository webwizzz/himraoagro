import * as THREE from "three";
import { mulberry32 } from "@/lib/math";
import { rindNormal, rindRadius } from "./shape";

const PETALS = 7;
const THICKNESS = 0.07;

/**
 * The rind cut into petals that all meet at the base.
 * Each petal has an outer face, a pith face and two cut walls. `aShell` runs
 * from 0 on the rind to 1 on the pith.
 */
export function createPeelGeometry(arcSteps = 72, acrossSteps = 14) {
  const position: number[] = [];
  const normal: number[] = [];
  const shell: number[] = [];
  const petal: number[] = [];
  const index: number[] = [];

  const random = mulberry32(21);
  const wobble = Array.from({ length: PETALS }, () => ({
    a: 0.05 + random() * 0.07,
    f: 2 + random() * 2,
    p: random() * 6.28,
  }));
  // Torn edges: petal i ends exactly where petal i + 1 begins.
  const edge = (i: number, s: number) => {
    const w = wobble[i % PETALS];
    const wave = w.a * Math.sin(s * w.f + w.p) + 0.018 * Math.sin(s * 17 + w.p * 3);
    return (i / PETALS) * Math.PI * 2 + wave * Math.sin(s);
  };

  const d = new THREE.Vector3();
  const n = new THREE.Vector3();

  const push = (
    s: number,
    az: number,
    inner: number,
    data: number[],
    flat?: THREE.Vector3,
  ) => {
    d.set(Math.sin(s) * Math.cos(az), -Math.cos(s), Math.sin(s) * Math.sin(az));
    const r = rindRadius(d) - inner * THICKNESS;
    position.push(d.x * r, d.y * r, d.z * r);
    if (flat) n.copy(flat);
    else {
      rindNormal(d, n);
      if (inner > 0.5) n.negate();
    }
    normal.push(n.x, n.y, n.z);
    shell.push(inner);
    petal.push(...data);
  };

  const face = (
    rows: number,
    cols: number,
    flip: boolean,
    vertex: (row: number, col: number) => void,
  ) => {
    const start = position.length / 3;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) vertex(r, c);
    const w = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = start + r * w + c;
        const quad = [a, a + w, a + 1, a + 1, a + w, a + w + 1];
        if (flip) quad.reverse();
        index.push(...quad);
      }
    }
  };

  // Petals start a hair off the pole and stop short of the stem dip, which
  // would otherwise curl their tips into little hooks.
  const arc = (row: number) => 0.004 + (row / arcSteps) * (Math.PI - 0.21);
  const wall = new THREE.Vector3();

  for (let i = 0; i < PETALS; i++) {
    const centre = ((i + 0.5) / PETALS) * Math.PI * 2;
    const data = [centre, ((i * 3) % PETALS) / (PETALS - 1), random()];

    for (const inner of [0, 1]) {
      face(arcSteps, acrossSteps, inner === 1, (r, c) => {
        const s = arc(r);
        const az = THREE.MathUtils.lerp(edge(i, s), edge(i + 1, s), c / acrossSteps);
        push(s, az, inner, data);
      });
    }
    for (const side of [0, 1]) {
      face(arcSteps, 2, side === 1, (r, c) => {
        const s = arc(r);
        const az = edge(i + side, s);
        const sign = side === 0 ? 1 : -1;
        wall.set(Math.sin(az) * sign, 0, -Math.cos(az) * sign);
        push(s, az, c / 2, data, wall);
      });
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("aShell", new THREE.Float32BufferAttribute(shell, 1));
  geometry.setAttribute("aPetal", new THREE.Float32BufferAttribute(petal, 3));
  geometry.setIndex(index);
  return geometry;
}
