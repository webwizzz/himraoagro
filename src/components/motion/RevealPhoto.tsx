"use client";

import Image from "next/image";
import { useRef } from "react";
import type { Photo } from "@/content/images";
import { cn } from "@/lib/cn";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

type Props = {
  photo: Photo;
  /** Sets the frame: give it a width and an aspect ratio or a height. */
  className?: string;
  sizes: string;
  /** Turn on for a photo that is visible as the page opens. */
  preload?: boolean;
};

/** A photo that opens upwards once, then drifts slightly inside its frame. */
export function RevealPhoto({ photo, className, sizes, preload }: Props) {
  const frame = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(MOTION_OK, () => {
        if (!preload) {
          gsap.from(".photo-mask", {
            clipPath: "inset(100% 0% 0% 0%)",
            duration: 1.2,
            ease: "expo.inOut",
            scrollTrigger: {
              trigger: frame.current,
              start: "top 88%",
              once: true,
            },
          });
        }
        gsap.fromTo(
          "img",
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: "none",
            scrollTrigger: {
              trigger: frame.current,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    },
    { scope: frame },
  );

  return (
    <div ref={frame} className={cn("relative overflow-hidden rounded-3xl", className)}>
      <div className="photo-mask absolute inset-0" style={{ clipPath: "inset(0% 0% 0% 0%)" }}>
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          sizes={sizes}
          placeholder="blur"
          preload={preload}
          className="scale-[1.14] object-cover"
        />
      </div>
    </div>
  );
}
