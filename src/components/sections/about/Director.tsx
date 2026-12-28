"use client";

import Image from "next/image";
import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Fact } from "@/components/ui/Fact";
import { director as person } from "@/content/about";
import { known } from "@/content/pending";
import { useStageTrack } from "@/hooks/useStageTrack";
import { gsap, motion, useGSAP } from "@/lib/gsap";
import type { StageKey } from "@/stage/director";

const track: StageKey[] = [
  { vh: -0.7, to: { bg: "#e8eeea" } },
  { vh: -0.15, to: { bg: "#ffcf80", fog: 0 } },
  { at: 1, vh: -0.75, to: {} },
];

export function Director() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(motion.ok, () => {
        const scrollTrigger = {
          trigger: "[data-portrait]",
          start: "top bottom",
          end: "bottom top",
          scrub: 0.5,
        };
        gsap.fromTo(
          "[data-portrait-inner]",
          { yPercent: -9 },
          { yPercent: 9, ease: "none", scrollTrigger },
        );
        gsap.fromTo(
          "[data-portrait]",
          { clipPath: "inset(32% 30% 32% 30% round 50%)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 6%)",
            duration: 1.5,
            ease: "expo.out",
            scrollTrigger: { trigger: "[data-portrait]", start: "top 78%", once: true },
          },
        );
      });
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      className="relative z-10 grid items-center gap-12 px-gutter py-[16svh] lg:grid-cols-12"
    >
      <div
        data-portrait
        className="relative aspect-4/5 w-full max-w-lg overflow-hidden rounded-[2rem] bg-kinnow lg:col-span-5"
      >
        <div data-portrait-inner className="absolute inset-[-10%_0]">
          {person.portrait ? (
            <Image
              src={person.portrait}
              alt={`Portrait of ${known(person.name) ?? "the director"}`}
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-10 text-center text-lede">
              <Fact value={{ pending: "Director's portrait, 4:5" }} />
            </div>
          )}
        </div>
      </div>

      <figure className="lg:col-span-6 lg:col-start-7">
        <Reveal
          as="blockquote"
          className="display text-[clamp(1.9rem,1rem+2.9vw,3.9rem)] leading-[1.06] tracking-tight"
        >
          <Fact value={person.quote} />
        </Reveal>
        <figcaption className="mt-10">
          <h2 className="text-2xl font-bold">
            <Fact value={person.name} />
          </h2>
          <p className="mt-1 text-lg">
            <Fact value={person.role} />
          </p>
        </figcaption>
        <Reveal className="mt-6 max-w-[32em] text-lg leading-relaxed">
          <Fact value={person.bio} />
        </Reveal>
      </figure>
    </section>
  );
}
