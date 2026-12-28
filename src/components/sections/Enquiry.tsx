import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Points } from "@/components/ui/Points";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { buyerTypes } from "@/content/contact";
import { enquiry } from "@/content/home";

/** The closing call to action, shared by the home and about pages. */
export function Enquiry() {
  return (
    <section className="relative isolate overflow-hidden bg-leaf-950 text-paper">
      <div className="absolute inset-x-0 top-0 -z-10 h-[30rem] lg:h-full">
        <Image
          src={enquiry.photo.src}
          alt={enquiry.photo.alt}
          fill
          sizes="(min-width: 64rem) 100vw, 200vw"
          placeholder="blur"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-t from-leaf-950 via-leaf-950/75 via-35% to-transparent to-72% lg:from-8% lg:via-leaf-950/70 lg:via-45% lg:to-90%" />
      </div>
      <div className="shell grid gap-12 pt-80 pb-20 lg:grid-cols-12 lg:items-end lg:pt-96 lg:pb-28">
        <div className="phone-center lg:col-span-6">
          <SectionHeading
            label={enquiry.label}
            title={enquiry.title}
            inverted
            body={enquiry.body}
          />
          <ButtonLink href="/contact" className="mt-9">
            {enquiry.cta}
          </ButtonLink>
        </div>
        <div className="lg:col-span-6">
          <p className="mb-4 text-lead font-semibold max-md:text-center">I am a</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {buyerTypes.map(({ value, label }) => (
              <li key={value}>
                <Link
                  href={`/contact?buyer=${value}`}
                  className="group flex min-h-18 items-center justify-between gap-4 rounded-3xl bg-paper px-6 py-4 text-xl font-semibold text-leaf-950 transition-colors duration-300 hover:bg-kinnow"
                >
                  {label}
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className="size-6 shrink-0 transition-transform duration-500 ease-settle group-hover:translate-x-1.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 12h16M14 6l6 6-6 6" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
          <Points
            title={enquiry.welcome.title}
            items={enquiry.welcome.items}
            listClassName="max-md:max-w-72 sm:grid-cols-2"
            className="mt-10"
          />
        </div>
      </div>
    </section>
  );
}
