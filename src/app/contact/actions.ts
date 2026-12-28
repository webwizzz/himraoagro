"use server";

import { deliverEnquiry } from "@/lib/enquiry/deliver";
import {
  enquirySchema,
  type EnquiryField,
  type EnquiryState,
} from "@/lib/enquiry/schema";

const fields = Object.keys(enquirySchema.shape) as EnquiryField[];

export async function sendEnquiry(
  _previous: EnquiryState,
  form: FormData,
): Promise<EnquiryState> {
  const values = Object.fromEntries(
    fields.map((field) => [field, String(form.get(field) ?? "")]),
  ) as Record<EnquiryField, string>;

  // Hidden from people, irresistible to bots. Pretend it worked.
  if (form.get("website")) return { status: "sent" };

  const parsed = enquirySchema.safeParse(values);
  if (!parsed.success) {
    const errors: EnquiryState["errors"] = {};
    for (const issue of parsed.error.issues) {
      errors[issue.path[0] as EnquiryField] ??= issue.message;
    }
    return { status: "invalid", message: "Some details need fixing.", errors, values };
  }

  if (!(await deliverEnquiry(parsed.data))) {
    return {
      status: "failed",
      message:
        "Your enquiry did not send. Nothing you typed is lost, so please try again.",
      values,
    };
  }
  return { status: "sent" };
}
