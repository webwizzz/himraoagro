import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "kinnow" | "leaf" | "paper" | "outline";

const tones: Record<Tone, string> = {
  kinnow: "bg-kinnow text-leaf-950 [--fill:var(--color-sun)]",
  leaf: "bg-leaf-900 text-paper [--fill:var(--color-leaf-700)]",
  paper: "bg-paper text-leaf-950 [--fill:var(--color-sun)]",
  outline:
    "text-leaf-950 inset-ring-2 inset-ring-leaf-900/25 [--fill:color-mix(in_oklab,var(--color-leaf-900)_10%,transparent)]",
};

const shape =
  "group/button relative isolate inline-flex min-h-13 items-center justify-center overflow-hidden rounded-full px-7 py-3 text-[1.0625rem] leading-none font-semibold transition-transform duration-300 ease-settle active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60";

/** On hover a round of colour rises inside the button, like the sun in the logo. */
function Fill() {
  return (
    <span
      aria-hidden
      className="absolute top-full left-1/2 -z-10 aspect-square w-[115%] -translate-x-1/2 rounded-full bg-(--fill) transition-transform duration-500 ease-settle group-hover/button:-translate-y-[72%] motion-reduce:transition-none"
    />
  );
}

type Shared = { tone?: Tone; children: ReactNode; className?: string };

export function ButtonLink({
  tone = "kinnow",
  children,
  className,
  ...props
}: Shared & Omit<ComponentProps<typeof Link>, "className" | "children">) {
  return (
    <Link className={cn(shape, tones[tone], className)} {...props}>
      <Fill />
      {children}
    </Link>
  );
}

export function Button({
  tone = "kinnow",
  children,
  className,
  ...props
}: Shared & Omit<ComponentProps<"button">, "className" | "children">) {
  return (
    <button className={cn(shape, tones[tone], className)} {...props}>
      <Fill />
      {children}
    </button>
  );
}
