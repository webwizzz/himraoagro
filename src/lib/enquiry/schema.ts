import { z } from "zod";
import { quantities, topics } from "@/content/contact";

const values = <T extends readonly { value: string }[]>(options: T) =>
  options.map((o) => o.value) as [T[number]["value"], ...T[number]["value"][]];

export const enquirySchema = z.object({
  topic: z.enum(values(topics), { error: "Choose what this is about." }),
  name: z
    .string()
    .trim()
    .min(2, "Enter your name.")
    .max(100, "Keep this under 100 characters."),
  company: z.string().trim().max(150, "Keep this under 150 characters."),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{10,18}$/, "Enter a phone number with at least 10 digits."),
  email: z
    .union([z.literal(""), z.email("Check the email address, or leave it empty.")])
    .default(""),
  quantity: z.enum(values(quantities), { error: "Choose a rough quantity." }),
  city: z.string().trim().max(120, "Keep this under 120 characters."),
  message: z.string().trim().max(2000, "Keep this under 2000 characters."),
});

export type Enquiry = z.infer<typeof enquirySchema>;
export type EnquiryField = keyof Enquiry;

export type EnquiryState = {
  status: "idle" | "sent" | "invalid" | "failed";
  message?: string;
  errors?: Partial<Record<EnquiryField, string>>;
  /** What was typed, so a failed submit never loses it */
  values?: Partial<Record<EnquiryField, string>>;
};
