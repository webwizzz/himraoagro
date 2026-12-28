import type { Metadata } from "next";
import { PageTransition } from "@/components/layout/PageTransition";
import { Enquiry } from "@/components/sections/Enquiry";
import { AboutHero } from "@/components/sections/about/AboutHero";
import { Director } from "@/components/sections/about/Director";
import { Farm } from "@/components/sections/about/Farm";
import { Location } from "@/components/sections/about/Location";
import { Story } from "@/components/sections/about/Story";
import { Values } from "@/components/sections/about/Values";

export const metadata: Metadata = {
  title: "About the farm",
  description:
    "The story of Himrao Agro International: our director, our kinnow orchards and our home in Sri Ganganagar, Rajasthan.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <PageTransition>
      <AboutHero />
      <Story />
      <Values />
      <Director />
      <Farm />
      <Location />
      <Enquiry />
    </PageTransition>
  );
}
