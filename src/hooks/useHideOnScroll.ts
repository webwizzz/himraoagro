"use client";

import { useEffect, useState } from "react";

/** True while the visitor is scrolling down, away from the top. */
export function useHideOnScroll(offset = 240) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const now = window.scrollY;
      if (Math.abs(now - last) < 6) return;
      setHidden(now > last && now > offset);
      last = now;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [offset]);

  return hidden;
}
