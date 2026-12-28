/** Loads the kinnow frames once and shares them between pages. */

export const FRAME_COUNT = 60;
export type SequenceSize = "sm" | "lg";

export const frameUrl = (size: SequenceSize, index: number) =>
  `/sequence/${size}/${String(index).padStart(3, "0")}.webp`;

type Store = {
  frames: (HTMLImageElement | undefined)[];
  listeners: Set<(index: number) => void>;
  started: boolean;
};

const stores = new Map<SequenceSize, Store>();

function store(size: SequenceSize): Store {
  const existing = stores.get(size);
  if (existing) return existing;
  const created: Store = {
    frames: new Array(FRAME_COUNT),
    listeners: new Set(),
    started: false,
  };
  stores.set(size, created);
  return created;
}

/** Coarse to fine: a few frames across the whole turn first, then the gaps. */
function loadOrder() {
  const order = new Set<number>([0, FRAME_COUNT - 1]);
  for (const step of [12, 6, 3, 1]) {
    for (let i = 0; i < FRAME_COUNT; i += step) order.add(i);
  }
  return [...order];
}

/** Resolves once the page itself has loaded and the browser has a quiet moment. */
const pageSettled = () =>
  new Promise<void>((resolve) => {
    const whenIdle = () =>
      "requestIdleCallback" in window
        ? window.requestIdleCallback(() => resolve(), { timeout: 1500 })
        : setTimeout(resolve, 300);
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });
  });

async function start(size: SequenceSize) {
  const target = store(size);
  if (target.started) return;
  target.started = true;
  const queue = loadOrder();

  const load = async (index: number) => {
    const image = new Image();
    image.src = frameUrl(size, index);
    try {
      await image.decode();
    } catch {
      return; // A missing frame is skipped. The nearest one is drawn instead.
    }
    target.frames[index] = image;
    for (const listener of target.listeners) listener(index);
  };
  const worker = async () => {
    for (let index = queue.shift(); index !== undefined; index = queue.shift()) {
      await load(index);
    }
  };

  // The first frame is part of the opening view. The rest can wait their turn.
  await load(queue.shift() ?? 0);
  await pageSettled();
  await Promise.all(Array.from({ length: 6 }, worker));
}

export function watchSequence(size: SequenceSize, onFrame: (index: number) => void) {
  const target = store(size);
  target.listeners.add(onFrame);
  void start(size);
  return () => {
    target.listeners.delete(onFrame);
  };
}

/** The loaded frame closest to the one asked for. */
export function nearestFrame(size: SequenceSize, index: number) {
  const { frames } = store(size);
  for (let distance = 0; distance < FRAME_COUNT; distance++) {
    const frame = frames[index - distance] ?? frames[index + distance];
    if (frame) return frame;
  }
  return undefined;
}
