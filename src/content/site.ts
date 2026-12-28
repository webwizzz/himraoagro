import { pending, type FactValue } from "./pending";

export const site = {
  name: "Himrao Agro",
  tagline: "Kinnow from our own farm, sold in bulk",
  description:
    "Himrao Agro grows kinnow on its own farm and supplies it in bulk to mandis and to buyers like Mother Dairy.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

export const nav = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export const contact: Record<
  "phone" | "whatsapp" | "email" | "address" | "hours" | "mapsUrl",
  FactValue
> = {
  phone: pending("Phone number"),
  whatsapp: pending("WhatsApp number"),
  email: pending("Email address"),
  address: pending("Farm address, district and state"),
  hours: pending("Calling hours"),
  mapsUrl: pending("Google Maps link"),
};
