"use client";

import { useEffect, type RefObject } from "react";
import { director, type StageKey } from "@/stage/director";

/** Registers a section's stage keyframes. Keep `keys` at module scope. */
export function useStageTrack(ref: RefObject<HTMLElement | null>, keys: StageKey[]) {
  useEffect(() => {
    if (!ref.current) return;
    return director.register(ref.current, keys);
  }, [ref, keys]);
}
