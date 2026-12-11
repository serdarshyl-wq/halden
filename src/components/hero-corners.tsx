"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { INTRO } from "@/config/intro";
import { exitRange, TIME } from "@/config/time";
import { reached, useIntro } from "@/lib/intro-store";
import { useReserveLink } from "@/lib/reserve";
import bgBack from "../../public/images/halden_bg_back.webp";
import { Button } from "./button";
import { ReserveLabel } from "./reserve-label";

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
// line fades in at the bottom right. Both fade as the backdrop darkens,
// and the button leaves the tab order.
export function HeroCorners() {
  const corners = useRef<HTMLDivElement>(null);
  const seated = useIntro((s) => reached(s.stage, "seated"));
  const toReserve = useReserveLink();
  const lifting = useIntro((s) => s.webgl && reached(s.stage, "opened"));

  useLayoutEffect(() => {
    if (!lifting || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const el = corners.current!;
    const fade = gsap.to(el, { opacity: 0, ease: "none", paused: true });
    const trigger = ScrollTrigger.create({
      ...exitRange(TIME.exit.corners),
      scrub: true,
      animation: fade,
      onUpdate: ({ progress }) => {
        el.inert = progress > 0.5;
      },
    });
    return () => {
      trigger.kill();
      fade.kill();
    };
  }, [lifting]);
  const pace = useIntro((s) => s.pace);
  const style = {
    ...STYLE,
    "--reserve-rise": `${reserve.rise * pace}s`,
    "--corner-fade": `${move.cornerFade * pace}s`,
  } as CSSProperties;

  return (
    <div
      ref={corners}
      style={style}
      className="pointer-events-none absolute inset-x-0 top-0 z-50 h-svh"
    >
      <div data-layout={seated ? "hero" : "intro"} className={RESERVE}>
        <Button href={reserve.href} inert={!seated} onClick={toReserve}>
          <ReserveLabel own={reserve.label} />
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
