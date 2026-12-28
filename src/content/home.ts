export const hero = {
  word: ["K", "I", "N", "N", "O", "W"],
  title: "The winter sun, grown on our own farm.",
  body: "Himrao Agro grows kinnow and sells it in bulk, to mandis and to buyers like Mother Dairy.",
  cta: "Ask for a bulk rate",
} as const;

export const manifesto =
  "We grow one fruit. We grow it on our own land, pick it in the cold months and send it out by the load. We wanted to get kinnow right before we planted anything else.";

/**
 * A typical kinnow year in north India. `months` are zero-based calendar months.
 * Confirm the exact windows with the farm before launch.
 */
export const year = [
  {
    id: "blossom",
    word: "Blossom",
    when: "February to March",
    months: [1, 2],
    body: "White flowers open across the orchard. Each one that holds can become a kinnow.",
  },
  {
    id: "set",
    word: "Set",
    when: "April to May",
    months: [3, 4],
    body: "Petals drop and leave a hard green bead behind. The heat decides how many stay on.",
  },
  {
    id: "swell",
    word: "Swell",
    when: "June to September",
    months: [5, 6, 7, 8],
    body: "Monsoon months. The fruit takes on water and size, still completely green.",
  },
  {
    id: "colour",
    word: "Colour",
    when: "October to November",
    months: [9, 10],
    body: "Nights turn cold and the green gives way, one patch at a time.",
  },
  {
    id: "harvest",
    word: "Harvest",
    when: "December to February",
    months: [11, 0, 1],
    body: "Fog on the rows, fruit at full colour. This is when we pick and when the trucks leave.",
  },
] as const;

export const anatomy = [
  {
    id: "rind",
    word: "Rind",
    body: "Thin, glossy and deep orange. A buyer reads the colour before they touch the fruit.",
  },
  {
    id: "segments",
    word: "Segments",
    body: "Usually nine or ten, packed tight around the core. They come apart cleanly by hand.",
  },
  {
    id: "juice",
    word: "Juice",
    body: "This is what kinnow is known for. It ends up in glasses as often as in fruit bowls.",
  },
] as const;

export const bulk = {
  title: "Sold by the load.",
  body: "We take bulk orders only. That keeps us close to the people who move fruit at scale.",
  buyers: [
    { name: "Mother Dairy", note: "One of the big names our kinnow goes to" },
    { name: "Mandis", note: "Wholesale fruit markets, straight from the farm" },
  ],
} as const;

export const next = {
  title: "Kinnow today. More fruit next.",
  body: "We plan to grow more than one fruit. If you buy at volume, tell us what you would want from the same farm.",
  cta: "Tell us what to grow",
} as const;
