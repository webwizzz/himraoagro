"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Fact } from "@/components/ui/Fact";
import { farm } from "@/content/about";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  { vh: -0.25, to: { bg: "#cfdad4", orchard: 0, walk: 0 } },
  { vh: 0.12, to: { orchard: 1, walk: 1, fog: 0.2 } },
  { at: 1, vh: -1.1, to: { orchard: 1, walk: 5.5 } },
  { at: 1, vh: -0.76, to: { orchard: 0, walk: 6, fog: 0 } },
];

export function Farm() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  return (
    <section ref={section} className="relative">
      <div className="relative z-10 min-h-[120svh] px-gutter pt-[13svh]">
        <Reveal as="h2" className="max-w-[16ch] display text-title">
          {farm.title}
        </Reveal>
        <Reveal className="mt-6 max-w-[28em] text-lede text-pretty">{farm.body}</Reveal>
      </div>
      <dl className="relative z-10 px-gutter pb-[45svh]">
        {farm.facts.map(({ label, value }) => (
          <div
            key={label}
            className="mb-3 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-1 rounded-3xl bg-frost px-6 py-5 sm:px-9 sm:py-7"
          >
            <dt className="text-lede">{label}</dt>
            <dd className="display text-[clamp(1.75rem,1rem+2.4vw,3.5rem)] leading-tight">
              <Fact value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
