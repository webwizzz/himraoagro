import Image from "next/image";
import mark from "@/assets/brand/himrao-mark-white.png";
import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { FactText } from "@/components/ui/FactText";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { directors } from "@/content/about";

export function Directors() {
  return (
    <section className="bg-paper section-space">
      <div className="shell">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            {directors.portrait ? (
              <RevealPhoto
                photo={directors.portrait}
                sizes="(min-width: 64rem) 38vw, 92vw"
                className="aspect-4/5"
              />
            ) : (
              <div className="relative grid aspect-4/5 place-items-center overflow-hidden rounded-3xl bg-leaf-900 text-paper">
                <Image src={mark} alt="" className="h-auto w-3/5 opacity-90" sizes="22rem" />
                <p className="absolute bottom-6 left-6">
                  <FactText value={{ todo: "Directors’ portrait" }} />
                </p>
              </div>
            )}
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <SectionHeading label={directors.label} title={directors.title} />
            <p className="mt-10 max-w-[24ch] text-3xl leading-tight font-bold tracking-tight">
              {directors.names}
            </p>
            <p className="mt-3 text-lead text-leaf-700">{directors.role}</p>
            <p className="mt-6 max-w-[52ch] text-lead text-leaf-950/80">{directors.intro}</p>
          </div>
        </div>

        <div className="mt-16 lg:mt-24">
          {directors.profiles.map((person) => (
            <article
              key={person.name}
              className="grid gap-6 border-t border-leaf-200 py-10 lg:grid-cols-12 lg:gap-12 lg:py-14"
            >
              <div className="lg:col-span-5">
                <h3 className="max-w-[16ch] text-3xl leading-tight font-bold tracking-tight">
                  {person.name}
                </h3>
                <p className="mt-3 max-w-[30ch] text-lg text-leaf-700">{person.role}</p>
              </div>
              <Paragraphs items={person.body} className="lg:col-span-6 lg:col-start-7" />
            </article>
          ))}
          <div className="grid gap-10 border-t border-leaf-200 pt-10 lg:grid-cols-12 lg:gap-12 lg:pt-14">
            <Paragraphs items={directors.together} className="lg:col-span-6" />
            <p className="max-w-[34ch] text-2xl leading-snug font-semibold tracking-tight text-balance lg:col-span-5 lg:col-start-8">
              {directors.closing}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Paragraphs({ items, className }: { items: string[]; className: string }) {
  return (
    <div
      className={`${className} grid max-w-[60ch] content-start gap-5 text-lead text-leaf-950/80`}
    >
      {items.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </div>
  );
}
