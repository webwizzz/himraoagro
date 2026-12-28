import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { FactText } from "@/components/ui/FactText";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { farm } from "@/content/about";

export function Farm() {
  return (
    <section className="bg-leaf-900 section-space text-paper">
      <div className="shell">
        <SectionHeading label={farm.label} title={farm.title} inverted>
          {farm.body}
        </SectionHeading>
        <RevealPhoto
          photo={farm.photo}
          sizes="(min-width: 90rem) 82rem, 92vw"
          className="mt-12 aspect-4/3 sm:aspect-video lg:mt-16 lg:aspect-[2.1]"
        />
        <dl className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
          {farm.facts.map((fact) => (
            <div key={fact.label} className="flex flex-col gap-2">
              <dt className="text-lg text-leaf-200">{fact.label}</dt>
              <dd className="text-2xl leading-tight font-bold tracking-tight">
                <FactText value={fact.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
