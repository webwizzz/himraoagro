"use client";

// Temporary: a bench for comparing browser shading with Cycles. Not shipped.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Assets } from "@/stage/assets";
import { Lighting } from "@/stage/lighting";

export type Params = {
  get(k: string, d: string): string;
  num(k: string, d: number): number;
};
export type Bench = {
  assets: Assets;
  lighting: Lighting;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Turned by ?r=x,y,z, the same Euler angles as `root.rotation_euler` in Blender */
  root: THREE.Group;
};
/** Loads things into the bench, returns a function that applies new parameters. */
export type Setup = (bench: Bench, first: Params) => Promise<(p: Params) => void>;

const parse = (query: string): Params => {
  const q = new URLSearchParams(query);
  return { get: (k, d) => q.get(k) ?? d, num: (k, d) => Number(q.get(k) ?? d) };
};

/**
 * Shared parameters: r (Blender euler), z (camera distance), cy (camera height),
 * night (0 or 1), bg (hex), dpr, tier (lg or sm).
 */
export function LabCanvas({ setup }: { setup: Setup }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const first = parse(location.search);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(first.num("dpr", 1));
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    const lighting = new Lighting(renderer);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.1, 80);
    const root = new THREE.Group();
    root.matrixAutoUpdate = false;
    scene.add(root);
    const assets = new Assets(first.get("tier", "lg") as "lg", 8);
    const bench = { assets, lighting, renderer, scene, camera, root };
    const toWeb = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const fromWeb = toWeb.clone().invert();

    void setup(bench, first).then((apply) => {
      const show = (query: string) => {
        const p = parse(query);
        const night = p.num("night", 0);
        canvas.style.background = `#${p.get("bg", night ? "0e2417" : "d3ddd8")}`;
        lighting.setMood(night);
        camera.position.set(0, p.num("cy", 0.12), p.num("z", 6.6));
        const e = p.get("r", "0.32,0.10,0").split(",").map(Number);
        const turn = new THREE.Euler(e[0], e[1], e[2], "ZYX");
        root.matrix
          .copy(toWeb)
          .multiply(new THREE.Matrix4().makeRotationFromEuler(turn))
          .multiply(fromWeb);
        root.matrixWorldNeedsUpdate = true;
        apply(p);
        renderer.render(scene, camera);
      };
      const bench = (query: string, frames = 60) => {
        show(query);
        const gl = renderer.getContext();
        const px = new Uint8Array(4);
        const start = performance.now();
        for (let i = 0; i < frames; i++) renderer.render(scene, camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const ms = (performance.now() - start) / frames;
        const { calls, triangles } = renderer.info.render;
        return { ms: +ms.toFixed(2), calls, triangles };
      };
      Object.assign(window, { lab: { show, bench } });
      show(location.search);
      show(location.search);
      document.title = "ready";
    });
    return () => renderer.dispose();
  }, [setup]);
  return (
    <canvas
      ref={ref}
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 9999,
      }}
    />
  );
}
