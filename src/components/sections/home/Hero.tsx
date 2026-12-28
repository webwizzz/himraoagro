"use client";

import Image from "next/image";
import { useRef } from "react";
import { KinnowSequence, type KinnowHandle } from "@/components/motion/KinnowSequence";
import { ButtonLink } from "@/components/ui/Button";
import { hero } from "@/content/home";
import { photos } from "@/content/images";
import { DESKTOP, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

/**
 * The photo's horizon sits 53% down the picture. The frame below pins that line
 * to 70% of the screen at every size, so the kinnow always rises from behind it.
 */
const horizonFrame =
  "absolute top-[70svh] left-1/2 aspect-[2200/1290] h-[max(134svh,59vw)] -translate-x-1/2 -translate-y-[53%]";

const { dawnField } = photos;

/** Asks for less than the frame's true width. The photo is soft fog, so nobody can tell. */
const dawnSizes = "(min-width: 64rem) 110vw, 90vh";

/** Where the kinnow sits inside its square frames, as shares of the frame's width. */
const ART = { height: 0.67, width: 0.81, centreX: 0.525, centreY: 0.435 };

/** Below desktop: the place and size that fill the space above the words. */
function restAboveWords(stage: HTMLElement) {
  const fruit = stage.querySelector<HTMLElement>(".hero-fruit")!;
  const words = stage.querySelector<HTMLElement>(".hero-words")!;
  const size = fruit.offsetWidth;
  const margin = Math.max(16, stage.clientHeight * 0.03);
  const space = words.getBoundingClientRect().top - stage.getBoundingClientRect().top;
  const scale = Math.min(
    (space - margin * 2) / (size * ART.height),
    (stage.clientWidth - 16) / (size * ART.width),
    1.2,
  );
  return {
    x: (0.5 - ART.centreX) * size * scale,
    // offsetTop is the frame's centre, because the frame is pulled up by half its height.
    y: space / 2 - fruit.offsetTop + (0.5 - ART.centreY) * size * scale,
    scale,
  };
}

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const kinnow = useRef<KinnowHandle>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add({ motion: MOTION_OK, desktop: DESKTOP }, ({ conditions }) => {
        // Without motion the scene stays on its first frame.
        if (!conditions?.motion) return;
        const { desktop } = conditions;
        const stage = section.current!.querySelector<HTMLElement>(".hero-stage")!;
        const risen = () => -stage.clientHeight * 0.24;
        const rest = () =>
          desktop
            ? { x: stage.clientWidth * 0.23, y: -stage.clientHeight * 0.2, scale: 1.2 }
            : restAboveWords(stage);
        // On phones the words sit under the fruit, so they wait until it has moved clear.
        const move = desktop ? { at: 0.45, duration: 0.4 } : { at: 0.4, duration: 0.2 };
        const wordsAt = desktop ? 0.5 : 0.6;

        // Said outright, because GSAP only recognises the centring in the class names
        // when the sizes happen to round evenly. At 390px wide, they do not.
        gsap.set(".hero-fruit", { xPercent: -50, yPercent: -50, x: 0, y: 0 });
        // Hidden up front, so no word can show before its turn.
        gsap.set(".hero-statement span", { opacity: 0, y: 24 });

        // The fruit turns through the whole scene. Also set on refresh, so a page
        // reloaded part way down shows the right side of it.
        const turn = ({ progress }: { progress: number }) => kinnow.current?.setProgress(progress);

        const timeline = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section.current,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: turn,
            onRefresh: turn,
          },
        });

        // Both moves state where they start, so measuring the page again part way
        // through a scroll cannot change it.
        timeline
          // Sunrise: up from behind the field.
          .fromTo(
            ".hero-fruit",
            { x: 0, y: 0, scale: 1 },
            { y: risen, duration: move.at, ease: "sine.out" },
            0,
          )
          .to(".hero-title", { yPercent: -40, autoAlpha: 0, duration: 0.26, ease: "sine.in" }, 0.08)
          .to(".hero-actions", { autoAlpha: 0, duration: 0.16 }, 0.12)
          // Fog rolls in over the field and becomes the page.
          .to(".hero-fog", { opacity: 1, duration: 0.3 }, 0.32)
          .to(".hero-field", { opacity: 0, duration: 0.22 }, 0.3)
          .fromTo(
            ".hero-fruit",
            { x: 0, y: risen, scale: 1 },
            {
              x: () => rest().x,
              y: () => rest().y,
              scale: () => rest().scale,
              duration: move.duration,
              ease: "sine.inOut",
              immediateRender: false,
            },
            move.at,
          )
          .set(".hero-statement", { autoAlpha: 1 }, wordsAt)
          .to(
            ".hero-statement span",
            {
              opacity: 1,
              y: 0,
              duration: 0.12,
              stagger: 0.02,
              ease: "sine.out",
            },
            wordsAt,
          )
          // A short rest at the end, before the page moves on.
          .set({}, {}, 0.9);
      });
    },
    { scope: section },
  );

  return (
    <section ref={section} className="relative motion-safe:h-[270svh]">
      <div className="hero-stage sticky top-0 h-svh min-h-[22rem] overflow-hidden">
        <div className={horizonFrame}>
          <Image
            src={dawnField.src}
            alt={dawnField.alt}
            fill
            preload
            fetchPriority="high"
            placeholder="blur"
            sizes={dawnSizes}
            className="object-cover"
          />
        </div>
        {/* Winter fog at the top keeps the headline readable. */}
        <div className="absolute inset-0 bg-linear-to-b from-mist from-25% via-mist/70 via-50% to-transparent to-72%" />
        <div className="hero-fog absolute inset-0 bg-mist opacity-0" />

        <div className="hero-title absolute inset-x-0 top-[clamp(5.5rem,15svh,9.5rem)]">
          <h1 className="rise shell text-center text-[length:min(var(--text-display),16svh)] leading-[0.94] type-display short:text-[length:min(var(--text-display),11svh)]">
            {hero.title.map((line, index) => (
              <span key={line} style={{ "--i": index } as React.CSSProperties}>
                <span>{line} </span>
              </span>
            ))}
          </h1>
        </div>

        <div className="hero-fruit absolute top-[70svh] left-1/2 w-[min(76svh,112vw)] -translate-x-1/2 -translate-y-[50%] lg:w-[min(80svh,56vw)] short:w-[48svh]">
          <KinnowSequence ref={kinnow} className="w-full" />
        </div>

        {/* The field again, cut at the horizon, so it covers the fruit until it has risen. */}
        <div aria-hidden className="hero-field pointer-events-none absolute inset-0">
          <div
            className={horizonFrame}
            style={{
              maskImage: "linear-gradient(to bottom, transparent 53%, black 56.5%)",
            }}
          >
            <Image
              src={dawnField.src}
              alt=""
              fill
              loading="eager"
              sizes={dawnSizes}
              className="object-cover"
            />
          </div>
        </div>

        <div className="hero-actions absolute inset-x-0 bottom-0 bg-linear-to-t from-leaf-950/85 via-leaf-950/65 to-transparent pt-28 pb-8 text-paper sm:pb-10">
          <div className="shell phone-center flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <p className="settle max-w-[46ch] text-lead font-medium max-sm:text-base short:text-base">
              {hero.body}
            </p>
            <div
              className="settle flex flex-wrap gap-3"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              <ButtonLink href="/contact">Send a bulk enquiry</ButtonLink>
              <ButtonLink href="/about" tone="paper" className="max-sm:hidden short:hidden">
                Meet the farm
              </ButtonLink>
            </div>
          </div>
        </div>

        <div className="hero-statement invisible absolute inset-0 motion-reduce:hidden">
          <div className="shell flex h-full items-end pb-[clamp(3rem,calc((100svh-76vw-14rem)/3),9rem)] lg:items-center lg:pb-0 short:pb-[9svh]">
            <Statement className="hero-words w-full lg:w-[48%]" />
          </div>
        </div>
      </div>

      <div className="hidden motion-reduce:block">
        <div className="shell pt-20">
          <Statement className="max-w-4xl max-md:mx-auto" />
        </div>
      </div>
    </section>
  );
}

function Statement({ className }: { className: string }) {
  return (
    <div className={`${className} phone-center`}>
      <p className="text-[clamp(2rem,1.2rem+3.3vw,4.25rem)] leading-none type-display">
        {hero.statement.split(" ").map((word, index) => (
          <span key={index} className="inline-block whitespace-pre">
            {word}{" "}
          </span>
        ))}
      </p>
      <p className="mt-6 text-lead text-leaf-700">
        <span className="inline-block font-semibold">{hero.motto}</span>
      </p>
    </div>
  );
}
