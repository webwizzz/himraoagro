"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import mark from "@/assets/brand/himrao-mark.png";
import { ButtonLink } from "@/components/ui/Button";
import { nav, site } from "@/content/site";
import { useHideOnScroll } from "@/hooks/useHideOnScroll";
import { cn } from "@/lib/cn";

export function Header() {
  const pathname = usePathname();
  const hidden = useHideOnScroll();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className={cn(
        "fixed inset-x-0 top-0 z-50 px-3 pt-3 transition-transform duration-500 ease-settle focus-within:translate-y-0 sm:px-5 sm:pt-4",
        hidden && !open && "-translate-y-[130%]",
      )}
    >
      <div className="mx-auto max-w-[86rem] rounded-[1.75rem] bg-paper shadow-[0_8px_30px_-12px_rgb(6_35_14/0.25)]">
        <div className="flex items-center justify-between gap-4 py-2 pr-2 pl-4 sm:pl-5">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-full"
          >
            <Image src={mark} alt="" preload className="h-9 w-auto sm:h-10" sizes="70px" />
            <span className="leading-[1.05] font-bold tracking-tight text-leaf-900">
              Himrao Agro
              <span className="block text-sm font-medium tracking-normal text-leaf-950/70">
                International
              </span>
            </span>
            <span className="sr-only">home page</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {nav.map(({ href, label }) => {
              const current = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className="group/nav relative px-4 py-3 font-medium text-leaf-950"
                >
                  {label}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute bottom-1.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-kinnow transition-transform duration-300 ease-settle",
                      current ? "scale-100" : "scale-0 group-hover/nav:scale-100",
                    )}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ButtonLink href="/contact" className="min-h-12 px-6 max-sm:hidden">
              Bulk enquiry
            </ButtonLink>
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((value) => !value)}
              className="relative grid size-12 place-items-center rounded-full bg-mist md:hidden"
            >
              <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
              <span
                aria-hidden
                className={cn(
                  "absolute h-0.5 w-5 rounded-full bg-leaf-950 transition-transform duration-300",
                  open ? "rotate-45" : "-translate-y-[3.5px]",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "absolute h-0.5 w-5 rounded-full bg-leaf-950 transition-transform duration-300",
                  open ? "-rotate-45" : "translate-y-[3.5px]",
                )}
              />
            </button>
          </div>
        </div>

        <div
          id="mobile-menu"
          inert={!open}
          className={cn(
            "grid transition-[grid-template-rows] duration-500 ease-settle md:hidden",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <nav aria-label="Mobile" className="overflow-hidden">
            <ul className="px-5 pt-3 pb-5">
              {nav.map(({ href, label }) => (
                <li key={href} className="border-t border-leaf-900/10">
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    aria-current={pathname === href ? "page" : undefined}
                    className="block py-3.5 text-4xl type-display aria-[current=page]:text-leaf-700"
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li className="border-t border-leaf-900/10 pt-4 text-leaf-950/75">{site.region}</li>
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
