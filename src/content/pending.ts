/**
 * Facts the client still has to supply.
 *
 * Wrap anything unconfirmed in `pending()`. It renders as a visibly marked slot
 * (see components/ui/Fact.tsx) so an unknown can never pass for real copy.
 * To fill one in, replace the whole `pending(...)` call with a plain string.
 */
export type Pending = { readonly pending: string };
export type FactValue = string | Pending;

export const pending = (label: string): Pending => ({ pending: label });

export const isPending = (value: FactValue): value is Pending =>
  typeof value !== "string";

/** The real value, or undefined while it is still pending. */
export const known = (value: FactValue): string | undefined =>
  isPending(value) ? undefined : value;
