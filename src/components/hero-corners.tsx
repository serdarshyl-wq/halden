"use client";

import type { CSSProperties } from "react";
import { INTRO } from "@/config/intro";
import { reached, useIntro } from "@/lib/intro-store";

const { corners, titleMove: move } = INTRO;

const FADE =
  "transition-opacity duration-(--corner-fade) ease-out motion-reduce:transition-none";

// The first screen's bottom corners, on one baseline. The reserve link takes
// the intro counter's place as the counter fades.
export function HeroCorners() {
  const reserve = useIntro((s) => s.phase === "revealing" || s.phase === "done");
  const edition = useIntro((s) => reached(s.stage, "seated"));
  const pace = useIntro((s) => s.pace);
  const style = {
    "--corner-fade": `${move.cornerFade * pace}s`,
  } as CSSProperties;

  return (
    <div
      style={style}
      className="pointer-events-none absolute inset-x-0 top-0 z-50 h-svh font-mono text-[0.6875rem] font-[450] tracking-[0.24em] uppercase"
    >
      <p
        className={`absolute bottom-9 left-10 text-white/50 ${FADE} ${edition ? "" : "opacity-0"}`}
      >
        {corners.edition}
      </p>
      <a
        href={corners.reserve.href}
        inert={!reserve}
        className={`group/reserve pointer-events-auto absolute right-10 bottom-9 flex items-center gap-4 text-white focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-accent ${FADE} ${reserve ? "" : "opacity-0"}`}
      >
        {corners.reserve.label}
        <svg
          aria-hidden
          viewBox="0 0 16 10"
          className="w-4 text-accent transition-transform duration-500 ease-out group-hover/reserve:translate-x-1 motion-reduce:transition-none"
        >
          <path
            d="M0 5h15M11 1l4 4-4 4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
      </a>
    </div>
  );
}
