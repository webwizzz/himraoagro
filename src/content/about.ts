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

type Profile = { name: string; role: string; body: string[] };

/**
 * Mrs. Sunita Rao is the only director. Her husband helps on the farm and holds
 * no post in the company, so never give him a title, a role or a department.
 */
export const director: {
  label: string;
  title: string;
  name: string;
  role: string;
  intro: string;
  profiles: Profile[];
  journey: string[];
  closing: string;
  /** Save the portrait in src/assets/images, add it to images.ts and set it here. */
  portrait: (typeof photos)[keyof typeof photos] | null;
} = {
  label: "Our director",
  title: "The family behind the farm.",
  name: "Mrs. Sunita Rao",
  role: `Director, ${site.legalName}`,
  intro:
    "The story of Himrao Agro International is rooted in the agricultural heartland of Sri Ganganagar, Rajasthan, and in the vision of its Director, Mrs. Sunita Rao.",
  profiles: [
    {
      name: "Mrs. Sunita Rao",
      role: "Director",
      body: [
        "As Director, Mrs. Sunita Rao leads the company. She oversees the orchard management and the entire post-harvest journey of the produce. From harvesting and sorting to quality inspection, grading, packaging and transportation, she ensures that every stage is carefully managed and that the Kinnows retain their quality and freshness until they reach the market.",
        "Under her direction, the company builds relationships with wholesale mandis, institutional buyers and customers across India. Her vision is to take the finest produce from the orchards to wider markets under the brand Colonel’s Kinnow.",
      ],
    },
    {
      name: "Colonel Jagdish Kumar (Retd.)",
      role: "Retired Army officer and husband of Mrs. Sunita Rao",
      body: [
        "Hailing from a farming family in Village Fatuhi, Sri Ganganagar, Colonel Jagdish Kumar has deep agricultural roots. After completing his schooling at Sainik School, Chittorgarh, and graduating from University Maharaja’s College, Jaipur, he joined the Indian Army and went on to serve the nation with honour and distinction for 31 years.",
        "Following his retirement, he returned to his roots in Sri Ganganagar. Passionate about growing Kinnow, he supports his wife by helping on the farm, where he brings his family’s agricultural heritage and the discipline, planning and commitment of his years in the Army.",
      ],
    },
  ],
  journey: [
    "Mrs. Sunita Rao ensures that the produce leaving the orchards meets the standards and expectations of buyers.",
    "Her work brings together the entire journey of agricultural produce—from nurturing the trees and harvesting the fruit to preparing, packaging and delivering it to markets across India.",
  ],
  closing:
    "With deep roots in the farming community of Sri Ganganagar and a commitment to quality, integrity and customer trust, she is building Himrao Agro International into a progressive agricultural enterprise.",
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
