import { isTodo, type Fact } from "@/content/placeholder";

/** Shows a confirmed fact as text, and one still to come as a dashed tag. */
export function FactText({ value }: { value: Fact }) {
  if (!isTodo(value)) return <>{value}</>;
  return (
    <span className="inline-block rounded-lg border-2 border-dashed border-current/35 px-2.5 py-0.5 text-[0.9em] font-medium tracking-normal">
      {value.todo}
    </span>
  );
}
