import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { aboutHero } from "@/content/about";

export function AboutHero() {
  return (
    <section className="pt-32 sm:pt-40">
      <div className="shell max-md:text-center">
        <p className="settle flex items-center gap-2.5 text-lg font-semibold text-leaf-700 max-md:justify-center">
          <span aria-hidden className="size-2.5 rounded-full bg-kinnow" />
          {aboutHero.label}
        </p>
        <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-end">
          <h1 className="rise text-display type-display lg:col-span-9">
            {aboutHero.title.map((line, index) => (
              <span key={line} style={{ "--i": index } as React.CSSProperties}>
                <span>{line} </span>
              </span>
            ))}
          </h1>
          <p className="settle max-w-[44ch] text-lead text-leaf-950/80 max-md:mx-auto max-md:text-balance lg:col-span-3">
            {aboutHero.body}
          </p>
        </div>
      </div>
      <div className="mt-12 px-3 sm:px-5 lg:mt-16">
        <RevealPhoto
          photo={aboutHero.photo}
          sizes="98vw"
          preload
          className="settle h-[62svh] min-h-80 w-full"
        />
      </div>
    </section>
  );
}
