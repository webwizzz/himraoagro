"use client";

import { useRef, useState } from "react";
import { ScrollBeats } from "@/components/motion/ScrollBeats";
import { year } from "@/content/home";
import { useStageTrack } from "@/hooks/useStageTrack";
import { cn } from "@/lib/cn";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  // Wind the year back: the ripe fruit turns green and shrinks to a dot on its stem
  {
    vh: -0.4,
    to: {
      x: 0.42,
      y: -0.1,
      scale: 1.7,
      grow: 0.13,
      ripe: 0,
      rotX: -0.5,
      rotZ: 0,
      fog: 0,
    },
    portrait: { x: 0.1 },
  },
  // Blossom. The flower hangs down, so it is tipped back to face the camera
  {
    vh: 0,
    to: {
      x: 0,
      y: -0.2,
      scale: 1.25,
      bloom: 1,
      rotX: -1.2,
      rotY: 3.3,
      bg: "#dfe6e2",
    },
    portrait: { y: 0.04, scale: 1.75 },
  },
  { vh: 0.5, to: { rotY: 3.5 } },
  // The petals drop, and what is left swells
  { vh: 0.85, to: { bloom: 2 } },
  {
    vh: 1,
    to: { y: -0.12, scale: 2, grow: 0.3, rotX: 0.1, rotY: 4.4, bg: "#d5e2b4" },
    portrait: { y: 0.06, scale: 2.5 },
  },
  { vh: 1.5, to: { grow: 0.36, rotY: 4.8 } },
  {
    vh: 2,
    to: {
      y: -0.26,
      scale: 1.12,
      grow: 0.85,
      ripe: 0.1,
      rotX: 0.3,
      rotY: 6.1,
      fog: 0.1,
      bg: "#a9c3ab",
    },
    portrait: { y: 0, scale: 1.75 },
  },
  { vh: 2.5, to: { grow: 0.9, ripe: 0.14, rotY: 6.4 } },
  {
    vh: 3,
    to: {
      y: -0.3,
      scale: 1.2,
      grow: 1,
      ripe: 0.5,
      rotX: 0.42,
      rotY: 7.6,
      fog: 0,
      bg: "#ecd59d",
    },
    portrait: { y: -0.02, scale: 1.8 },
  },
  { vh: 3.5, to: { ripe: 0.6, rotY: 7.9 } },
  {
    vh: 4,
    to: {
      scale: 1.38,
      ripe: 1,
      rotX: 0.3,
      rotY: 9.1,
      rotZ: -0.12,
      fog: 0.55,
      bg: "#d3ddd8",
    },
    portrait: { y: -0.02, scale: 1.95 },
  },
  { vh: 4.5, to: { rotY: 9.4 } },
];

const monthNames = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** The kinnow year starts with blossom, so the rail starts in February. */
const rail = Array.from({ length: 12 }, (_, i) => (i + 1) % 12);

export function Year() {
  const section = useRef<HTMLElement>(null);
  const [beat, setBeat] = useState(0);
  useStageTrack(section, track);
  const active: readonly number[] = year[beat].months;

  return (
    <ScrollBeats
      sectionRef={section}
      title="A year in the orchard"
      beats={year}
      tail={0.8}
      onBeat={setBeat}
    >
      <ol
        aria-hidden
        data-extra
        className="absolute inset-x-0 bottom-[5svh] flex justify-between px-gutter text-base font-semibold"
      >
        {rail.map((month) => {
          const on = active.includes(month);
          return (
            <li key={month} className="flex flex-col items-center gap-2">
              <span
                className={cn(
                  "size-2.5 rounded-full bg-current transition-transform duration-500 ease-juice",
                  on ? "scale-150" : "scale-50 opacity-50",
                )}
              />
              <span
                className={cn("transition-opacity duration-500", !on && "opacity-60")}
              >
                {monthNames[month][0]}
                <span className="hidden sm:inline">{monthNames[month].slice(1)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </ScrollBeats>
  );
}
