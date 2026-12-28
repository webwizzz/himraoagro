import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { ScrollWords } from "@/components/motion/ScrollWords";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { story } from "@/content/about";

export function Story() {
  const [portrait, wide] = story.photos;

  return (
    <section className="section-space">
      <div className="shell grid gap-12 lg:grid-cols-12 lg:gap-x-12 lg:gap-y-20">
        <div className="lg:col-span-7">
          <SectionHeading label={story.label} title={story.title} />
          <ScrollWords
            text={story.lead}
            className="mt-8 max-w-[28ch] text-statement font-semibold tracking-[-0.02em] max-md:mx-auto max-md:text-center"
          />
        </div>
        <RevealPhoto
          photo={portrait}
          sizes="(min-width: 64rem) 38vw, 92vw"
          className="aspect-4/5 lg:col-span-5"
        />
        <RevealPhoto
          photo={wide}
          sizes="(min-width: 64rem) 55vw, 92vw"
          className="aspect-3/2 lg:col-span-7"
        />
        <div className="phone-center grid content-end gap-5 text-lead text-leaf-950/80 lg:col-span-5">
          {story.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
