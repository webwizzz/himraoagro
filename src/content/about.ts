import { pending, type FactValue } from "./pending";

export const aboutHero = {
  title: "Walk the rows with us.",
  body: "Every kinnow we sell comes off our own trees. This is the farm and the people behind it.",
} as const;

export const story: { lead: string; paragraphs: FactValue[] } = {
  lead: "Himrao Agro is a kinnow farm that sells directly, in bulk.",
  paragraphs: [
    "We grow the fruit ourselves on our own land, so when a buyer asks where a load came from, there is one answer.",
    pending("How the farm began: the year, who planted the first trees, and why kinnow"),
    "Today our fruit goes to wholesale mandis and to large buyers like Mother Dairy. We only take bulk orders, and we intend to add more fruits as the farm grows.",
  ],
};

export const director: Record<"name" | "role" | "quote" | "bio", FactValue> & {
  /** Put the file in /public/images and set e.g. "/images/director.jpg". */
  portrait: string | null;
} = {
  name: pending("Director's name"),
  role: "Director, Himrao Agro",
  quote: pending("A line or two in the director's own words"),
  bio: pending(
    "Short background: years in farming, role on the farm, what they look after",
  ),
  portrait: null,
};

export const farm: {
  title: string;
  body: string;
  facts: { label: string; value: FactValue }[];
} = {
  title: "One farm, planted with kinnow.",
  body: "Orchard rows need light, air and room for people to work between them. Walk through at picking time and most of what you see is orange.",
  facts: [
    { label: "Land under kinnow", value: pending("Acres") },
    { label: "Trees", value: pending("Number of trees") },
    { label: "Harvest per season", value: pending("Tonnes") },
    { label: "Growing now", value: "Kinnow" },
  ],
};

export const location = {
  title: "Where to find the farm",
  body: "Address and directions for the farm itself.",
} as const;
