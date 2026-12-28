"use client";

import type { ComponentProps, ReactNode } from "react";
import { TransitionLink } from "@/components/layout/TransitionLink";
import { useMagnetic } from "@/hooks/useMagnetic";
import { cn } from "@/lib/cn";

type Tone = "ink" | "kinnow";

const base =
  "group relative inline-flex min-h-14 cursor-pointer items-center justify-center overflow-hidden rounded-full px-8 text-lg font-semibold whitespace-nowrap disabled:cursor-wait";
const tones: Record<Tone, { shell: string; fill: string; label: string }> = {
  ink: {
    shell: "bg-ink text-frost",
    fill: "bg-kinnow",
    label: "group-hover:text-ink",
  },
  kinnow: { shell: "bg-kinnow text-ink", fill: "bg-pith", label: "" },
};

/** Juice rises through the button on hover. */
function Inner({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-[-10%] top-full h-[220%] rounded-[50%] transition-transform duration-700 ease-juice group-hover:-translate-y-[72%]",
          tones[tone].fill,
        )}
      />
      <span className={cn("relative transition-colors duration-300", tones[tone].label)}>
        {children}
      </span>
    </>
  );
}

export function ButtonLink({
  href,
  tone = "ink",
  children,
  className,
}: {
  href: string;
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  const ref = useMagnetic<HTMLAnchorElement>();
  return (
    <TransitionLink
      ref={ref}
      href={href}
      className={cn(base, tones[tone].shell, className)}
    >
      <Inner tone={tone}>{children}</Inner>
    </TransitionLink>
  );
}

export function Button({
  tone = "ink",
  children,
  className,
  ...props
}: ComponentProps<"button"> & { tone?: Tone }) {
  return (
    <button className={cn(base, tones[tone].shell, className)} {...props}>
      <Inner tone={tone}>{children}</Inner>
    </button>
  );
}
