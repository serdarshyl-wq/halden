"use client";

import { useEffect, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactLenis, useLenis } from "lenis/react";
import type { LenisOptions } from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// Lower lerp = longer glide. GSAP's ticker drives the loop.
const OPTIONS: LenisOptions = {
  autoRaf: false,
  lerp: 0.07,
};

export function LenisProvider({ children }: { children: ReactNode }) {
  const lenis = useLenis(ScrollTrigger.update);

  useEffect(() => {
    if (!lenis) return;
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    return () => gsap.ticker.remove(raf);
  }, [lenis]);

  return (
    <ReactLenis root options={OPTIONS}>
      {children}
    </ReactLenis>
  );
}
