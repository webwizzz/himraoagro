"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { next } from "@/content/home";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  {
    vh: -0.6,
    to: { x: 0.5, y: -1.6, scale: 0.3, ripe: 0, rotX: 0.2, rotY: 0, rotZ: 0.2 },
    portrait: { x: 0, y: -1.6 },
  },
  {
    vh: -0.15,
    to: { y: 0.05, scale: 0.95, bg: "#0e2417", tone: "dark" },
    portrait: { y: 0.42, scale: 0.9 },
  },
  { at: 1, vh: -0.9, to: { rotY: 1.6, ripe: 0.3, scale: 1.2 }, portrait: { scale: 1.1 } },
];

export function Next() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  return (
    <section
      ref={section}
      className="flex min-h-[125svh] items-center text-frost portrait:items-end portrait:pb-[24svh]"
    >
      <div className="relative z-10 px-gutter">
        <Reveal as="h2" className="max-w-[9ch] display text-title">
          {next.title}
        </Reveal>
        <Reveal className="mt-8 max-w-[26em] text-lede text-pretty">{next.body}</Reveal>
        <ButtonLink href="/contact?topic=next-fruit" tone="kinnow" className="mt-10">
          {next.cta}
        </ButtonLink>
      </div>
    </section>
  );
}
