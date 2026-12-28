"use client";

import { useRef, useState, type ReactNode } from "react";
import { KinnowSequence, type KinnowHandle } from "@/components/motion/KinnowSequence";
import { EnquiryForm } from "./EnquiryForm";
import { gsap } from "@/lib/gsap";

/** The kinnow beside the form turns into the light as the form is filled in. */
export function ContactScene({ children }: { children: ReactNode }) {
  const kinnow = useRef<KinnowHandle>(null);
  const turn = useRef({ progress: 0 });
  const [round, setRound] = useState(0);

  const turnTo = (progress: number) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gsap.to(turn.current, {
      progress,
      duration: reduced ? 0 : 1.1,
      ease: "power3.out",
      overwrite: true,
      onUpdate: () => kinnow.current?.setProgress(turn.current.progress),
    });
  };

  return (
    <div className="shell grid gap-10 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-5">
        <div className="phone-center lg:sticky lg:top-28">
          {children}
          <KinnowSequence
            ref={kinnow}
            className="-mt-4 hidden w-full max-w-md lg:-ml-6 lg:block xl:max-w-lg"
          />
        </div>
      </div>
      <div className="lg:col-span-7">
        <EnquiryForm
          key={round}
          onProgress={turnTo}
          onRestart={() => {
            setRound(round + 1);
            turnTo(0);
          }}
        />
      </div>
    </div>
  );
}
