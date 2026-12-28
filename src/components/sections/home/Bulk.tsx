"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { bulk } from "@/content/home";
import { useStageTrack } from "@/hooks/useStageTrack";
import { gsap, motion, useGSAP } from "@/lib/gsap";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  {
    vh: -0.48,
    to: { flood: 1, bg: "#ff8a12", scale: 0, open: 0, explode: 0, tone: "light" },
  },
  { vh: -0.35, to: { flood: 2, leaves: 1 } },
  { vh: 0.35, to: {} },
  { vh: 0.75, to: { bg: "#dfe7e2", flood: 2 } },
  { vh: 0.76, to: { flood: 0 } },
  { vh: 0.8, to: { pile: 1 } },
  { at: 1, vh: -0.75, to: {} },
  { at: 1, vh: -0.6, to: { pile: 0 } },
];

export function Bulk() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(motion.ok, () => {
        gsap.fromTo(
          "[data-load]",
          { "--wdth": 50 },
          {
            "--wdth": 125,
            ease: "none",
            stagger: 0.12,
            scrollTrigger: {
              trigger: section.current,
              start: "top 90%",
              end: "top top",
              scrub: 0.5,
            },
          },
        );
      });
    },
    { scope: section },
  );

  return (
    <section ref={section} className="relative -mt-[55svh]">
      <div className="relative z-10 flex min-h-svh flex-col justify-center px-gutter py-24">
        <h2 className="display text-[clamp(3.25rem,14.5vw,16rem)] leading-[0.86] tracking-[-0.03em]">
          {bulk.title.split(/ (?=the)/).map((line) => (
            <span key={line} data-load className="block whitespace-nowrap">
              {line}{" "}
            </span>
          ))}
        </h2>
        <Reveal className="mt-10 max-w-[30em] text-lede text-pretty">{bulk.body}</Reveal>
      </div>

      <div className="relative z-10 min-h-[190svh] px-gutter pt-[16svh]">
        <h3 className="sr-only">Who buys from us</h3>
        <ul className="sticky top-[14svh]">
          {bulk.buyers.map((buyer) => (
            <li
              key={buyer.name}
              className="flex flex-wrap items-baseline justify-between gap-x-10 border-t-2 border-ink py-4 last:border-b-2 sm:py-5"
            >
              <Reveal as="span" className="block display text-title">
                {buyer.name}
              </Reveal>
              <span className="text-lede">{buyer.note}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
