"use client";

import Image from "next/image";
import { useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Points } from "@/components/ui/Points";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { supply } from "@/content/home";
import { cn } from "@/lib/cn";

/** Who buys. Pointing at, or tapping, a buyer brings up their photo. */
export function Supply() {
  const [active, setActive] = useState(0);

  return (
    <section className="bg-leaf-900 section-space text-paper">
      <div className="shell">
        <SectionHeading label={supply.label} title={supply.title} inverted body={supply.body} />

        <div className="mt-12 grid gap-8 lg:mt-20 lg:grid-cols-12 lg:gap-12">
          <div className="relative aspect-4/3 overflow-hidden rounded-3xl bg-leaf-950 lg:col-span-6 lg:aspect-auto lg:min-h-[34rem]">
            {supply.buyers.map((buyer, index) => (
              <Image
                key={buyer.title}
                src={buyer.photo.src}
                alt={buyer.photo.alt}
                aria-hidden={index !== active}
                fill
                sizes="(min-width: 64rem) 45vw, 92vw"
                placeholder="blur"
                className={cn(
                  "object-cover transition-[clip-path,scale] duration-900 ease-settle motion-reduce:transition-none",
                  index <= active
                    ? "scale-100 [clip-path:inset(0_0_0_0)]"
                    : "scale-110 [clip-path:inset(100%_0_0_0)]",
                )}
              />
            ))}
          </div>

          <ul className="flex flex-col justify-end lg:col-span-6">
            {supply.buyers.map((buyer, index) => {
              const current = index === active;
              return (
                <li key={buyer.title} className="border-t border-paper/20 last:border-b">
                  <button
                    type="button"
                    aria-expanded={current}
                    onClick={() => setActive(index)}
                    onPointerEnter={(event) => event.pointerType === "mouse" && setActive(index)}
                    className="block w-full py-5 text-left max-md:text-center lg:py-7"
                  >
                    <span
                      className={cn(
                        "flex items-center gap-4 text-[clamp(1.75rem,1.2rem+2.2vw,3.25rem)] leading-none type-display transition-colors duration-300 max-md:justify-center",
                        current ? "text-paper" : "text-paper/60",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "size-[0.55em] shrink-0 rounded-full bg-kinnow transition-[margin,scale] duration-500 ease-settle max-md:hidden",
                          current ? "scale-100" : "-ml-[calc(0.55em+1rem)] scale-0",
                        )}
                      />
                      {buyer.title}
                    </span>
                    <span
                      className={cn(
                        "grid transition-[grid-template-rows] duration-500 ease-settle",
                        current ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                      )}
                    >
                      <span className="overflow-hidden text-lead text-leaf-200">
                        <span className="block max-w-[44ch] pt-3 max-md:mx-auto">{buyer.body}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-14 grid gap-10 lg:mt-20 lg:grid-cols-12 lg:items-end lg:gap-12">
          <Points
            title={supply.focus.title}
            items={supply.focus.items}
            listClassName="sm:grid-cols-2"
            className="lg:col-span-7"
          />
          <div className="phone-center lg:col-span-5 lg:justify-self-end">
            <p className="max-w-[32ch] text-lead text-leaf-200">{supply.note}</p>
            <ButtonLink href="/contact?buyer=wholesaler" className="mt-6">
              {supply.cta}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
