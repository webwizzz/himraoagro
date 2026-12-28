"use client";

import { useRef } from "react";
import { ScrollBeats } from "@/components/motion/ScrollBeats";
import { anatomy } from "@/content/home";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";

const dark = "#0e2417";
const track: StageKey[] = [
  {
    vh: 0,
    to: {
      x: 0,
      y: -0.26,
      scale: 1.5,
      rotX: 0.35,
      rotY: 10.4,
      rotZ: 0.1,
      fog: 0,
      bg: dark,
      tone: "dark",
    },
    portrait: { scale: 1.95, y: -0.05 },
  },
  { vh: 0.3, to: { leaves: 1 } },
  { vh: 0.6, to: { leaves: 0, open: 0, rotY: 11 } },
  {
    vh: 1.1,
    to: { x: -0.1, open: 0.85, rotX: 0.62, rotY: 11.7, rotZ: 0, scale: 1, y: -0.2 },
    portrait: { x: 0, scale: 0.95, y: 0 },
  },
  { vh: 1.5, to: { open: 1, explode: 0.45, rotX: 0.8, rotY: 12.3 } },
  {
    vh: 2,
    to: { x: 0.1, explode: 1, rotX: 0.95, rotY: 13, scale: 1.05 },
    portrait: { x: 0, scale: 0.95 },
  },
  { vh: 2.6, to: { flood: 0, rotY: 13.6 } },
  { vh: 3.05, to: { flood: 0.9, explode: 1.35, rotY: 14.2 } },
  { vh: 3.15, to: { flood: 1, tone: "light" } },
  { vh: 3.17, to: { scale: 0 } },
];

export function Anatomy() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  return (
    <ScrollBeats
      sectionRef={section}
      title="Inside a kinnow"
      beats={anatomy}
      tail={1.25}
      className="text-frost"
      captionClassName={(i) => (i % 2 ? "right-0" : "left-0")}
    />
  );
}
