"use client";

import { useRef } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  {
    vh: 0,
    to: {
      x: 0.5,
      y: 0,
      scale: 1.3,
      leaves: 0,
      open: 1,
      explode: 0.5,
      rotX: 0.8,
      bg: "#dfe8e2",
      fog: 0.4,
    },
    portrait: { x: 0, y: 0.35, scale: 0.9 },
  },
];

export function NotFoundScene() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  return (
    <section
      ref={section}
      className="flex min-h-svh items-center portrait:items-end portrait:pb-24"
    >
      <div className="relative z-10 px-gutter">
        <h1 className="max-w-[10ch] display text-title">Nothing growing here.</h1>
        <p className="mt-6 max-w-[24em] text-lede">
          This page does not exist, or it has moved.
        </p>
        <ButtonLink href="/" className="mt-8">
          Go to the home page
        </ButtonLink>
      </div>
    </section>
  );
}
