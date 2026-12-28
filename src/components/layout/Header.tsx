"use client";

import { usePathname } from "next/navigation";
import { nav, site } from "@/content/site";
import { useHideOnScroll } from "@/hooks/useHideOnScroll";
import { cn } from "@/lib/cn";
import { TransitionLink } from "./TransitionLink";

export function Header() {
  const pathname = usePathname();
  const hidden = useHideOnScroll();
  return (
    <header
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-40 text-(--header-ink) transition-[color,translate] duration-500 ease-juice focus-within:translate-y-0",
        hidden && "-translate-y-full",
      )}
    >
      <div className="flex items-center justify-between px-gutter py-5">
        <TransitionLink
          href="/"
          className="pointer-events-auto flex min-h-11 items-center gap-2.5 text-xl font-bold tracking-tight"
        >
          <span aria-hidden className="relative size-5 rounded-full bg-rind">
            <span className="absolute -top-1.5 left-1/2 h-2.5 w-3 origin-bottom-left -rotate-12 rounded-[100%_0] bg-current" />
          </span>
          {site.name}
        </TransitionLink>
        <nav
          aria-label="Main"
          className="pointer-events-auto flex gap-5 text-lg font-medium sm:gap-8"
        >
          {nav.map(({ href, label }) => {
            const current = pathname === href;
            return (
              <TransitionLink
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className="group relative flex min-h-11 items-center"
              >
                {label}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-0 bottom-1.5 h-0.5 origin-left bg-current transition-transform duration-500 ease-juice",
                    current ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                  )}
                />
              </TransitionLink>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
