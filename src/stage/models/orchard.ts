import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lerp, mulberry32 } from "@/lib/math";

const ROW_GAP = 3.4;
const TREE_GAP = 2.5;

function paint(geometry: THREE.BufferGeometry, color: (i: number) => THREE.Color) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color(i).toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute("uv");
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

/** One kinnow tree: trunk, a rounded canopy of loose leaves, and fruit. */
function createTreeGeometry(leaves: number, fruit: number) {
  const random = mulberry32(5);
  const parts: THREE.BufferGeometry[] = [];

  const bark = new THREE.Color("#4a3b2a");
  parts.push(
    paint(new THREE.CylinderGeometry(0.07, 0.12, 1, 7).translate(0, 0.5, 0), () => bark),
  );

  // A dark heart, so the canopy reads as dense between its leaves
  const shade = new THREE.Color("#10290f");
  parts.push(
    paint(
      new THREE.IcosahedronGeometry(0.86, 2)
        .scale(1.08, 0.94, 1.08)
        .translate(0, 1.72, 0),
      () => shade,
    ),
  );

  const onCanopy = (depth: number) => {
    const y = random() * 1.75 - 0.75;
    const az = random() * Math.PI * 2;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const lump = 1 + 0.12 * Math.sin(az * 3 + y * 4);
    return new THREE.Vector3(Math.cos(az) * ring, y, Math.sin(az) * ring).multiplyScalar(
      depth * lump,
    );
  };

  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const dark = new THREE.Color("#12321a");
  const light = new THREE.Color("#4d7f2c");
  const tint = new THREE.Color();
  const q = new THREE.Quaternion();
  const out = new THREE.Vector3();
  for (let i = 0; i < leaves; i++) {
    const depth = 0.84 + random() * 0.24;
    const p = onCanopy(depth);
    out.copy(p).normalize();
    q.setFromEuler(new THREE.Euler(random() * 6.3, random() * 6.3, random() * 6.3));
    const w = 0.034 + random() * 0.02;
    const l = w * 2.4;
    const corners = [
      [0, -l, 0],
      [w, 0, 0.02],
      [0, l, 0],
      [0, -l, 0],
      [0, l, 0],
      [-w, 0, 0.02],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z).applyQuaternion(q).add(p));
    tint.lerpColors(
      dark,
      light,
      (depth - 0.84) * 3.2 * random() + Math.max(0, out.y) * 0.3,
    );
    for (const c of corners) {
      position.push(c.x * 1.12, c.y * 0.98 + 1.72, c.z * 1.12);
      normal.push(out.x, out.y, out.z);
      color.push(tint.r, tint.g, tint.b);
    }
  }
  const canopy = new THREE.BufferGeometry();
  canopy.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  canopy.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  canopy.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  parts.push(canopy);

  const orange = new THREE.Color("#ff7a0a");
  for (let i = 0; i < fruit; i++) {
    const p = onCanopy(1.02);
    const ball = new THREE.IcosahedronGeometry(0.066 + random() * 0.018, 1);
    ball.computeVertexNormals();
    // Smooth normals: on a sphere they are just the positions
    ball.setAttribute("normal", ball.attributes.position.clone());
    ball.normalizeNormals();
    ball.translate(p.x * 1.12, p.y * 0.98 + 1.7, p.z * 1.12);
    parts.push(paint(ball, () => orange));
  }
  return mergeGeometries(parts);
}

/** Orchard rows fading into fog. */
export class Orchard {
  readonly group = new THREE.Group();
  private ground: THREE.MeshLambertMaterial;
  private time = { value: 0 };

  constructor(detail: "high" | "low") {
    const high = detail === "high";
    const columns = high ? [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5] : [-1.5, -0.5, 0.5, 1.5];
    const depth = high ? 14 : 11;

    const material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.time;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `#include <begin_vertex>
          float gust = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .4;
          float bendy = smoothstep(.7, 2.4, position.y);
          transformed.x += sin(uTime * 1.1 + gust + position.y) * .05 * bendy;
          transformed += normal * sin(uTime * 3.1 + gust + position.x * 7. + position.z * 5.) * .012 * bendy;`,
        );
    };

    const trees = new THREE.InstancedMesh(
      createTreeGeometry(high ? 1250 : 620, high ? 42 : 26),
      material,
      columns.length * depth,
    );
    trees.frustumCulled = false;
    const random = mulberry32(12);
    const dummy = new THREE.Object3D();
    let i = 0;
    for (const column of columns) {
      for (let row = 0; row < depth; row++) {
        dummy.position.set(
          column * ROW_GAP + (random() - 0.5) * 0.3,
          0,
          1.5 - row * TREE_GAP + (random() - 0.5) * 0.4,
        );
        dummy.rotation.y = random() * Math.PI * 2;
        dummy.scale.setScalar(0.9 + random() * 0.28);
        dummy.updateMatrix();
        trees.setMatrixAt(i++, dummy.matrix);
      }
    }

    this.ground = new THREE.MeshLambertMaterial({ color: "#7c8f4e" });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), this.ground);
    plane.rotation.x = -Math.PI / 2;
    plane.position.z = -28;
    this.group.add(trees, plane);
    this.group.position.y = -1.9;
    this.group.visible = false;
  }

  update(amount: number, walk: number, time: number, fog: THREE.Fog) {
    this.group.visible = amount > 0.01;
    if (!this.group.visible) return;
    this.time.value = time;
    this.group.position.z = walk;
    // Hiding the orchard means letting the fog close in on the camera.
    fog.near = lerp(0.1, 5, amount);
    fog.far = lerp(4, 33, amount);
  }
}
