import { FilmClip } from "@/components/motion/FilmClip";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { film } from "@/content/home";

/** Short silent clips from the orchard. On phones they sit in a row to swipe through. */
export function Film() {
  return (
    <section className="section-space">
      <div className="shell">
        <SectionHeading label={film.label} title={film.title} body={film.body} />
        <ul className="mt-12 flex snap-x snap-mandatory gap-4 max-md:-mx-3.5 max-md:scroll-px-3.5 max-md:[scrollbar-width:none] max-md:overflow-x-auto max-md:px-3.5 md:grid md:grid-cols-3 md:gap-6 lg:mt-16 lg:gap-8">
          {film.clips.map((clip) => (
            <li
              key={clip.src}
              className="w-[76vw] max-w-sm shrink-0 snap-start md:w-auto md:max-w-none"
            >
              <FilmClip src={clip.src} poster={clip.poster} title={clip.title} />
              <h3 className="mt-5 text-2xl leading-tight font-bold tracking-tight">{clip.title}</h3>
              <p className="mt-2 max-w-[36ch] text-leaf-950/80">{clip.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
