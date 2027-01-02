import { photos } from "./images";

export const hero = {
  title: ["Every great fruit", "has a story."],
  body: "At Himrao Agro International, we grow and supply quality kinnows, bringing the freshness of our orchards to wholesale markets and buyers across India.",
  statement: "Ours begins in the fertile fields of Sri\u00a0Ganganagar, Rajasthan.",
  motto: "Rooted in farming. Driven by quality. Committed to trust.",
} as const;

export const intro = {
  label: "Who we are",
  title: "From the farm to the marketplace.",
  body: "Himrao Agro International Pvt. Ltd. is built on a simple belief: quality agricultural products deserve careful cultivation, professional handling and reliable market connections.",
  statement:
    "Our vision is to bring quality agricultural produce from our orchards to the marketplace with care, commitment and integrity.",
  promise: { label: "Our promise", text: "Quality from the farm. Trust at every step." },
  cta: "Read our story",
  photo: photos.kinnowRow,
} as const;

export const orchards = {
  label: "Our orchards",
  title: "Rooted in agriculture. Driven by quality.",
  body: [
    "Our journey begins in the fertile orchards of Sri Ganganagar, Rajasthan.",
    "We believe that great fruit begins with good farming practices. From orchard management to harvesting, every stage receives attention and care.",
  ],
  lead: "Our focus rests on three principles:",
  items: [
    {
      title: "Quality cultivation",
      body: "Careful orchard management and responsible agricultural practices to nurture healthy trees and quality produce.",
      photo: photos.greenTree,
    },
    {
      title: "Careful harvesting",
      body: "Harvesting with attention to maturity, freshness and the condition of the fruit.",
      photo: photos.colonelReach,
    },
    {
      title: "Reliable connections",
      body: "Building lasting relationships between farms, wholesale markets and the people who bring fresh produce to consumers.",
      photo: photos.colonelPath,
    },
  ],
  closing: "Good fruit begins on the tree. Quality continues throughout its journey.",
} as const;

export const film = {
  label: "On the farm",
  title: "See the orchard for yourself.",
  body: "Three short clips from our own trees, from young green fruit to kinnow ready for picking.",
  clips: [
    {
      src: "/film/growing.mp4",
      title: "Green on the tree",
      body: "Early in the season, the fruit fills out in the shade of its leaves.",
      poster: photos.filmGrowing,
    },
    {
      src: "/film/tending.mp4",
      title: "Checked by hand",
      body: "The crop is looked over on the tree, one branch at a time.",
      poster: photos.filmTending,
    },
    {
      src: "/film/ripe.mp4",
      title: "Ripe and ready",
      body: "The skin turns deep orange and the picking can begin.",
      poster: photos.filmRipe,
    },
  ],
} as const;

export const supply = {
  label: "Wholesale supply",
  title: "From our orchards to wholesale mandis.",
  body: [
    "We are committed to dependable sourcing, quality-focused handling and professional order management.",
    "Himrao Agro International supplies fresh kinnows in bulk to wholesale mandis, distributors, traders and institutional buyers across India.",
  ],
  buyers: [
    {
      title: "Wholesale mandis",
      body: "Kinnow by the load for wholesale fruit markets.",
      photo: photos.mandi,
    },
    {
      title: "Distributors and traders",
      body: "Dependable supply for businesses serving their own cities and regions.",
      photo: photos.crates,
    },
    {
      title: "Institutional buyers",
      body: "Planned bulk orders, sorted and packed to the buyer’s needs.",
      photo: photos.sorting,
    },
  ],
  focus: {
    title: "Our business focuses on:",
    items: [
      "Dependable product sourcing",
      "Consistent quality and grading",
      "Buyer-specific sorting and packaging",
      "Organised order management",
      "Coordinated transportation and dispatch",
    ],
  },
  note: "We currently specialise in bulk orders and business-to-business supply.",
  cta: "Enquire for wholesale supply",
} as const;

export const brand = {
  label: "Our flagship brand",
  title: "Introducing Colonel’s Kinnow.",
  lead: "A premium kinnow brand from Himrao Agro International.",
  body: [
    "Grown in the fertile orchards of Sri Ganganagar, Rajasthan, Colonel’s Kinnow represents our commitment to farm-fresh produce, careful cultivation and quality-conscious handling.",
    "Every fruit reflects the care invested in its journey from the orchard to the marketplace.",
  ],
  values: {
    title: "Our brand stands for:",
    items: [
      "Farm-fresh produce",
      "Carefully selected fruit",
      "Quality-conscious grading",
      "Professional packaging",
      "Dependable bulk supply",
    ],
  },
  cta: "Order Colonel’s Kinnow",
} as const;

export const quality = {
  label: "Our quality process",
  title: "From orchard to packaging, every step counts.",
  body: [
    "Quality is not achieved in a single step. It is built through attention and care at every stage.",
    "From harvesting to final packaging, we focus on bringing the best of our orchards to our customers.",
  ],
  steps: [
    {
      title: "Harvesting",
      lead: "Care begins at the tree.",
      body: "Kinnows are harvested carefully, with attention to fruit maturity and handling, helping minimise bruising and preserve their natural freshness.",
      photo: photos.picking,
    },
    {
      title: "Grading",
      lead: "Quality deserves attention.",
      body: "Fruit is graded according to size, appearance and quality parameters to create uniform lots that meet buyer requirements.",
      photo: photos.grading,
    },
    {
      title: "Sorting",
      lead: "The right fruit for every order.",
      body: "Fruit is sorted and segregated to match customer specifications, ensuring organised and consistent consignments.",
      photo: photos.sorting,
    },
    {
      title: "Packing",
      lead: "Prepared with care. Ready for the market.",
      body: "Selected fruit is professionally packed in suitable packaging to protect it during handling, storage and transportation.",
      photo: photos.packing,
    },
  ],
  closing:
    "Our objective is simple: every consignment should reflect the standards of Colonel’s Kinnow.",
} as const;

export const future = {
  label: "What comes next",
  title: "Kinnow today. More fruits to come.",
  body: [
    "Kinnow is our flagship produce today, and the beginning of a larger agricultural vision.",
    "As we grow, we plan to expand our portfolio with more quality agricultural products from the same farming region.",
    "We believe in growing with our customers and understanding the changing needs of the marketplace. We would also like to hear from buyers about the fruits and agricultural products they source.",
  ],
  cta: "Tell us what you buy",
  photo: photos.greenHand,
} as const;

export const enquiry = {
  label: "Business enquiries",
  title: "Let’s supply your market.",
  body: [
    "Whether you are a wholesaler, distributor, retailer or institutional buyer, we welcome business partnerships across India.",
    "At Himrao Agro International, we value long-term relationships built on quality, transparent communication and dependable supply.",
    "Looking for fresh kinnows in bulk? Let’s discuss your requirements and explore how we can work together.",
  ],
  welcome: {
    title: "We welcome enquiries from:",
    items: [
      "Wholesale fruit traders",
      "Fruit distributors",
      "Retail chains",
      "Institutional buyers",
      "Organised fruit businesses",
      "Agricultural produce procurement companies",
    ],
  },
  cta: "Send a business enquiry",
  photo: photos.kinnowShade,
} as const;
