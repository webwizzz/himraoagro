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

export const directors: {
  label: string;
  title: string;
  names: string;
  role: string;
  intro: string;
  profiles: Profile[];
  together: string[];
  closing: string;
  /** Save the portrait in src/assets/images, add it to images.ts and set it here. */
  portrait: (typeof photos)[keyof typeof photos] | null;
} = {
  label: "Our directors",
  title: "The people behind the farm.",
  names: "Colonel Jagdish Kumar (Retd.) & Mrs. Sunita Rao",
  role: `Directors, ${site.legalName}`,
  intro:
    "The story of Himrao Agro International is rooted in the agricultural heartland of Sri Ganganagar, Rajasthan, and the shared vision of Colonel Jagdish Kumar and his wife, Mrs. Sunita Rao.",
  profiles: [
    {
      name: "Colonel Jagdish Kumar (Retd.)",
      role: "Marketing, branding and business development",
      body: [
        "Hailing from a farming family in Village Fatuhi, Sri Ganganagar, Colonel Jagdish Kumar has deep agricultural roots. After completing his schooling at Sainik School, Chittorgarh, and graduating from University Maharaja’s College, Jaipur, he joined the Indian Army and went on to serve the nation with honour and distinction for 31 years.",
        "Following his retirement, he returned to his roots in Sri Ganganagar, choosing farming as his second career. A passionate Kinnow grower, he owns and manages Kinnow orchards in the district, combining his family’s agricultural heritage with his own vision for modern and organised farming.",
        "His military experience instilled in him the values of discipline, leadership, planning and commitment—qualities that he now brings to his agricultural enterprise. At Himrao Agro International, he leads marketing, branding, business development and market expansion, building relationships with wholesale mandis, institutional buyers and customers across India. His vision is to take the finest produce from their orchards to wider markets under the brand Colonel’s Kinnow.",
      ],
    },
    {
      name: "Mrs. Sunita Rao",
      role: "Orchard management and post-harvest",
      body: [
        "Working alongside him, Mrs. Sunita Rao plays an equally important role in shaping the company’s operations. As Director, she oversees the orchard management and the entire post-harvest journey of the produce. From harvesting and sorting to quality inspection, grading, packaging and transportation, she ensures that every stage is carefully managed and that the Kinnows retain their quality and freshness until they reach the market.",
      ],
    },
  ],
  together: [
    "Together, they bring two complementary strengths to the business. While Colonel Jagdish Kumar focuses on creating market opportunities and building the brand, Mrs. Sunita Rao ensures that the produce leaving their orchards meets the standards and expectations of buyers.",
    "Their partnership brings together the entire journey of agricultural produce—from nurturing the trees and harvesting the fruit to preparing, packaging and delivering it to markets across India.",
  ],
  closing:
    "With deep roots in the farming community of Sri Ganganagar and a shared commitment to quality, integrity and customer trust, they are building Himrao Agro International into a progressive agricultural enterprise.",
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
