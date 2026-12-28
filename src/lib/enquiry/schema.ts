import { z } from "zod";
import { buyerTypes, type BuyerType } from "@/content/contact";

const buyerValues = buyerTypes.map(({ value }) => value) as [BuyerType, ...BuyerType[]];

const optional = (max: number) => z.string().trim().max(max, "Please keep this shorter.");

export const enquirySchema = z.object({
  buyer: z.enum(buyerValues, "Choose the option closest to you."),
  name: z.string().trim().min(2, "Enter your name.").max(80, "Please keep this shorter."),
  company: optional(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{8,18}$/, "Enter a phone number we can call, with 8 or more digits."),
  email: z.union([z.literal(""), z.email("Check the email address.")]),
  quantity: z
    .string()
    .trim()
    .min(1, "Tell us roughly how much you need.")
    .max(60, "Please keep this shorter."),
  destination: z
    .string()
    .trim()
    .min(2, "Enter the city or mandi for delivery.")
    .max(120, "Please keep this shorter."),
  requirements: optional(1500),
});

export type Enquiry = z.infer<typeof enquirySchema>;
export type EnquiryField = keyof Enquiry;

export type EnquiryState = {
  status: "idle" | "invalid" | "failed" | "sent";
  errors: Partial<Record<EnquiryField, string>>;
};

export const idleEnquiry: EnquiryState = { status: "idle", errors: {} };
