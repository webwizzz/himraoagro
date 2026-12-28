import "server-only";
import type { Enquiry } from "./schema";

/** Posts the enquiry to the address in ENQUIRY_WEBHOOK_URL. Throws if it does not arrive. */
export async function deliverEnquiry(enquiry: Enquiry) {
  const url = process.env.ENQUIRY_WEBHOOK_URL;

  if (!url) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ENQUIRY_WEBHOOK_URL is not set, so enquiries have nowhere to go.");
    }
    console.info("[enquiry] no webhook set, printing instead:", enquiry);
    return;
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...enquiry, receivedAt: new Date().toISOString() }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Enquiry webhook answered ${response.status}.`);
}
