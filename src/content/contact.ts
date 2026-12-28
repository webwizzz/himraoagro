export const contactPage = {
  label: "Contact",
  title: ["Let’s build a", "reliable supply", "partnership."],
  body: "For bulk orders, wholesale enquiries and business associations, connect with Himrao Agro International.",
  help: "Share your quantity, destination and delivery requirements. Our team will connect with you with the right supply solution.",
} as const;

export const buyerTypes = [
  { value: "wholesaler", label: "Wholesaler" },
  { value: "distributor", label: "Distributor" },
  { value: "retailer", label: "Retailer" },
  { value: "institutional", label: "Institutional buyer" },
] as const;

export type BuyerType = (typeof buyerTypes)[number]["value"];
