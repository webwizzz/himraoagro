"use client";

import { useEffect, useRef } from "react";
import { gsap, motion } from "@/lib/gsap";
import { setStage } from "@/stage/ready";

/** How long a slow connection may hold up the opening, in milliseconds */
const PATIENCE = 2500;

/** Loads three.js after first paint and hands it the page's only canvas. */
export function StageCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    let cleanup = () => {};
    const patience = setTimeout(() => setStage("off"), PATIENCE);

    (async () => {
      try {
        const { Engine } = await import("@/stage/engine");
        if (cancelled) return;
        const engine = new Engine(canvas, {
          detail: window.matchMedia("(min-width: 900px)").matches ? "high" : "low",
          reducedMotion: window.matchMedia(motion.reduced).matches,
        });
        cleanup = () => engine.dispose();
        await engine.start();
        if (cancelled) return;

        const tick = (_: number, delta: number) =>
          engine.frame(Math.min(delta / 1000, 0.05));
        const move = (e: PointerEvent) => engine.setPointer(e.clientX, e.clientY);
        const lost = (e: Event) => {
          e.preventDefault();
          gsap.ticker.remove(tick);
          setStage("off");
        };
        const restored = () => {
          gsap.ticker.add(tick);
          setStage("on");
        };
        const resize = new ResizeObserver(engine.resize);
        resize.observe(canvas);
        window.addEventListener("pointermove", move, { passive: true });
        document.documentElement.addEventListener("pointerleave", engine.clearPointer);
        canvas.addEventListener("webglcontextlost", lost);
        canvas.addEventListener("webglcontextrestored", restored);
        gsap.ticker.add(tick);
        clearTimeout(patience);
        setStage("on");

        cleanup = () => {
          gsap.ticker.remove(tick);
          resize.disconnect();
          window.removeEventListener("pointermove", move);
          document.documentElement.removeEventListener(
            "pointerleave",
            engine.clearPointer,
          );
          canvas.removeEventListener("webglcontextlost", lost);
          canvas.removeEventListener("webglcontextrestored", restored);
          delete document.documentElement.dataset.stage;
          engine.dispose();
        };
      } catch (error) {
        // No WebGL: the page still works, with a photograph standing in.
        console.warn("3D stage unavailable", error);
        clearTimeout(patience);
        setStage("off");
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(patience);
      cleanup();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[5] h-lvh w-full"
    />
  );
}
