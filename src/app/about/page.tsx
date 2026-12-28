import type { Metadata } from "next";
import { AboutHero } from "@/components/sections/about/AboutHero";
import { Director } from "@/components/sections/about/Director";
import { Farm } from "@/components/sections/about/Farm";
import { Location } from "@/components/sections/about/Location";
import { Story } from "@/components/sections/about/Story";

export const metadata: Metadata = {
  title: "About the farm",
  description:
    "The story of Himrao Agro, the director behind it, and the farm where our kinnow is grown.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <AboutHero />
      <Story />
      <Director />
      <Farm />
      <Location />
    </>
  );
}
