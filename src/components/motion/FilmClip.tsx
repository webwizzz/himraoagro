"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/content/images";
import { MOTION_OK } from "@/lib/gsap";

type Props = { src: string; poster: Photo; title: string };

/**
 * A silent looping clip that downloads and plays only while it is on screen.
 * The button always wins: once a visitor pauses a clip it stays paused. With
 * reduced motion it waits for the button.
 */
export function FilmClip({ src, poster, title }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const held = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const element = video.current!;
    held.current = !window.matchMedia(MOTION_OK).matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) element.pause();
        else if (!held.current) play(element);
      },
      { threshold: 0.4 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const element = video.current!;
    held.current = !element.paused;
    if (element.paused) play(element);
    else element.pause();
  };

  return (
    <div className="relative aspect-9/16 overflow-hidden rounded-3xl bg-leaf-900 md:aspect-3/4">
      <Image
        src={poster.src}
        alt={poster.alt}
        fill
        sizes="(min-width: 48rem) 30vw, 76vw"
        placeholder="blur"
        className="object-cover"
      />
      <video
        ref={video}
        src={src}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden
        tabIndex={-1}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="absolute inset-0 size-full object-cover"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={`${playing ? "Pause" : "Play"} clip: ${title}`}
        className="absolute right-4 bottom-4 grid size-12 place-items-center rounded-full bg-paper text-leaf-950 transition-colors duration-300 hover:bg-sun"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="currentColor">
          <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} />
        </svg>
      </button>
    </div>
  );
}

/** Phones in low power mode refuse to autoplay. The still picture stays up instead. */
const play = (element: HTMLVideoElement) => void element.play().catch(() => {});
