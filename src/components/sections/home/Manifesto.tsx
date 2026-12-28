"use client";

import { useRef } from "react";
import { manifesto } from "@/content/home";
import { useStageTrack } from "@/hooks/useStageTrack";
import { gsap, motion, SplitText, useGSAP } from "@/lib/gsap";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  {
    at: 0,
    to: {
      x: 0.74,
      y: -0.06,
      scale: 2.6,
      rotY: 1.95,
      rotX: 0.4,
      fog: 0.15,
      bg: "#e8eeea",
    },
    portrait: { x: 0.3, y: 0.66, scale: 2 },
  },
  {
    at: 1,
    vh: -1,
    to: { x: 0.82, y: 0.06, scale: 2.8, rotY: 2.55, rotX: 0.62, rotZ: 0.2 },
    portrait: { x: -0.3, y: 0.7, scale: 2 },
  },
];

export function Manifesto() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(motion.ok, () => {
        const split = SplitText.create("[data-manifesto]", { type: "words" });
        gsap.fromTo(
          split.words,
          { opacity: 0.16 },
          {
            opacity: 1,
            stagger: 0.1,
            duration: 0.3,
            ease: "none",
            scrollTrigger: {
              trigger: section.current,
              start: "top 35%",
              end: "bottom bottom",
              scrub: 0.4,
            },
          },
        );
        return () => split.revert();
      });
    },
    { scope: section },
  );

  return (
    <section ref={section} className="relative h-[230svh]">
      <div className="stage-front">
        <div className="stage-pin flex items-center portrait:items-end portrait:pb-[9svh]">
          <p
            data-manifesto
            className="max-w-[17em] px-gutter text-[clamp(1.75rem,0.9rem+2.6vw,3.6rem)] leading-[1.12] font-semibold tracking-tight text-pretty landscape:w-[58vw]"
          >
            {manifesto}
          </p>
        </div>
      </div>
    </section>
  );
}
