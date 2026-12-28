"use client";

import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ElasticWord } from "@/components/motion/ElasticWord";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Fact } from "@/components/ui/Fact";
import { contact, nav, site } from "@/content/site";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";
import { TransitionLink } from "./TransitionLink";

const track: StageKey[] = [
  { vh: -0.95, to: { flood: 0, pile: 0, orchard: 0, fog: 0 } },
  { vh: -0.3, to: { flood: 0.9 } },
  { vh: -0.2, to: { flood: 1, tone: "light" } },
  { vh: -0.18, to: { scale: 0 } },
  { vh: -0.1, to: { bg: "#ff8a12" } },
];

export function Footer() {
  const ref = useRef<HTMLElement>(null);
  useStageTrack(ref, track);
  const onContact = usePathname() === "/contact";

  return (
    <footer ref={ref} className="pt-[22svh]">
      <div className="relative z-10 px-gutter">
        {!onContact && (
          <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-10">
            <Reveal as="h2" className="max-w-[12ch] display text-title">
              Need kinnow by the load?
            </Reveal>
            <ButtonLink href="/contact">Get in touch</ButtonLink>
          </div>
        )}

        <div className="mt-24 grid gap-10 text-lg sm:grid-cols-3">
          <nav aria-label="Footer" className="flex flex-col items-start">
            {[{ href: "/", label: "Home" }, ...nav].map(({ href, label }) => (
              <TransitionLink
                key={href}
                href={href}
                className="flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
              >
                {label}
              </TransitionLink>
            ))}
          </nav>
          <address className="leading-relaxed not-italic">
            <Fact value={contact.address} />
          </address>
          <div className="flex flex-col items-start gap-2">
            <Fact value={contact.phone} />
            <Fact value={contact.email} />
          </div>
        </div>

        <ElasticWord text="HIMRAO" className="mt-16 text-[21.5vw]" />
        <p className="border-t-2 border-ink py-5 text-base">
          {site.name}. {site.tagline}.
        </p>
      </div>
    </footer>
  );
}
