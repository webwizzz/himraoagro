"use client";

import { useRef } from "react";
import { cn } from "@/lib/cn";
import { gsap, motion, useGSAP } from "@/lib/gsap";

/** A word whose letters widen near the cursor and squeeze their neighbours. */
export function ElasticWord({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const letters = gsap.utils.toArray<HTMLElement>("span", el);
      const mm = gsap.matchMedia();
      mm.add(motion.ok, () => {
        gsap.from(letters, {
          "--wdth": 50,
          yPercent: 60,
          stagger: 0.05,
          duration: 1.4,
          ease: "elastic.out(1, 0.6)",
          scrollTrigger: { trigger: el, start: "top 95%", once: true },
        });
      });
      mm.add(`${motion.ok} and (hover: hover)`, () => {
        const move = (e: PointerEvent) => {
          const box = el.getBoundingClientRect();
          const at = ((e.clientX - box.left) / box.width) * letters.length - 0.5;
          const pull = letters.map((_, i) => Math.exp(-((i - at) ** 2) / 1.4));
          const mean = pull.reduce((a, b) => a + b, 0) / pull.length;
          // Widths are zero-sum, so the word never outgrows its line.
          letters.forEach((letter, i) =>
            gsap.to(letter, {
              "--wdth": gsap.utils.clamp(50, 150, 92 + (pull[i] - mean) * 62),
              duration: 0.6,
              overwrite: "auto",
            }),
          );
        };
        const leave = () =>
          gsap.to(letters, { "--wdth": 92, duration: 1.2, ease: "elastic.out(1, 0.5)" });
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        return () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerleave", leave);
        };
      });
    },
    { scope: ref },
  );

  return (
    <div
      ref={ref}
      aria-hidden
      className={cn("flex justify-between display leading-[0.8] select-none", className)}
    >
      {[...text].map((letter, i) => (
        <span
          key={i}
          className="inline-block"
          style={{ "--wdth": 92 } as React.CSSProperties}
        >
          {letter}
        </span>
      ))}
    </div>
  );
}
