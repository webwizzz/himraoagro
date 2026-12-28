"use client";

import { useRef } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Fact } from "@/components/ui/Fact";
import { contactPage } from "@/content/contact";
import { known, type FactValue } from "@/content/pending";
import { contact } from "@/content/site";
import { useStageTrack } from "@/hooks/useStageTrack";
import type { StageKey } from "@/stage/director";
import { EnquiryForm } from "./EnquiryForm";

const slot = "[data-fruit-slot]";
const track: StageKey[] = [
  {
    vh: 0,
    anchor: slot,
    to: { bg: "#dfe8e2", fog: 0.3, ripe: 0.08, rotX: 0.3, rotZ: -0.12 },
    mayShow: { open: 1 },
  },
  { at: 1, vh: -0.7, to: { rotY: 2 } },
];

const digits = (value: string) => value.replace(/[^\d+]/g, "");
const channels: { label: string; value: FactValue; href: (v: string) => string }[] = [
  { label: "Call", value: contact.phone, href: (v) => `tel:${digits(v)}` },
  {
    label: "WhatsApp",
    value: contact.whatsapp,
    href: (v) => `https://wa.me/${digits(v).replace("+", "")}`,
  },
  { label: "Email", value: contact.email, href: (v) => `mailto:${v}` },
];

export function ContactHero() {
  const section = useRef<HTMLElement>(null);
  useStageTrack(section, track);
  return (
    <section
      ref={section}
      className="grid gap-x-16 gap-y-12 px-gutter pt-[15svh] pb-[10svh] lg:grid-cols-12"
    >
      <div className="lg:col-span-5">
        <div className="relative z-10">
          <Reveal as="h1" className="display text-title">
            {contactPage.title}
          </Reveal>
          <Reveal delay={0.2} className="mt-6 max-w-[24em] text-lede text-pretty">
            {contactPage.body}
          </Reveal>
        </div>
        <div
          aria-hidden
          className="mt-28 flex justify-center lg:justify-start lg:pl-[12%]"
        >
          <span data-fruit-slot className="fruit-fallback relative size-44 sm:size-60" />
        </div>
      </div>

      <div className="relative z-10 lg:col-span-7">
        <EnquiryForm />
        <dl className="mt-14 grid gap-6 border-t-2 border-ink pt-6 text-lg sm:grid-cols-3">
          {channels.map(({ label, value, href }) => {
            const text = known(value);
            return (
              <div key={label}>
                <dt className="font-semibold">{label}</dt>
                <dd className="mt-1">
                  {text ? (
                    <a href={href(text)} className="underline underline-offset-4">
                      {text}
                    </a>
                  ) : (
                    <Fact value={value} />
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
