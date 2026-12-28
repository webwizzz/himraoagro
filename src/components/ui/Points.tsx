import { cn } from "@/lib/cn";

type Props = {
  title: string;
  items: readonly string[];
  /** Layout of the list itself, such as columns. */
  listClassName?: string;
  className?: string;
};

/** A short lead-in followed by a plain list, in the colour of the text around it. */
export function Points({ title, items, listClassName, className }: Props) {
  return (
    <div className={className}>
      <p className="text-lead font-semibold max-md:text-center">{title}</p>
      <ul
        className={cn(
          "mt-4 grid gap-x-8 gap-y-2.5 text-lg max-md:mx-auto max-md:w-fit",
          listClassName,
        )}
      >
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden className="mt-[0.5em] size-2 shrink-0 rounded-full bg-kinnow" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
