import { isPending, type FactValue } from "@/content/pending";

/** Renders a client fact, or a clearly marked slot while it is still missing. */
export function Fact({ value }: { value: FactValue }) {
  if (!isPending(value)) return value;
  return (
    <mark className="rounded-md border border-dashed border-current bg-transparent box-decoration-clone px-[0.35em] py-[0.05em] text-inherit opacity-80">
      {value.pending}
    </mark>
  );
}
