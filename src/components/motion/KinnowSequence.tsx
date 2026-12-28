"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { cn } from "@/lib/cn";
import { FRAME_COUNT, nearestFrame, watchSequence, type SequenceSize } from "@/lib/sequence";

export type KinnowHandle = {
  /** 0 is the fruit against the low sun, 1 is turned round in full light. */
  setProgress: (progress: number) => void;
};

type Props = {
  ref?: Ref<KinnowHandle>;
  className?: string;
  /** Where the turn starts before anything drives it. */
  initial?: number;
};

/** The kinnow, turned by whatever calls `setProgress`: scroll, a form, a pointer. */
export function KinnowSequence({ ref, className, initial = 0 }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const progress = useRef(initial);
  const drawRef = useRef<() => void>(() => {});

  useImperativeHandle(ref, () => ({
    setProgress(next) {
      progress.current = Math.min(1, Math.max(0, next));
      drawRef.current();
    },
  }));

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const size: SequenceSize = window.matchMedia("(min-width: 48rem)").matches ? "lg" : "sm";
    let drawn: HTMLImageElement | undefined;

    const draw = () => {
      const frame = nearestFrame(size, Math.round(progress.current * (FRAME_COUNT - 1)));
      if (!frame || frame === drawn) return;
      if (element.width !== frame.naturalWidth) {
        element.width = frame.naturalWidth;
        element.height = frame.naturalHeight;
      }
      context.clearRect(0, 0, element.width, element.height);
      context.drawImage(frame, 0, 0);
      drawn = frame;
    };

    drawRef.current = draw;
    draw();
    const stop = watchSequence(size, draw);
    return () => {
      stop();
      drawRef.current = () => {};
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      width={900}
      height={900}
      role="img"
      aria-label="A ripe kinnow with two green leaves"
      className={cn("aspect-square", className)}
    />
  );
}
