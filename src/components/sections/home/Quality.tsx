"use client";

import { useRef, useState } from "react";
import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { quality } from "@/content/home";
import { cn } from "@/lib/cn";
import { ScrollTrigger, useGSAP } from "@/lib/gsap";

/** The journey from tree to carton. On wide screens the step list follows the photos. */
export function Quality() {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      stepElements(section.current).forEach((element, index) => {
        ScrollTrigger.create({
          trigger: element,
          start: "top 55%",
          end: "bottom 55%",
          onToggle: ({ isActive }) => isActive && setActive(index),
        });
      });
    },
    { scope: section },
  );

  return (
    <section ref={section} className="section-space">
      <div className="shell grid gap-14 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28">
            <SectionHeading label={quality.label} title={quality.title} body={quality.body} />
            <ol aria-hidden className="mt-10 hidden lg:block">
              {quality.steps.map((step, index) => (
                <li
                  key={step.title}
                  className={cn(
                    "flex items-center gap-4 py-1.5 text-2xl font-semibold tracking-tight transition-colors duration-500",
                    index === active ? "text-leaf-950" : "text-leaf-950/40",
                  )}
                >
                  <span
                    className={cn(
                      "h-3 rounded-full transition-[width,background-color] duration-500 ease-settle",
                      index === active ? "w-12 bg-kinnow" : "w-3 bg-leaf-200",
                    )}
                  />
                  {step.title}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <ol className="grid gap-16 lg:col-span-7 lg:gap-24">
          {quality.steps.map((step, index) => (
            <li key={step.title} data-step>
              <RevealPhoto
                photo={step.photo}
                sizes="(min-width: 64rem) 55vw, 92vw"
                className="aspect-4/3 lg:aspect-5/4"
              />
              <div className="phone-center mt-6 grid gap-2 md:grid-cols-[1fr_1.2fr] md:items-baseline md:gap-6">
                <h3 className="flex items-baseline gap-3 text-4xl leading-none type-display sm:text-5xl">
                  <span className="text-xl tracking-normal text-leaf-700">{index + 1}</span>
                  {step.title}
                </h3>
                <div className="max-w-[40ch] text-lead">
                  <p className="font-semibold">{step.lead}</p>
                  <p className="mt-1.5 text-leaf-950/80">{step.body}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <p className="max-w-[30ch] text-statement font-semibold tracking-[-0.02em] max-md:mx-auto max-md:text-center lg:col-span-7 lg:col-start-6">
          {quality.closing}
        </p>
      </div>
    </section>
  );
}

const stepElements = (root: HTMLElement | null) =>
  Array.from(root?.querySelectorAll<HTMLElement>("[data-step]") ?? []);
