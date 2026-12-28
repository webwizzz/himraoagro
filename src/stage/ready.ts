let settle: () => void;

/** Resolves once the 3D stage is drawing, or it is clear that pages must not wait. */
export const stageSettled = new Promise<void>((resolve) => {
  settle = resolve;
});

/** "on" while the 3D stage draws, "off" shows photographs in its place. */
export function setStage(state: "on" | "off") {
  document.documentElement.dataset.stage = state;
  settle();
}
