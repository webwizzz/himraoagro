import { PageTransition } from "@/components/layout/PageTransition";
import { Enquiry } from "@/components/sections/Enquiry";
import { Brand } from "@/components/sections/home/Brand";
import { Film } from "@/components/sections/home/Film";
import { Future } from "@/components/sections/home/Future";
import { Hero } from "@/components/sections/home/Hero";
import { Intro } from "@/components/sections/home/Intro";
import { Orchards } from "@/components/sections/home/Orchards";
import { Quality } from "@/components/sections/home/Quality";
import { Supply } from "@/components/sections/home/Supply";

export default function HomePage() {
  return (
    <PageTransition>
      <Hero />
      <Intro />
      <Orchards />
      <Film />
      <Supply />
      <Brand />
      <Quality />
      <Future />
      <Enquiry />
    </PageTransition>
  );
}
