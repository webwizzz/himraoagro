"use client";

import { useRef } from "react";
import { gsap, motion, useGSAP } from "@/lib/gsap";

/** Pulls an element a little way towards the cursor while hovered. */
export function useMagnetic<T extends HTMLElement>(strength = 0.25) {
  const ref = useRef<T>(null);
  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add(`${motion.ok} and (hover: hover)`, () => {
      const x = gsap.quickTo(el, "x", { duration: 0.6 });
      const y = gsap.quickTo(el, "y", { duration: 0.6 });
      const move = (e: PointerEvent) => {
        const box = el.getBoundingClientRect();
        x((e.clientX - box.left - box.width / 2) * strength);
        y((e.clientY - box.top - box.height / 2) * strength);
      };
      const leave = () => {
        x(0);
        y(0);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    });
  });
  return ref;
}
