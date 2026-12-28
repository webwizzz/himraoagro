import { ButtonLink } from "@/components/ui/Button";
import { FactText } from "@/components/ui/FactText";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { location } from "@/content/about";
import { contact, mapLinks, site } from "@/content/site";

export function Location() {
  return (
    <section className="section-space">
      <div className="shell grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="phone-center lg:col-span-5">
          <SectionHeading label={location.label} title={location.title} body={location.body} />
          <address className="mt-8 grid justify-items-start gap-2 text-lead not-italic max-md:justify-items-center">
            <strong>{site.region}</strong>
            <FactText value={contact.address} />
          </address>
          <ButtonLink
            href={mapLinks.open}
            target="_blank"
            rel="noreferrer"
            tone="leaf"
            className="mt-8"
          >
            Open in Google Maps
          </ButtonLink>
        </div>
        <iframe
          src={mapLinks.embed}
          title={`Map of ${site.region}`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="aspect-square w-full rounded-3xl bg-leaf-200 sm:aspect-4/3 lg:col-span-7"
        />
      </div>
    </section>
  );
}
