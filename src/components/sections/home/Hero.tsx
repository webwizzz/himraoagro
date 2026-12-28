"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { hero } from "@/content/home";
import { useStageTrack } from "@/hooks/useStageTrack";
import { gsap, motion, useGSAP } from "@/lib/gsap";
import { director, type StageKey } from "@/stage/director";
import { stageSettled } from "@/stage/ready";

const slot = "[data-fruit-slot]";
const track: StageKey[] = [
  { vh: 0, anchor: slot, to: { bg: "#d3ddd8", fog: 0.5, rotX: 0.32, rotZ: -0.14 } },
  { vh: 0.12, to: {} },
  {
    vh: 1,
    to: {
      x: 0.5,
      y: 0,
      scale: 2.5,
      rotX: 0.5,
      rotY: 1.6,
      rotZ: 0.12,
      fog: 0.22,
      bg: "#e8eeea",
    },
    portrait: { x: 0.25, y: 0.62, scale: 2.1 },
  },
];

export function Hero() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);

  useGSAP(
    () => {
      const letters = gsap.utils.toArray<HTMLElement>("[data-letter]");
      const mm = gsap.matchMedia();
      mm.add(motion.ok, () => {
        let live = true;
        director.intro.value = 0;
        const intro = gsap
          .timeline({ paused: true })
          .to(director.intro, { value: 1, duration: 2.6, ease: "power2.out" }, 0)
          .from(
            letters,
            {
              "--wdth": 50,
              yPercent: 55,
              autoAlpha: 0,
              duration: 1.6,
              stagger: 0.07,
              ease: "expo.out",
            },
            0.25,
          );
        void stageSettled.then(() => {
          if (live) intro.play();
        });

        const middle = 4;
        gsap
          .timeline({
            defaults: { ease: "power1.in" },
            scrollTrigger: {
              trigger: section.current,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.5,
            },
          })
          .to("[data-spread]", {
            x: (i) => `${(i - middle) * 24}vw`,
            rotate: (i) => (i - middle) * 7,
            y: (i) => `${Math.abs(i - middle) * -3}vh`,
            duration: 1,
          })
          .to("[data-hero-copy]", { autoAlpha: 0, y: -80, duration: 0.45 }, 0.05);

        return () => {
          live = false;
          director.intro.value = 1;
        };
      });
    },
    { scope: section },
  );

  return (
    <section ref={section} className="relative h-[200svh]">
      <div className="stage-behind">
        <div className="stage-pin flex items-center justify-center pb-[12svh]">
          <div
            aria-hidden
            className="flex justify-center display text-[min(20vw,58svh)] leading-[0.8] portrait:flex-col portrait:items-center portrait:gap-[0.06em] portrait:pb-[16svh] portrait:text-[34vw]"
          >
            {[hero.word.slice(0, 3), hero.word.slice(3)].map((half) => (
              <span key={half.join("")} className="flex">
                {half.map((letter, i) => (
                  <span
                    key={i}
                    data-spread
                    className="inline-block will-change-transform"
                  >
                    <span data-letter className="inline-block">
                      {letter === "O" ? (
                        <span
                          data-fruit-slot
                          className="fruit-fallback relative mx-[0.03em] inline-block size-[0.76em] align-[-0.03em]"
                        />
                      ) : (
                        letter
                      )}
                    </span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="stage-front">
        <div className="stage-pin">
          <div
            data-hero-copy
            className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-12 gap-y-6 px-gutter pb-8 sm:pb-12"
          >
            <Reveal
              as="h1"
              delay={0.5}
              className="max-w-[15ch] display text-[clamp(1.9rem,1.1rem+2.6vw,3.6rem)] leading-[1.02] tracking-tight"
            >
              {hero.title}
            </Reveal>
            <div className="max-w-md">
              <Reveal delay={0.7} className="text-lede text-pretty">
                {hero.body}
              </Reveal>
              <ButtonLink href="/contact" className="mt-6">
                {hero.cta}
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
