import { photos } from "./images";
import { todo, type Fact } from "./placeholder";
import { site } from "./site";

export const aboutHero = {
  label: "About us",
  title: ["Grown in Rajasthan,", "sold across India."],
  body: "Himrao Agro International is a farm business from the fertile plains of North Rajasthan.",
  photo: photos.orchardEvening,
} as const;

export const story = {
  label: "Our story",
  title: "It starts with the land.",
  lead: "We are rooted in agriculture. Everything else we do, from grading to delivery, follows from growing good fruit.",
  body: [
    "Our orchards are in Sri Ganganagar, where the winters are cold and the fields are fertile. That is where our kinnow is cultivated, picked and prepared for market.",
    "Today the fruit travels to wholesale mandis, distributors and institutional buyers, and carries our own label, Colonel’s Kinnow.",
  ],
  photos: [photos.fruitDew, photos.farmTrack],
} as const;

export const values = {
  label: "What we stand for",
  title: "Care, commitment, integrity.",
  body: "These three words sit in our vision, and they are how we would like to be judged.",
  items: [
    { title: "Care", body: "In how the fruit is grown, picked and packed." },
    {
      title: "Commitment",
      body: "To dependable sourcing and consistent supply.",
    },
    {
      title: "Integrity",
      body: "In every order we take and every price we agree.",
    },
  ],
} as const;

export const director: {
  label: string;
  title: string;
  name: Fact;
  role: string;
  bio: Fact[];
  /** Save the portrait in src/assets/images, add it to images.ts and set it here. */
  portrait: (typeof photos)[keyof typeof photos] | null;
} = {
  label: "Our director",
  title: "The person behind the farm.",
  name: todo("Director’s name"),
  role: `Director, ${site.legalName}`,
  bio: [
    todo("Background: where they come from and how they came to farming"),
    todo("How the farm and Colonel’s Kinnow began"),
  ],
  portrait: null,
};

export const farm: {
  label: string;
  title: string;
  body: string;
  photo: (typeof photos)[keyof typeof photos];
  facts: { label: string; value: Fact }[];
} = {
  label: "Our farm",
  title: "Our own orchards, planted with kinnow.",
  body: "We grow on our own farm, so we know where every load comes from. For now it is all kinnow, with more fruits planned.",
  photo: photos.orchardFruit,
  facts: [
    { label: "Growing now", value: "Kinnow" },
    { label: "Our brand", value: site.brand },
    { label: "We sell", value: "Bulk orders only" },
    { label: "Farm size", value: todo("Acres") },
  ],
};

export const location = {
  label: "Location",
  title: "Find us in Sri\u00a0Ganganagar.",
  body: "Sri Ganganagar is in the far north of Rajasthan, close to Punjab. Buyers are welcome to get in touch before planning a visit.",
} as const;
