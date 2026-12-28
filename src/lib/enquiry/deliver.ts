import "server-only";
import type { Enquiry } from "./schema";

/**
 * Hands an enquiry to whatever the farm uses to receive them.
 *
 * Set ENQUIRY_WEBHOOK_URL to any endpoint that accepts JSON (n8n, Zapier, Make,
 * a CRM). To send email directly instead, replace the body of this function.
 * Returns false when the enquiry did not go anywhere.
 */
export async function deliverEnquiry(enquiry: Enquiry): Promise<boolean> {
  const url = process.env.ENQUIRY_WEBHOOK_URL;
  if (!url) {
    if (process.env.NODE_ENV === "development") {
      console.info("[enquiry] No ENQUIRY_WEBHOOK_URL set, printing instead:", enquiry);
      return true;
    }
    console.error("[enquiry] ENQUIRY_WEBHOOK_URL is not set, enquiry not delivered.");
    return false;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(enquiry),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error("[enquiry] Webhook answered", response.status);
    return response.ok;
  } catch (error) {
    console.error("[enquiry] Webhook failed", error);
    return false;
  }
}
