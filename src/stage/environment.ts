import * as THREE from "three";

/**
 * A foggy-morning light setup baked to an environment map, so reflections on
 * the rind come from soft sky panels and no HDR file has to be downloaded.
 */
export function createEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const panel = (
    color: string,
    intensity: number,
    size: [number, number],
    position: [number, number, number],
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ color: "#56645c", side: THREE.BackSide }),
  );
  scene.add(shell);
  panel("#f2fbff", 5, [9, 6], [-6, 9, 5]);
  panel("#ffe2b8", 6, [3, 9], [10, 3, -3]);
  panel("#dbe9e4", 1.6, [16, 5], [0, 2, 12]);
  panel("#14261a", 1, [20, 20], [0, -9, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return target.texture;
}
