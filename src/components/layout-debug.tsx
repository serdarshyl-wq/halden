"use client";

import { useEffect, useRef } from "react";
import { PHONE } from "@/config/layout";

// The modes, as the `phone` and `tablet` variants in globals.css.
const MODES = [
  ["(width < 48rem)", "Phone", "phone layout"],
  [PHONE, "Tablet portrait", "phone layout"],
  [
    "(orientation: landscape) and (width < 80rem)",
    "Tablet landscape",
    "desktop layout, fitted",
  ],
  ["all", "Desktop", "desktop layout"],
] as const;

// Development: the viewport's size and its mode, top right.
export function LayoutDebug() {
  const out = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const show = () => {
      const [, mode, layout] = MODES.find(
        ([query]) => matchMedia(query).matches,
      )!;
      out.current!.textContent = `${innerWidth} × ${innerHeight} · ${mode} · ${layout}`;
    };
    show();
    addEventListener("resize", show);
    return () => removeEventListener("resize", show);
  }, []);

  return (
    <p
      ref={out}
      aria-hidden
      className="pointer-events-none fixed top-2 right-2 z-[100] rounded-md bg-black/75 px-3 py-1.5 font-mono text-[0.6875rem] leading-none tracking-[0.05em] text-white"
    />
  );
}
