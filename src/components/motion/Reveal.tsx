"use client";

import { useRef, type ElementType, type ReactNode } from "react";
import { gsap, motion, SplitText, useGSAP } from "@/lib/gsap";

/** Lines rise out of a mask as the text scrolls into view. */
export function Reveal({
  as: Tag = "p",
  children,
  className,
  delay = 0,
}: {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(motion.ok, () => {
        gsap.set(el, { visibility: "visible" });
        const split = SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "reveal-line",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 115,
              rotate: 2.5,
              transformOrigin: "0% 100%",
              duration: 1.1,
              stagger: 0.09,
              delay,
              ease: "expo.out",
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            }),
        });
        return () => split.revert();
      });
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} data-reveal className={className}>
      {children}
    </Tag>
  );
}
