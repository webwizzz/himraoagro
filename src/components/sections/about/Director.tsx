import Image from "next/image";
import mark from "@/assets/brand/himrao-mark-white.png";
import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { FactText } from "@/components/ui/FactText";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { director } from "@/content/about";

export function Director() {
  return (
    <section className="bg-paper section-space">
      <div className="shell">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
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
          <div className="phone-center lg:col-span-6 lg:col-start-7">
            <SectionHeading label={director.label} title={director.title} />
            <p className="mt-10 max-w-[24ch] text-3xl leading-tight font-bold tracking-tight">
              {director.name}
            </p>
            <p className="mt-3 text-lead text-leaf-700">{director.role}</p>
            <p className="mt-6 max-w-[52ch] text-lead text-leaf-950/80">{director.intro}</p>
          </div>
        </div>

        <div className="mt-16 lg:mt-24">
          {director.profiles.map((person) => (
            <article
              key={person.name}
              className="grid gap-6 border-t border-leaf-200 py-10 lg:grid-cols-12 lg:gap-12 lg:py-14"
            >
              <div className="phone-center lg:col-span-5">
                <h3 className="max-w-[16ch] text-3xl leading-tight font-bold tracking-tight">
                  {person.name}
                </h3>
                <p className="mt-3 max-w-[30ch] text-lg text-leaf-700">{person.role}</p>
                {person.photo && (
                  <RevealPhoto
                    photo={person.photo}
                    sizes="(min-width: 40rem) 24rem, 92vw"
                    className="mt-8 aspect-4/5 max-w-sm"
                  />
                )}
              </div>
              <Paragraphs items={person.body} className="lg:col-span-6 lg:col-start-7" />
            </article>
          ))}
          <div className="phone-center border-t border-leaf-200 pt-10 lg:pt-14">
            <p className="max-w-[30ch] text-statement font-semibold tracking-[-0.02em] text-balance">
              {director.closing}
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
