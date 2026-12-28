"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Fact } from "@/components/ui/Fact";
import { location } from "@/content/about";
import { known } from "@/content/pending";
import { contact } from "@/content/site";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";

const pin = "[data-pin]";
// The kinnow drops out of the sky and lands as the map pin.
const track: StageKey[] = [
  {
    vh: -0.75,
    to: { orchard: 0, x: 0.5, y: 1.5, scale: 0.8, rotX: 0.2, rotZ: 0.5, ripe: 1 },
  },
  {
    vh: -0.35,
    to: { bg: "#0e2417", tone: "dark" },
  },
  {
    vh: -0.12,
    anchor: pin,
    to: { rotX: 0.35, rotY: 2, rotZ: -0.1 },
  },
  { at: 1, vh: -0.95, to: { rotY: 3 } },
];

export function Location() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  const maps = known(contact.mapsUrl);
  return (
    <section
      ref={section}
      className="flex min-h-[115svh] items-center py-[14svh] text-frost"
    >
      <div className="relative grid w-full items-center gap-16 px-gutter lg:grid-cols-2">
        <div className="relative z-10">
          <Reveal as="h2" className="max-w-[10ch] display text-title">
            {location.title}
          </Reveal>
          <Reveal className="mt-6 max-w-[26em] text-lede text-pretty">
            {location.body}
          </Reveal>
          <address className="mt-10 max-w-md text-lede not-italic">
            <Fact value={contact.address} />
          </address>
          <p className="mt-6 text-lg">
            {maps ? (
              <a
                href={maps}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline underline-offset-4"
              >
                Open in Google Maps
              </a>
            ) : (
              <Fact value={contact.mapsUrl} />
            )}
          </p>
        </div>
        <div aria-hidden className="relative mx-auto aspect-square w-full max-w-md">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute inset-x-0 top-1/2 aspect-[2.6/1] animate-[ripple_4.5s_linear_infinite] rounded-[50%] border-2 border-kinnow"
              style={{ animationDelay: `${i * -1.5}s` }}
            />
          ))}
          <span
            data-pin
            className="fruit-fallback absolute top-[32%] left-1/2 size-[38%] -translate-x-1/2"
          />
        </div>
      </div>
    </section>
  );
}
