"use server";

import { deliverEnquiry } from "@/lib/enquiry/deliver";
import { enquirySchema, type EnquiryField, type EnquiryState } from "@/lib/enquiry/schema";

export async function sendEnquiry(_: EnquiryState, form: FormData): Promise<EnquiryState> {
  // Hidden from people. Only bots fill it in, so pretend it worked.
  if (form.get("website")) return { status: "sent", errors: {} };

  const text = (name: EnquiryField) => String(form.get(name) ?? "");
  const result = enquirySchema.safeParse({
    buyer: text("buyer"),
    name: text("name"),
    company: text("company"),
    phone: text("phone"),
    email: text("email").trim(),
    quantity: text("quantity"),
    destination: text("destination"),
    requirements: text("requirements"),
  });

  if (!result.success) {
    const errors: EnquiryState["errors"] = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as EnquiryField;
      errors[field] ??= issue.message;
    }
    return { status: "invalid", errors };
  }

  try {
    await deliverEnquiry(result.data);
  } catch (error) {
    console.error("[enquiry] not delivered:", error);
    return { status: "failed", errors: {} };
  }
  return { status: "sent", errors: {} };
}
