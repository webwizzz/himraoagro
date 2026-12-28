"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { gsap, motion, ScrollTrigger } from "@/lib/gsap";
import { scrollToTop } from "@/lib/scroll";
import { director } from "@/stage/director";

const TransitionContext = createContext<(href: string) => void>(() => {});
export const usePageTransition = () => useContext(TransitionContext);

/** A sheet of juice between two wavy edges. Heights are percentages from the top. */
function sheet(top: number, bottom: number, bulge: number) {
  return `M0 ${top} Q25 ${top - bulge} 50 ${top} T100 ${top} L100 ${bottom} Q75 ${
    bottom + bulge
  } 50 ${bottom} T0 ${bottom} Z`;
}

export function PageTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const path = useRef<SVGPathElement>(null);
  const covering = useRef(false);
  const failsafe = useRef<ReturnType<typeof setTimeout>>(undefined);

  const draw = useCallback(
    (
      from: [number, number],
      to: [number, number],
      duration: number,
      done?: () => void,
    ) => {
      const state = { t: 0 };
      gsap.to(state, {
        t: 1,
        duration,
        ease: "power3.inOut",
        onUpdate: () => {
          const { t } = state;
          path.current?.setAttribute(
            "d",
            sheet(
              gsap.utils.interpolate(from[0], to[0], t),
              gsap.utils.interpolate(from[1], to[1], t),
              Math.sin(t * Math.PI) * 9,
            ),
          );
        },
        onComplete: done,
      });
    },
    [],
  );

  const reveal = useCallback(() => {
    if (!covering.current) return;
    covering.current = false;
    clearTimeout(failsafe.current);
    draw([-5, 105], [-20, -10], 0.75);
  }, [draw]);

  const navigate = useCallback(
    (href: string) => {
      const target = new URL(href, window.location.href).pathname;
      if (target === window.location.pathname) {
        router.push(href);
        scrollToTop();
        return;
      }
      if (covering.current) return;
      if (!window.matchMedia(motion.ok).matches) {
        router.push(href);
        return;
      }
      covering.current = true;
      router.prefetch(href);
      draw([110, 120], [-5, 105], 0.6, () => {
        router.push(href);
        failsafe.current = setTimeout(reveal, 5000);
      });
    },
    [draw, reveal, router],
  );

  // The new page is mounted: line everything up, then lift the cover.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (covering.current) scrollToTop(true);
    director.snap();
    const frame = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      reveal();
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, reveal]);

  return (
    <TransitionContext value={navigate}>
      {children}
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 z-50 h-lvh w-full"
      >
        <path ref={path} className="fill-kinnow" />
      </svg>
    </TransitionContext>
  );
}
