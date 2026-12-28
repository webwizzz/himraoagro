import * as THREE from "three";
import { director } from "./director";
import type { StageState } from "./state";

/** One group of models, fetched when the page gets near a pose that shows it. */
export type Part = {
  shownIn: (state: StageState) => boolean;
  /** Fetches and builds it. `place` puts the finished object on the stage. */
  load: () => Promise<{ object: THREE.Object3D; place: () => void }>;
};

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function texturesOf(object: THREE.Object3D) {
  const found = new Set<THREE.Texture>();
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const { value } of Object.values((o.material as THREE.ShaderMaterial).uniforms))
      if (value instanceof THREE.Texture && !value.isRenderTargetTexture)
        found.add(value);
  });
  return found;
}

/**
 * Brings models in, nearest pose first, without ever holding up a frame:
 * textures go to the GPU one per frame, and shaders compile in the background.
 */
export class Loader {
  private waiting: Set<Part>;
  private busy = false;
  private stopped = false;
  /** Set once frames are being drawn */
  private live = false;
  private rehearsals: (() => void)[] = [];
  private failures = new Map<Part, number>();

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.Camera,
    parts: Part[],
  ) {
    this.waiting = new Set(parts);
  }

  /** Everything the page shows right now, or is about to. */
  async start() {
    const near = [...this.waiting].filter(
      (part) => director.distance(part.shownIn) < 0.5,
    );
    await Promise.all(near.map((part) => this.bring(part)));
    this.live = true;
  }

  /** Call at the start of every frame, before drawing. */
  update() {
    this.rehearsals.shift()?.();
    if (this.busy || this.waiting.size === 0) return;
    let nearest: Part | null = null;
    let distance = Infinity;
    for (const part of this.waiting) {
      const d = director.distance(part.shownIn);
      if (d < distance) [nearest, distance] = [part, d];
    }
    const part = nearest;
    if (part) this.bring(part).catch((error) => this.retry(part, error));
  }

  /** A connection that drops gets two more chances, a little later. */
  private retry(part: Part, error: unknown) {
    const failed = (this.failures.get(part) ?? 0) + 1;
    this.failures.set(part, failed);
    if (failed > 2) console.warn("3D model unavailable", error);
    else setTimeout(() => this.waiting.add(part), failed * 3000);
  }

  private async bring(part: Part) {
    this.waiting.delete(part);
    this.busy = true;
    try {
      const { object, place } = await part.load();
      for (const texture of texturesOf(object)) {
        await nextFrame();
        if (this.stopped) return;
        this.renderer.initTexture(texture);
      }
      await this.renderer.compileAsync(object, this.camera, this.scene);
      if (this.stopped) return;
      await this.rehearse(object);
      place();
    } finally {
      this.busy = false;
    }
  }

  /** Draws a new model into a single pixel, so the GPU is ready for it. */
  private rehearse(object: THREE.Object3D) {
    const { renderer, camera } = this;
    const draw = () => {
      const { x, y } = renderer.getSize(new THREE.Vector2());
      renderer.setViewport(0, 0, 1, 1);
      renderer.render(object as THREE.Scene, camera);
      renderer.setViewport(0, 0, x, y);
    };
    if (!this.live) return draw();
    // The canvas shows whatever was drawn last, so this has to go before a frame
    return new Promise<void>((resolve) => {
      this.rehearsals.push(() => {
        draw();
        resolve();
      });
    });
  }

  stop() {
    this.stopped = true;
  }
}
