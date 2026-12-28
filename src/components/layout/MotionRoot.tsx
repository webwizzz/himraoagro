"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { gsap, motion, ScrollTrigger } from "@/lib/gsap";
import { setLenis } from "@/lib/scroll";
import { director } from "@/stage/director";

/**
 * The site's one animation loop. Order matters: scroll moves first, then the
 * director works out the pose, then the engine (added by StageCanvas) draws it.
 */
export function MotionRoot() {
  useEffect(() => {
    let lenis: Lenis | null = null;
    if (window.matchMedia(motion.ok).matches) {
      lenis = new Lenis({ lerp: 0.11, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.lagSmoothing(0);
    }
    setLenis(lenis);

    const tick = (time: number, delta: number) => {
      lenis?.raf(time * 1000);
      director.update(Math.min(delta / 1000, 0.05));
    };
    gsap.ticker.add(tick);

    const observer = new ResizeObserver(director.invalidate);
    observer.observe(document.body);
    window.addEventListener("resize", director.invalidate);
    return () => {
      gsap.ticker.remove(tick);
      observer.disconnect();
      window.removeEventListener("resize", director.invalidate);
      lenis?.destroy();
      setLenis(null);
    };
  }, []);
  return null;
}
