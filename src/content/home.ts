import { photos } from "./images";

export const hero = {
  title: ["Every great fruit", "has a story."],
  body: "We grow kinnow in Sri Ganganagar and supply it in bulk to buyers across India.",
  statement:
    "Ours begins under the winter sun, in the fertile fields of Sri\u00a0Ganganagar, Rajasthan.",
} as const;

export const intro = {
  label: "Who we are",
  title: "From the farm to the marketplace.",
  statement:
    "Our vision is to bring quality agricultural products from the farm to the marketplace with care, commitment and integrity.",
  photo: photos.orchardRows,
} as const;

export const orchards = {
  label: "Our orchards",
  title: "Rooted in agriculture.",
  body: "Good kinnow comes from good habits on the farm. These are the three we hold on to.",
  items: [
    {
      title: "Quality cultivation",
      body: "The quality of the fruit is decided on the tree, so that is where most of our work goes.",
      photo: photos.branchTall,
    },
    {
      title: "Responsible farming",
      body: "We follow responsible farming practices and look after the land the fruit comes from.",
      photo: photos.orchardFloor,
    },
    {
      title: "Reliable connections",
      body: "We build steady links between growers, markets and the people who eat the fruit.",
      photo: photos.hands,
    },
  ],
} as const;

export const supply = {
  label: "Wholesale supply",
  title: "From our orchards to wholesale mandis.",
  body: "We are committed to dependable sourcing, consistent supply and professional order management. We take bulk orders only.",
  buyers: [
    {
      title: "Wholesale mandis",
      body: "Kinnow by the load for wholesale fruit markets.",
      photo: photos.mandi,
    },
    {
      title: "Distributors",
      body: "Consistent supply for distributors serving their own cities and regions.",
      photo: photos.crates,
    },
    {
      title: "Institutional buyers",
      body: "Planned orders for large buyers. Our kinnow already goes to names like Mother Dairy.",
      photo: photos.sorting,
    },
  ],
} as const;

export const brand = {
  label: "Our brand",
  title: "Introducing Colonel’s Kinnow.",
  body: "A premium kinnow brand from Himrao Agro International. Grown in the fertile orchards of Sri Ganganagar, every fruit reflects our commitment to quality, freshness and careful cultivation.",
} as const;

export const quality = {
  label: "Quality",
  title: "From orchard to packaging, every step counts.",
  body: "Careful harvesting, quality grading and professional packing bring the best of our farm to our customers.",
  steps: [
    {
      title: "Harvesting",
      body: "Fruit is picked with care, so it leaves the tree without bruising.",
      photo: photos.picking,
    },
    {
      title: "Grading",
      body: "Fruit is graded for quality, so each lot is even.",
      photo: photos.grading,
    },
    {
      title: "Sorting",
      body: "Lots are sorted to match what each buyer has ordered.",
      photo: photos.sorting,
    },
    {
      title: "Packing",
      body: "Fruit is packed professionally, ready for the road to market.",
      photo: photos.packing,
    },
  ],
} as const;

export const future = {
  label: "What comes next",
  title: "Kinnow today. More fruits to come.",
  body: "Kinnow is the one fruit we sell right now. We plan to add more from the same farm, and we would like to hear what buyers need.",
  cta: "Tell us what you buy",
  photo: photos.branchWide,
} as const;

export const enquiry = {
  label: "Business enquiries",
  title: "Let’s supply your market.",
  body: "Whether you are a wholesaler, distributor, retailer or institutional buyer, we welcome business partnerships across India.",
  photo: photos.sunset,
} as const;
