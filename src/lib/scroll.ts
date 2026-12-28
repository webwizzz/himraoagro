import type Lenis from "lenis";

let instance: Lenis | null = null;

export const setLenis = (lenis: Lenis | null) => {
  instance = lenis;
};

export function scrollToTop(immediate = false) {
  if (instance) instance.scrollTo(0, { immediate, force: true });
  else window.scrollTo(0, 0);
}
