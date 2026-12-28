export const contactPage = {
  title: "Tell us how much you need.",
  body: "Quantity, city and dates are enough for us to come back with a rate. Bulk orders only.",
} as const;

export const topics = [
  { value: "bulk-order", label: "Bulk kinnow order" },
  { value: "next-fruit", label: "A fruit we should grow next" },
  { value: "other", label: "Something else" },
] as const;

export const quantities = [
  { value: "under-5", label: "Under 5 tonnes" },
  { value: "5-10", label: "5 to 10 tonnes" },
  { value: "10-25", label: "10 to 25 tonnes" },
  { value: "25-plus", label: "More than 25 tonnes" },
  { value: "unsure", label: "Not sure yet" },
] as const;
