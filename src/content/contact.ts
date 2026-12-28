export const contactPage = {
  label: "Contact",
  title: ["Tell us what", "you need."],
  body: "Share your quantity, destination and delivery requirements. Our team will connect with you with the right supply solution.",
} as const;

export const buyerTypes = [
  { value: "wholesaler", label: "Wholesaler" },
  { value: "distributor", label: "Distributor" },
  { value: "retailer", label: "Retailer" },
  { value: "institutional", label: "Institutional buyer" },
] as const;

export type BuyerType = (typeof buyerTypes)[number]["value"];
