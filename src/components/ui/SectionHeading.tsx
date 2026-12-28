import type { ReactNode } from "react";
import { RevealText } from "@/components/motion/RevealText";
import { cn } from "@/lib/cn";

type Props = {
  label: string;
  title: string;
  children?: ReactNode;
  className?: string;
  /** Use on dark backgrounds. */
  inverted?: boolean;
};

/** The opening of every section: small heading, title, then a short paragraph. */
export function SectionHeading({ label, title, children, className, inverted }: Props) {
  return (
    <div className={cn("flex flex-col items-start", className)}>
      <p
        className={cn(
          "flex items-center gap-2.5 text-lg font-semibold",
          inverted ? "text-sun" : "text-leaf-700",
        )}
      >
        <span aria-hidden className="size-2.5 rounded-full bg-kinnow" />
        {label}
      </p>
      <RevealText className="mt-5 max-w-[16ch] text-title type-display">{title}</RevealText>
      {children && (
        <p
          className={cn(
            "mt-6 max-w-[46ch] text-lead",
            inverted ? "text-leaf-200" : "text-leaf-950/80",
          )}
        >
          {children}
        </p>
      )}
    </div>
  );
}
