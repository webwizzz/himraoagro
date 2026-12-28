import { RevealPhoto } from "@/components/motion/RevealPhoto";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { future } from "@/content/home";

export function Future() {
  return (
    <section className="bg-paper section-space">
      <div className="shell grid items-center gap-12 lg:grid-cols-12">
        <RevealPhoto
          photo={future.photo}
          sizes="(min-width: 64rem) 50vw, 92vw"
          className="aspect-4/3 lg:order-2 lg:col-span-7"
        />
        <div className="lg:col-span-5">
          <SectionHeading label={future.label} title={future.title}>
            {future.body}
          </SectionHeading>
          <ButtonLink href="/contact" tone="leaf" className="mt-9">
            {future.cta}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
