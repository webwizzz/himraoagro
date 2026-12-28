"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { gsap, motion, SplitText, useGSAP } from "@/lib/gsap";

export type Beat = { id: string; word: string; body: string; when?: string };

/**
 * A pinned sequence. Each beat gets one viewport of scroll: its word sits
 * behind the fruit, its caption in front. `tail` is extra scroll at the end for
 * the stage to finish what it is doing.
 */
export function ScrollBeats({
  sectionRef,
  title,
  beats,
  tail = 0.7,
  className,
  captionClassName,
  children,
  onBeat,
}: {
  sectionRef: RefObject<HTMLElement | null>;
  title: string;
  beats: readonly Beat[];
  tail?: number;
  className?: string;
  captionClassName?: (index: number) => string;
  children?: ReactNode;
  onBeat?: (index: number) => void;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const travel = beats.length - 1 + tail;

  useGSAP(
    () => {
      const words = gsap.utils.toArray<HTMLElement>("[data-word]", scope.current);
      const captions = gsap.utils.toArray<HTMLElement>("[data-caption]", scope.current);
      const mm = gsap.matchMedia();

      mm.add({ ok: motion.ok, reduced: motion.reduced }, (context) => {
        const moves = context.conditions?.ok;
        let current = -1;
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: moves ? 0.6 : true,
            onUpdate: (self) => {
              const beat = Math.min(
                beats.length - 1,
                Math.max(0, Math.floor(self.progress * travel + 0.3)),
              );
              if (beat !== current) onBeat?.((current = beat));
            },
          },
        });

        words.forEach((word, i) => {
          const start = i === 0 ? 0 : i - 0.22;
          const split = moves
            ? SplitText.create(word, { type: "chars", aria: "none" })
            : null;
          if (split) {
            tl.fromTo(
              split.chars,
              { "--wdth": 50, yPercent: 70, autoAlpha: 0 },
              {
                "--wdth": 108,
                yPercent: 0,
                autoAlpha: 1,
                duration: 0.24,
                stagger: 0.024,
                ease: "power2.out",
              },
              start,
            ).to(
              split.chars,
              {
                "--wdth": 50,
                yPercent: -70,
                autoAlpha: 0,
                duration: 0.2,
                stagger: 0.016,
                ease: "power2.in",
              },
              i + 0.48,
            );
          } else {
            tl.fromTo(word, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, start).to(
              word,
              { autoAlpha: 0, duration: 0.15 },
              i + 0.55,
            );
          }
          tl.fromTo(
            captions[i],
            { autoAlpha: 0, y: moves ? 50 : 0 },
            { autoAlpha: 1, y: 0, duration: 0.2, ease: "power2.out" },
            start + 0.1,
          ).to(
            captions[i],
            { autoAlpha: 0, y: moves ? -40 : 0, duration: 0.16, ease: "power2.in" },
            i + 0.52,
          );
        });
        const extra = gsap.utils.toArray<HTMLElement>("[data-extra]", scope.current);
        if (extra.length) tl.to(extra, { autoAlpha: 0, duration: 0.2 }, travel - 0.25);
        // Pad to the full scroll distance so beat i lands at i viewports.
        tl.set({}, {}, travel);
      });
    },
    { scope, dependencies: [travel] },
  );

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      className={cn("relative", className)}
      style={{ height: `${(travel + 1) * 100}svh` }}
    >
      <div ref={scope}>
        <div className="stage-behind" aria-hidden>
          <div className="stage-pin">
            {beats.map((beat) => (
              <p
                key={beat.id}
                data-word
                className="absolute inset-0 flex items-start justify-center pt-[13svh] display leading-none whitespace-nowrap"
                // Long words shrink just enough to stay on one line
                style={{
                  fontSize: `min(${Math.min(17.5, 126 / beat.word.length)}vw, 38svh)`,
                }}
              >
                {beat.word}
              </p>
            ))}
          </div>
        </div>
        <div className="stage-front">
          <div className="stage-pin">
            {beats.map((beat, i) => (
              <div
                key={beat.id}
                data-caption
                className={cn(
                  "absolute bottom-[17svh] max-w-[calc(27rem+var(--gutter))] px-gutter",
                  captionClassName?.(i),
                )}
              >
                <h3 className="text-xl font-bold">
                  <span className={beat.when ? "sr-only" : undefined}>{beat.word}</span>
                  {beat.when}
                </h3>
                <p className="mt-2 text-lede text-pretty">{beat.body}</p>
              </div>
            ))}
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
