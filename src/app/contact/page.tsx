import type { Metadata } from "next";
import Image from "next/image";
import { PageTransition } from "@/components/layout/PageTransition";
import { ContactScene } from "@/components/sections/contact/ContactScene";
import { ButtonLink } from "@/components/ui/Button";
import { FactText } from "@/components/ui/FactText";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { contactPage } from "@/content/contact";
import { photos } from "@/content/images";
import { contact, mapLinks, site } from "@/content/site";

export const metadata: Metadata = {
  title: "Contact and bulk orders",
  description:
    "Send a bulk kinnow enquiry to Himrao Agro International. Share your quantity, destination and delivery requirements.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <PageTransition>
      <section className="pt-32 pb-20 sm:pt-40 lg:pb-32">
        <ContactScene>
          <p className="settle flex items-center gap-2.5 text-lg font-semibold text-leaf-700">
            <span aria-hidden className="size-2.5 rounded-full bg-kinnow" />
            {contactPage.label}
          </p>
          <h1 className="rise mt-5 text-title type-display">
            {contactPage.title.map((line, index) => (
              <span key={line} style={{ "--i": index } as React.CSSProperties}>
                <span>{line} </span>
              </span>
            ))}
          </h1>
          <p className="settle mt-6 max-w-[42ch] text-lead text-leaf-950/80">{contactPage.body}</p>
          <p className="settle mt-4 max-w-[42ch] text-lead text-leaf-950/80">{contactPage.help}</p>
        </ContactScene>
      </section>

      <section className="bg-paper section-space">
        <div className="shell grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="relative aspect-4/3 overflow-hidden rounded-3xl lg:col-span-6">
            <Image
              src={photos.fogTree.src}
              alt={photos.fogTree.alt}
              fill
              sizes="(min-width: 64rem) 46vw, 92vw"
              placeholder="blur"
              className="object-cover"
            />
          </div>
          <div className="phone-center lg:col-span-5 lg:col-start-8">
            <SectionHeading label="Reach us" title="Prefer to talk?" />
            <dl className="mt-8 grid gap-5 text-lead">
              {[
                { term: "Company", value: site.legalName },
                { term: "Our brand", value: site.brand },
                { term: "Phone", value: contact.phone },
                { term: "Email", value: contact.email },
                { term: "Address", value: contact.address },
                { term: "Region", value: `${site.region}, India` },
              ].map(({ term, value }) => (
                <div
                  key={term}
                  className="grid items-baseline gap-x-4 gap-y-1 md:grid-cols-[6rem_1fr]"
                >
                  <dt className="text-leaf-950/70">{term}</dt>
                  <dd className="font-semibold">
                    <FactText value={value} />
                  </dd>
                </div>
              ))}
            </dl>
            <ButtonLink
              href={mapLinks.open}
              target="_blank"
              rel="noreferrer"
              tone="leaf"
              className="mt-9"
            >
              Open in Google Maps
            </ButtonLink>
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
