import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { orchards } from "@/content/home";
import { cn } from "@/lib/cn";

/** On wide screens the third photo climbs up beside the title. */
const steps = ["lg:mt-56", "lg:mt-72", "lg:mt-0"];

export function Orchards() {
  return (
    <section className="bg-paper section-space">
      <div className="shell">
        <SectionHeading label={orchards.label} title={orchards.title} body={orchards.body} />
        <p className="mt-8 text-lead font-semibold max-md:text-center">{orchards.lead}</p>
        <ul className="mt-12 grid gap-x-6 gap-y-14 md:grid-cols-3 lg:-mt-44 lg:gap-x-8">
          {orchards.items.map((item, index) => (
            <li key={item.title} className={cn("phone-center", steps[index])}>
              <RevealPhoto
                photo={item.photo}
                sizes="(min-width: 48rem) 30vw, 85vw"
                className="aspect-4/5"
              />
              <h3 className="mt-6 text-2xl leading-tight font-bold tracking-tight sm:text-[1.75rem]">
                {item.title}
              </h3>
              <p className="mt-2 max-w-[38ch] text-leaf-950/80">{item.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-16 max-w-[26ch] text-statement font-semibold tracking-[-0.02em] max-md:mx-auto max-md:text-center lg:mt-24">
          {orchards.closing}
        </p>
      </div>
    </section>
  );
}
