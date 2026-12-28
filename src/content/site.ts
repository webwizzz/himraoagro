import { todo, type Fact } from "./placeholder";

export const site = {
  name: "Himrao Agro International",
  legalName: "Himrao Agro International Pvt. Ltd.",
  brand: "Colonel’s Kinnow",
  region: "Sri Ganganagar, Rajasthan",
  tagline: "From our orchards to markets across India",
  motto: "Rooted in farming. Growing with trust.",
  brandMotto: "Farm fresh. Premium quality.",
  description:
    "Himrao Agro International grows kinnow in Sri Ganganagar, Rajasthan, and supplies it in bulk to wholesale mandis, distributors and institutional buyers across India.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

export const nav = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export const contact: Record<"phone" | "email" | "address", Fact> = {
  phone: todo("Phone number"),
  email: todo("Email address"),
  address: todo("Office or farm address"),
};

export const mapLinks = {
  open: "https://www.google.com/maps/search/?api=1&query=Sri+Ganganagar%2C+Rajasthan",
  embed: "https://www.google.com/maps?q=Sri+Ganganagar,+Rajasthan&z=9&output=embed",
} as const;
