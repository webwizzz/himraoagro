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
  title: "Rooted in farming. Growing with trust.",
  lead: "With our roots in the farming community of Village Fatuhi, Sri Ganganagar, Rajasthan, we combine agricultural experience with disciplined business management.",
  body: [
    "From cultivation and harvesting to grading, packaging and transportation, we remain closely involved in the journey of our produce.",
    "Today the fruit travels to wholesale mandis, distributors and institutional buyers, and carries our own label, Colonel’s Kinnow.",
  ],
  photos: [photos.farmRows, photos.orchardFloor],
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

type Profile = {
  name: string;
  role: string;
  body: string[];
  photo?: (typeof photos)[keyof typeof photos];
};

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
  closing: string;
  /** Save the portrait in src/assets/images, add it to images.ts and set it here. */
  portrait: (typeof photos)[keyof typeof photos] | null;
} = {
  label: "Our director",
  title: "The family behind the farm.",
  name: "Mrs. Sunita Rao",
  role: `Director, ${site.legalName}`,
  intro:
    "Himrao Agro International is led by its Director, Mrs. Sunita Rao, who brings together agricultural expertise and professional business management.",
  profiles: [
    {
      name: "Mrs. Sunita Rao",
      role: "Director",
      body: [
        "Mrs. Sunita Rao leads orchard and post-harvest operations. She oversees harvesting, sorting, quality inspection, packaging and transportation, ensuring careful attention at every stage of the produce journey.",
        "Under her direction, the company builds relationships with wholesale mandis, institutional buyers and customers across India.",
      ],
    },
    {
      name: "Colonel Jagdish Kumar Rao (Retd.)",
      role: "Indian Army veteran and husband of Mrs. Sunita Rao",
      photo: photos.colonelOrchard,
      body: [
        "An Indian Army veteran and a farmer by heritage, Colonel Jagdish Kumar Rao comes from a farming family in Village Fatuhi, Sri Ganganagar. After completing his schooling at Sainik School, Chittorgarh, and graduating from University Maharaja’s College, Jaipur, he joined the Indian Army and went on to serve the nation with honour and distinction for 31 years.",
        "Following his retirement, he returned to his roots in Sri Ganganagar. He supports his wife by helping on the farm, where he brings discipline and a commitment to excellence.",
      ],
    },
  ],
  closing:
    "She is building an agricultural enterprise founded on hard work, quality and long-term relationships.",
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
