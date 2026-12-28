import Image from "next/image";
import logo from "@/assets/brand/himrao-logo.png";
import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { ScrollWords } from "@/components/motion/ScrollWords";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { intro } from "@/content/home";
import { site } from "@/content/site";

export function Intro() {
  return (
    <section className="section-space">
      <div className="shell">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
          <SectionHeading label={intro.label} title={intro.title} className="lg:col-span-8" />
          <Image
            src={logo}
            alt={`${site.legalName} logo`}
            className="h-auto w-44 sm:w-56 lg:col-span-4 lg:w-full lg:max-w-72 lg:justify-self-end"
            sizes="(min-width: 64rem) 288px, 224px"
          />
        </div>
        <RevealPhoto
          photo={intro.photo}
          sizes="(min-width: 90rem) 82rem, 92vw"
          className="mt-12 aspect-4/3 sm:aspect-video lg:mt-16 lg:aspect-[2.2]"
        />
        <ScrollWords
          text={intro.statement}
          className="mt-12 max-w-[30ch] text-statement font-semibold tracking-[-0.02em] lg:mt-16 lg:ml-auto"
        />
      </div>
    </section>
  );
}
