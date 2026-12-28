"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

/** Runs Lenis on GSAP's clock so smooth scroll and scroll animation never drift apart. */
export function SmoothScroll() {
  const lenis = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(MOTION_OK, () => {
      const instance = new Lenis({ lerp: 0.12, anchors: true });
      const tick = (time: number) => instance.raf(time * 1000);
      instance.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      lenis.current = instance;
      return () => {
        gsap.ticker.remove(tick);
        instance.destroy();
        lenis.current = null;
      };
    });
  });

  // A new page has a new height. Stop any leftover glide and measure again.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      lenis.current?.resize();
      lenis.current?.scrollTo(window.scrollY, { immediate: true, force: true });
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
