import { RevealText } from "@/components/motion/RevealText";
import { cn } from "@/lib/cn";

type Props = {
  label: string;
  title: string;
  /** One paragraph, or several. */
  body?: string | readonly string[];
  className?: string;
  /** Use on dark backgrounds. */
  inverted?: boolean;
};

/** The opening of every section: small heading, title, then the text. */
export function SectionHeading({ label, title, body = [], className, inverted }: Props) {
  return (
    <div className={cn("phone-center flex flex-col items-start", className)}>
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
      {[body].flat().map((text, index) => (
        <p
          key={text}
          className={cn(
            "max-w-[46ch] text-lead",
            index === 0 ? "mt-6" : "mt-4",
            inverted ? "text-leaf-200" : "text-leaf-950/80",
          )}
        >
          {text}
        </p>
      ))}
    </div>
  );
}
