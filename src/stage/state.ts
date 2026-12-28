/**
 * Everything the WebGL stage can show, as plain numbers.
 *
 * Fruit position is in half-viewports from the centre (x: 1 is the right edge,
 * y: 1 is the top edge). Scale 1 means the fruit is a third of the short side.
 */
export type StageNumbers = {
  x: number;
  y: number;
  scale: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  /** Size against a full grown fruit, 0 to 1. With 0 the twig is bare */
  grow: number;
  /** 0 hard green, 1 full orange */
  ripe: number;
  /** 0 nothing, 0.25 a bud, 1 open flower, 2 only the cup is left for the fruit */
  bloom: number;
  /** 1 stem and leaves attached, 0 pulled off and out of view */
  leaves: number;
  /** 0 closed, 1 peel fully open */
  open: number;
  /** 0 packed, 1 segments apart */
  explode: number;
  fog: number;
  /** 0 empty, 1 screen full of juice, 2 dissolved into an orange page */
  flood: number;
  /** above 0.5 fruit pours in, below it falls away */
  pile: number;
  orchard: number;
  /** distance walked down the orchard rows, in world units */
  walk: number;
};

export type Tone = "light" | "dark";

export type StageState = StageNumbers & {
  /** Page background as a hex colour */
  bg: string;
  /** Which way the page background reads, so the header can match */
  tone: Tone;
};

export const initialState: StageState = {
  x: 0,
  y: 0,
  scale: 0,
  rotX: 0.25,
  rotY: 0,
  rotZ: 0,
  grow: 1,
  ripe: 1,
  bloom: 0,
  leaves: 1,
  open: 0,
  explode: 0,
  fog: 0,
  flood: 0,
  pile: 0,
  orchard: 0,
  walk: 0,
  bg: "#d3ddd8",
  tone: "light",
};

export const numericKeys = (Object.keys(initialState) as (keyof StageState)[]).filter(
  (key): key is keyof StageNumbers => typeof initialState[key] === "number",
);
