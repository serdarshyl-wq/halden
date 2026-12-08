"use client";

import { useEffect, useRef } from "react";
import { startPen } from "@/lib/mark-pen";

// The canvas the intro's pen draws the H's outline on.
export function MarkPen({ className }: { className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const outline = document.querySelector<SVGPathElement>("[data-mark-fill]")!;
    startPen(canvas.current!, outline.getTotalLength());
  }, []);

  return (
    <canvas ref={canvas} data-mark-pen aria-hidden className={className} />
  );
}
