import { Reveal } from "@/components/motion/Reveal";
import { Fact } from "@/components/ui/Fact";
import { story } from "@/content/about";

export function Story() {
  return (
    <section className="relative z-10 grid gap-12 px-gutter py-[14svh] lg:grid-cols-12">
      <Reveal as="h2" className="display text-title lg:col-span-7">
        {story.lead}
      </Reveal>
      <div className="flex flex-col gap-7 text-lede lg:col-span-5 lg:pt-3">
        {story.paragraphs.map((paragraph, i) => (
          <Reveal key={i} className="text-pretty">
            <Fact value={paragraph} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
