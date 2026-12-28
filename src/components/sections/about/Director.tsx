import Image from "next/image";
import mark from "@/assets/brand/himrao-mark-white.png";
import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { FactText } from "@/components/ui/FactText";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { director } from "@/content/about";

export function Director() {
  return (
    <section className="bg-paper section-space">
      <div className="shell grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          {director.portrait ? (
            <RevealPhoto
              photo={director.portrait}
              sizes="(min-width: 64rem) 38vw, 92vw"
              className="aspect-4/5"
            />
          ) : (
            <div className="relative grid aspect-4/5 place-items-center overflow-hidden rounded-3xl bg-leaf-900 text-paper">
              <Image src={mark} alt="" className="h-auto w-3/5 opacity-90" sizes="22rem" />
              <p className="absolute bottom-6 left-6">
                <FactText value={{ todo: "Director’s portrait" }} />
              </p>
            </div>
          )}
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <SectionHeading label={director.label} title={director.title} />
          <h3 className="mt-10 text-3xl leading-tight font-bold tracking-tight">
            <FactText value={director.name} />
          </h3>
          <p className="mt-2 text-lead text-leaf-950/80">{director.role}</p>
          <div className="mt-6 grid max-w-[52ch] justify-items-start gap-4 text-lead text-leaf-950/80">
            {director.bio.map((line, index) => (
              <p key={index}>
                <FactText value={line} />
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
