import * as THREE from "three";

/** A citrus leaf: pointed oval, folded along the midrib and arched to the tip. */
export function createLeafGeometry(length = 1.5, width = 0.6) {
  const geometry = new THREE.PlaneGeometry(1, 1, 12, 28);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) * 2;
    const t = position.getY(i) + 0.5;
    const outline = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.8) * (1 - t * 0.12);
    const x = across * outline * width * 0.5;
    const wave = Math.sin(t * 13 + across) * 0.02 * Math.abs(across);
    const z = Math.abs(across) * outline * 0.09 - t * t * 0.42 + wave;
    position.setXYZ(i, x, t * length, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createLeafMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#2a6526"),
    emissive: new THREE.Color("#0d2a10"),
    roughness: 0.38,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLeaf;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLeaf = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLeaf;")
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        float mid = abs(vLeaf.x - .5) * 2.;
        float veins = smoothstep(.86, 1., sin((vLeaf.y - mid * .16) * 62.) * .5 + .5);
        float rib = smoothstep(.06, .0, mid);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12,.24,.05), max(rib, veins * .35 * (1. - mid)));
        diffuseColor.rgb *= gl_FrontFacing ? 1. : 1.5;`,
      );
  };
  return material;
}

/** A blossom petal: thick, waxy, curling back at the tip. */
export function createPetalGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 16);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) * 2;
    const t = position.getY(i) + 0.5;
    const outline = Math.pow(Math.sin(Math.PI * Math.pow(t * 0.96 + 0.02, 0.7)), 0.7);
    const x = across * outline * 0.5;
    // Lies in the xz plane, opening along +x once the group rotates it
    const lift = 0.55 * Math.sin(t * 2.1) - across * across * outline * 0.12;
    position.setXYZ(i, 0.12 + t * 1.95, -lift, x);
  }
  geometry.computeVertexNormals();
  return geometry;
}
