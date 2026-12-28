import { clamp, damp, hermite, lerp, steadySlopes } from "@/lib/math";
import {
  initialState,
  numericKeys,
  type StageNumbers,
  type StageState,
  type Tone,
} from "./state";

/**
 * One pose of the stage, pinned to a scroll position inside a section.
 * Position = section top + `at` x section height + `vh` x viewport height.
 */
export type StageKey = {
  at?: number;
  vh?: number;
  to: Partial<StageState>;
  /** Extra overrides for portrait screens */
  portrait?: Partial<StageState>;
  /**
   * Selector inside the section: the fruit sits exactly on this element. Later
   * keys keep the anchor until one of them sets x, y or scale itself.
   */
  anchor?: string;
  /** What may be asked for here without scrolling, so its models are at hand */
  mayShow?: Partial<StageNumbers>;
};

type Track = { el: HTMLElement; keys: StageKey[] };

type Rgb = [number, number, number];

type Resolved = {
  y: number;
  state: StageState;
  mayShow: StageState | null;
  rgb: Rgb;
  anchor: HTMLElement | null;
  /** How fast each value is changing as it passes this key, per pixel */
  slope: StageNumbers;
  rgbSlope: Rgb;
};

const placeKeys = ["x", "y", "scale"] as const;

const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/**
 * Turns scroll position into a stage state.
 *
 * Sections register keyframes; the director sorts them down the page and draws
 * one smooth curve through them, so things keep moving through a key instead of
 * stopping at it. The result depends only on where the page is scrolled, so
 * jumping, resizing and scrolling back up can never leave it out of step.
 */
class Director {
  /** Smoothed values the renderer reads every frame */
  readonly live: StageNumbers = { ...initialState };
  readonly bg: Rgb = toRgb(initialState.bg);
  /** 0 before the fruit has risen, 1 after. Driven by the hero intro. */
  intro = { value: 1 };
  /** Values that win over the scroll keyframes, e.g. while a form is filled in */
  overrides: Partial<StageNumbers> = {};
  /** Whole turns the fruit has made in reaction to something, eased */
  turns = 0;

  private tracks = new Set<Track>();
  private keys: Resolved[] = [];
  private dirty = true;
  private snapNext = true;
  private tone: Tone | null = null;
  private turnsAsked = 0;
  private target: StageNumbers = { ...initialState };
  private targetBg: Rgb = toRgb(initialState.bg);

  register(el: HTMLElement, keys: StageKey[]) {
    const track = { el, keys };
    if (this.tracks.size === 0) this.snapNext = true;
    this.tracks.add(track);
    this.dirty = true;
    return () => {
      this.tracks.delete(track);
      this.dirty = true;
    };
  }

  /** One full turn on the spot, so the fruit ends up facing the same way. */
  twirl() {
    this.turnsAsked++;
  }

  /** Jump to the next pose instead of easing. For page changes, under cover. */
  snap() {
    this.snapNext = true;
    this.dirty = true;
  }

  /** Call when layout may have moved. Measuring waits for the next frame. */
  invalidate = () => {
    this.dirty = true;
  };

  private measure() {
    this.dirty = false;
    const scroll = window.scrollY;
    const vh = window.innerHeight;
    const portrait = window.innerWidth < window.innerHeight;

    const placed = [...this.tracks]
      .flatMap(({ el, keys }) => {
        const box = el.getBoundingClientRect();
        return keys.map((key) => ({
          y: box.top + scroll + (key.at ?? 0) * box.height + (key.vh ?? 0) * vh,
          key,
          anchor: key.anchor ? el.querySelector<HTMLElement>(key.anchor) : null,
        }));
      })
      .sort((a, b) => a.y - b.y);

    // Each key only states what changes; everything else carries over.
    let carried = initialState;
    let held: HTMLElement | null = null;
    this.keys = placed.map(({ y, key, anchor }) => {
      carried = { ...carried, ...key.to, ...(portrait ? key.portrait : null) };
      if (anchor) held = anchor;
      else if ("x" in key.to || "y" in key.to || "scale" in key.to) held = null;
      const rgb = toRgb(carried.bg);
      // The element decides the size, this only says that there is one
      const state = held ? { ...carried, scale: 1 } : carried;
      return {
        y,
        state,
        mayShow: key.mayShow ? { ...state, ...key.mayShow } : null,
        rgb,
        anchor: held,
        slope: { ...initialState },
        rgbSlope: [0, 0, 0],
      };
    });

    const { keys } = this;
    const ys = keys.map((key) => key.y);
    for (const k of numericKeys) {
      const slopes = steadySlopes(
        ys,
        keys.map((key) => key.state[k]),
      );
      keys.forEach((key, i) => (key.slope[k] = slopes[i]));
    }
    for (let c = 0; c < 3; c++) {
      const slopes = steadySlopes(
        ys,
        keys.map((key) => key.rgb[c]),
      );
      keys.forEach((key, i) => (key.rgbSlope[c] = slopes[i]));
    }
    // An element moves with the page, so come to rest on it and next to it
    keys.forEach((key, i) => {
      if (key.anchor || keys[i - 1]?.anchor || keys[i + 1]?.anchor)
        for (const k of placeKeys) key.slope[k] = 0;
    });
  }

  /** Viewports of scrolling until a pose that passes `test` comes into play. */
  distance(test: (state: StageState) => boolean) {
    if (this.dirty) this.measure();
    const y = window.scrollY;
    const vh = window.innerHeight;
    let nearest = Infinity;
    this.keys.forEach(({ state, mayShow }, i) => {
      if (mayShow && test(mayShow)) nearest = Math.min(nearest, vh);
      if (!test(state)) return;
      const from = this.keys[Math.max(0, i - 1)].y;
      const to = this.keys[Math.min(this.keys.length - 1, i + 1)].y;
      nearest = Math.min(nearest, Math.max(from - y, y - to, 0));
    });
    return nearest / vh;
  }

  private place(key: Resolved): Pick<StageNumbers, (typeof placeKeys)[number]> {
    if (!key.anchor) return key.state;
    const box = key.anchor.getBoundingClientRect();
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      x: ((box.left + box.width / 2) / w) * 2 - 1,
      y: 1 - ((box.top + box.height / 2) / h) * 2,
      scale: (box.width / Math.min(w, h)) * 3,
    };
  }

  update(dt: number) {
    if (this.dirty) this.measure();
    const { keys, target, live } = this;
    if (keys.length === 0) return;

    const y = window.scrollY;
    let i = keys.findIndex((key) => key.y > y);
    if (i === -1) i = keys.length;
    const a = keys[Math.max(0, i - 1)];
    const b = keys[Math.min(keys.length - 1, i)];
    const span = b.y - a.y;
    const t = span > 0 ? clamp((y - a.y) / span) : 0;

    for (const k of numericKeys)
      target[k] = hermite(
        a.state[k],
        b.state[k],
        a.slope[k] * span,
        b.slope[k] * span,
        t,
      );
    if (a.anchor || b.anchor) {
      const from = this.place(a);
      const to = this.place(b);
      for (const k of placeKeys) target[k] = hermite(from[k], to[k], 0, 0, t);
    }
    Object.assign(target, this.overrides);
    for (let c = 0; c < 3; c++)
      this.targetBg[c] = hermite(
        a.rgb[c],
        b.rgb[c],
        a.rgbSlope[c] * span,
        b.rgbSlope[c] * span,
        t,
      );

    const f = this.snapNext ? 1 : damp(9, dt);
    this.snapNext = false;
    for (const k of numericKeys) live[k] = lerp(live[k], target[k], f);
    for (let c = 0; c < 3; c++) this.bg[c] = lerp(this.bg[c], this.targetBg[c], f);
    this.turns = lerp(this.turns, this.turnsAsked, damp(2.4, dt));

    const root = document.documentElement;
    root.style.setProperty(
      "--page",
      `rgb(${this.bg.map((c) => Math.round(c)).join(" ")})`,
    );
    const tone = t < 0.5 ? a.state.tone : b.state.tone;
    if (tone !== this.tone) {
      this.tone = tone;
      root.dataset.tone = tone;
    }
  }
}

export const director = new Director();
