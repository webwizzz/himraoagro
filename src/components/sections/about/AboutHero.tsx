"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { aboutHero } from "@/content/about";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  { vh: 0, to: { orchard: 1, walk: 0, fog: 0.25, scale: 0, bg: "#cfdad4" } },
  { vh: 0.8, to: { walk: 1.8 } },
  { at: 1, vh: -0.35, to: { walk: 3, orchard: 0, fog: 0.1, bg: "#e8eeea" } },
];

export function AboutHero() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  return (
    <section ref={section} className="relative h-[190svh]">
      <div className="stage-front">
        <div className="stage-pin">
          <div className="absolute inset-x-0 top-[13svh] px-gutter">
            <Reveal
              as="h1"
              className="max-w-[14ch] display text-[clamp(3rem,1rem+7.2vw,8.5rem)] leading-[0.92] tracking-[-0.03em]"
            >
              {aboutHero.title}
            </Reveal>
            <Reveal delay={0.25} className="mt-6 max-w-[25em] text-lede text-pretty">
              {aboutHero.body}
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
