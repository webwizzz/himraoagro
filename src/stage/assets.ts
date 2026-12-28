import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const FACES = ["px", "nx", "py", "ny", "pz", "nz"] as const;

const { useWorkers: startWorkers } = MeshoptDecoder;

/** Texture sizes to download. Phones get half the resolution. */
export type Tier = "lg" | "sm";

/** Loads what blender/pack.mjs wrote to public/models. */
export class Assets {
  private gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private bitmaps = new THREE.ImageBitmapLoader();

  constructor(
    private tier: Tier,
    private anisotropy: number,
  ) {
    // Geometry is unpacked off the main thread, so scrolling never waits for it
    startWorkers(1);
    this.bitmaps.setOptions({
      imageOrientation: "none",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
  }

  private image(name: string) {
    return this.bitmaps.loadAsync(`/models/${this.tier}/${name}.avif`);
  }

  private finish<T extends THREE.Texture>(texture: T, color: boolean) {
    texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.flipY = false;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = this.anisotropy;
    texture.needsUpdate = true;
    return texture;
  }

  async texture(name: string, color = false) {
    return this.finish(new THREE.Texture(await this.image(name)), color);
  }

  async cube(name: string, color = false) {
    const faces = await Promise.all(FACES.map((face) => this.image(`${name}-${face}`)));
    return this.finish(new THREE.CubeTexture(faces), color);
  }

  /** The three images every baked asset has. */
  async baked(name: string) {
    const [light, direction, normal] = await Promise.all([
      this.texture(`${name}-light`, true),
      this.texture(`${name}-dir`),
      this.texture(`${name}-normal`),
    ]);
    return { light, direction, normal };
  }

  /** A whole GLB: meshes by name, and its animation clips. */
  async model(name: string) {
    const { scene, animations } = await this.gltf.loadAsync(`/models/${name}.glb`);
    scene.updateMatrixWorld(true);
    const meshes: Record<string, THREE.Mesh> = {};
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes[o.name] = o;
    });
    return { scene, meshes, animations };
  }

  /** Just the geometries of a GLB, moved to where they sit in the scene. */
  async geometries(name: string) {
    const { meshes } = await this.model(name);
    const found: Record<string, THREE.BufferGeometry> = {};
    for (const [key, mesh] of Object.entries(meshes)) {
      if (!mesh.matrixWorld.equals(IDENTITY))
        mesh.geometry.applyMatrix4(mesh.matrixWorld);
      found[key] = mesh.geometry;
    }
    return found;
  }
}

const IDENTITY = new THREE.Matrix4();
