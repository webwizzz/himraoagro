import type { Metadata } from "next";
import { PageTransition } from "@/components/layout/PageTransition";
import { Enquiry } from "@/components/sections/Enquiry";
import { AboutHero } from "@/components/sections/about/AboutHero";
import { Directors } from "@/components/sections/about/Directors";
import { Farm } from "@/components/sections/about/Farm";
import { Location } from "@/components/sections/about/Location";
import { Story } from "@/components/sections/about/Story";
import { Values } from "@/components/sections/about/Values";

export const metadata: Metadata = {
  title: "About the farm",
  description:
    "The story of Himrao Agro International: our directors, our kinnow orchards and our home in Sri Ganganagar, Rajasthan.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <PageTransition>
      <AboutHero />
      <Story />
      <Values />
      <Directors />
      <Farm />
      <Location />
      <Enquiry />
    </PageTransition>
  );
}
