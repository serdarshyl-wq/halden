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
  "--reserve-ease": reserve.ease,
} as CSSProperties;

// In place by default (and with reduced motion); the intro variant holds the
// button just below the page.
const RESERVE =
  "pointer-events-auto absolute top-(--reserve-y) left-1/2 -translate-1/2 transition-[translate] duration-(--reserve-rise) ease-(--reserve-ease) motion-reduce:transition-none intro:translate-y-[calc(100svh-var(--reserve-y))]";

// Once the roll is seated: the reserve button rises under it and the edition
// line fades in at the bottom right.
export function HeroCorners() {
  const seated = useIntro((s) => reached(s.stage, "seated"));
  const pace = useIntro((s) => s.pace);
  const style = {
    ...STYLE,
    "--reserve-rise": `${reserve.rise * pace}s`,
    "--corner-fade": `${move.cornerFade * pace}s`,
  } as CSSProperties;

  return (
    <div
      style={style}
      className="pointer-events-none absolute inset-x-0 top-0 z-50 h-svh"
    >
      <div
        data-layout={seated ? "hero" : "intro"}
        className={RESERVE}
      >
        <Button href={reserve.href} inert={!seated}>
          {reserve.label}
        </Button>
      </div>
      <p
        className={`absolute right-10 bottom-9 font-mono text-[0.8125rem] font-[450] tracking-[0.2em] text-white/80 uppercase transition-opacity duration-(--corner-fade) ease-out motion-reduce:transition-none ${seated ? "" : "opacity-0"}`}
      >
        {edition}
      </p>
    </div>
  );
}
