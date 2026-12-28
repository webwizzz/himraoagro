"use client";

import Image from "next/image";
import { useRef } from "react";
import sticker from "@/assets/brand/colonels-kinnow.webp";
import { RevealText } from "@/components/motion/RevealText";
import { ButtonLink } from "@/components/ui/Button";
import { Points } from "@/components/ui/Points";
import { brand } from "@/content/home";
import { site } from "@/content/site";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

/** The label's own red disc and yellow ring grow until they fill the screen. */
export function Brand() {
  const section = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(MOTION_OK, () => {
        gsap
          .timeline({
            defaults: { ease: "power1.in" },
            scrollTrigger: {
              trigger: section.current,
              start: "top 78%",
              end: "top top",
              scrub: true,
            },
          })
          .fromTo(
            ".brand-ring",
            { clipPath: "circle(9% at 50% 32%)" },
            { clipPath: "circle(125% at 50% 32%)" },
            0,
          )
          .fromTo(
            ".brand-disc",
            { clipPath: "circle(7% at 50% 32%)" },
            { clipPath: "circle(125% at 50% 32%)" },
            0.05,
          );

        gsap.fromTo(
          ".brand-sticker",
          { rotation: -14 },
          {
            rotation: 6,
            ease: "none",
            scrollTrigger: {
              trigger: section.current,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    },
    { scope: section },
  );

  return (
    <section ref={section} className="relative -mt-px bg-leaf-900">
      <div className="brand-ring bg-sun">
        <div className="brand-disc bg-label text-paper">
          <div className="shell grid items-center gap-12 section-space lg:min-h-svh lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Image
                src={sticker}
                alt={`${site.brand} label: farm fresh, premium quality`}
                className="brand-sticker mx-auto h-auto w-[min(78vw,34rem)] drop-shadow-[0_30px_40px_rgb(50_0_0/0.45)]"
                sizes="(min-width: 64rem) 34rem, 78vw"
              />
            </div>
            <div className="phone-center lg:col-span-6">
              <p className="flex items-center gap-2.5 text-lg font-semibold text-sun">
                <span aria-hidden className="size-2.5 rounded-full bg-sun" />
                {brand.label}
              </p>
              <RevealText className="mt-5 max-w-[12ch] text-title type-display">
                {brand.title}
              </RevealText>
              <p className="mt-6 max-w-[40ch] text-lead font-semibold">{brand.lead}</p>
              {brand.body.map((text) => (
                <p key={text} className="mt-4 max-w-[48ch] text-lead text-paper/90">
                  {text}
                </p>
              ))}
              <Points
                title={brand.values.title}
                items={brand.values.items}
                listClassName="max-md:mx-auto max-md:w-fit sm:grid-cols-2"
                className="mt-8 [&_li>span]:bg-sun"
              />
              <ButtonLink href="/contact" tone="paper" className="mt-9">
                {brand.cta}
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
