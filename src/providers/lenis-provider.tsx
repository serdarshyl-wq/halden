"use client";

import { useEffect, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ReactLenis, useLenis } from "lenis/react";
import type { LenisOptions } from "lenis";
import { useReducedMotion } from "motion/react";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// Lower lerp = longer glide. GSAP's ticker drives the loop.
const OPTIONS: LenisOptions = {
  autoRaf: false,
  lerp: 0.07,
};

export function LenisProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const lenis = useLenis(ScrollTrigger.update);

  useEffect(() => {
    if (!lenis) return;
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    return () => gsap.ticker.remove(raf);
  }, [lenis]);

  // Sibling, not wrapper: a context above the page would client-render it again
  // when Lenis mounts before the page has hydrated. useLenis reads the root store.
  // Reduced motion: native scroll, no Lenis.
  return (
    <>
      {!reducedMotion && <ReactLenis root options={OPTIONS} />}
      {children}
    </>
  );
}
