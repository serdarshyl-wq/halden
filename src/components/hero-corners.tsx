"use client";

import type { CSSProperties } from "react";
import { INTRO } from "@/config/intro";
import { reached, useIntro } from "@/lib/intro-store";
import bgBack from "../../public/images/halden_bg_back.webp";
import { Button } from "./button";

const { edition, reserve, titleMove: move } = INTRO;

const STYLE = {
  // The photo fills the page width, so its rows are a share of 100vw.
  "--reserve-y": `calc(100vw * ${(bgBack.height / bgBack.width) * reserve.y})`,
} as CSSProperties;

const FADE =
  "transition-opacity duration-(--corner-fade) ease-out motion-reduce:transition-none";

// The edition line in the bottom-left corner, and the reserve button under
// the roll, which comes in as the intro counter fades.
export function HeroCorners() {
  const shown = useIntro((s) => s.phase === "revealing" || s.phase === "done");
  const seated = useIntro((s) => reached(s.stage, "seated"));
  const pace = useIntro((s) => s.pace);
  const style = {
    ...STYLE,
    "--corner-fade": `${move.cornerFade * pace}s`,
  } as CSSProperties;

  return (
    <div
      style={style}
      className="pointer-events-none absolute inset-x-0 top-0 z-50 h-svh font-mono text-[0.6875rem] font-[450] tracking-[0.24em] uppercase"
    >
      <p
        className={`absolute bottom-9 left-10 text-white/50 ${FADE} ${seated ? "" : "opacity-0"}`}
      >
        {edition}
      </p>
      <div
        className={`pointer-events-auto absolute top-(--reserve-y) left-1/2 -translate-1/2 ${FADE} ${shown ? "" : "opacity-0"}`}
      >
        <Button href={reserve.href} inert={!shown}>
          {reserve.label}
        </Button>
      </div>
    </div>
  );
}
