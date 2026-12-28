import type { Metadata } from "next";
import { ContactHero } from "@/components/sections/contact/ContactHero";

export const metadata: Metadata = {
  title: "Contact and bulk orders",
  description:
    "Ask Himrao Agro for a bulk kinnow rate. Tell us the quantity, city and dates you need.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return <ContactHero />;
}
