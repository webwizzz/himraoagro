import Image from "next/image";
import Link from "next/link";
import colonel from "@/assets/brand/colonels-kinnow.webp";
import logo from "@/assets/brand/himrao-logo-white.png";
import { RevealText } from "@/components/motion/RevealText";
import { FactText } from "@/components/ui/FactText";
import { contact, nav, site } from "@/content/site";

export function Footer() {
  return (
    <footer className="relative -mt-px bg-leaf-950 text-paper">
      <div className="shell pt-20 pb-10 sm:pt-28">
        <RevealText
          as="p"
          className="max-w-[15ch] text-display type-display max-md:mx-auto max-md:max-w-[17ch] max-md:text-center max-md:text-title"
        >
          {site.motto}
        </RevealText>

        <div className="mt-16 grid gap-12 sm:mt-24 lg:grid-cols-12 lg:items-end">
          <div className="flex items-center gap-6 max-md:justify-center lg:col-span-6">
            <Image
              src={logo}
              alt={`${site.legalName} logo`}
              className="h-auto w-36 sm:w-48"
              sizes="192px"
            />
            <Image
              src={colonel}
              alt={`${site.brand} logo`}
              className="h-auto w-32 sm:w-40"
              sizes="160px"
            />
          </div>

          <nav aria-label="Footer" className="lg:col-span-2">
            <ul className="max-md:flex max-md:justify-center max-md:gap-8">
              {nav.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-block py-1.5 text-lg font-medium decoration-sun decoration-2 underline-offset-4 hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <address className="grid gap-2.5 text-lg not-italic max-md:text-center lg:col-span-4">
            <span>{site.region}</span>
            <span>
              <FactText value={contact.phone} />
            </span>
            <span>
              <FactText value={contact.email} />
            </span>
          </address>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-paper/15 pt-6 text-leaf-200 max-md:text-center md:flex-row md:justify-between">
          <p>© {site.legalName}</p>
          <p>
            {site.brand}. {site.brandMotto}
          </p>
        </div>
      </div>
    </footer>
  );
}
