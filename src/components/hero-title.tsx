"use client";

import gsap from "gsap";
import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { INTRO } from "@/config/intro";
import { getIntro, reached, useIntro } from "@/lib/intro-store";
import bgBack from "../../public/images/halden_bg_back.webp";

const { title, titleMove: move } = INTRO;

// The photo fills the page width, so its rows are a share of 100vw.
const row = (share: number) =>
  `calc(100vw * ${(bgBack.height / bgBack.width) * share})`;

const STYLE = {
  "--title-size": `calc((100vw - 2 * ${title.margin}) / ${title.lineEm})`,
  "--title-tracking": `${title.tracking}em`,
  "--title-weight": title.weight,
  "--title-margin": title.margin,
  "--hero-scale": title.heroScale,
  "--rest-width": `${title.restEm * title.heroScale}em`,
  "--intro-y": row(title.introY),
  "--lead-y": row(title.leadY),
  "--rest-y": row(title.restY),
  "--melt": title.melt,
  "--reveal-duration": `${INTRO.timing.leadEnter}s`,
  "--reveal-ease": INTRO.ease.leadEnter,
} as CSSProperties;

// Hero layout by default (and with reduced motion); the intro variant lays
// the parts out as one centred line. Boxes are 1em tall, centred on their row.
const PART =
  "absolute inline-block [transform:scale(var(--hero-scale))] intro:static intro:[transform:none]";
const REST =
  "top-[calc(var(--rest-y)-0.5em)] origin-right [mask-image:linear-gradient(to_bottom,black_45%,rgb(0_0_0/var(--melt)))] intro:[mask-image:none]";

// A clipping window each word slides into from the left. Padding keeps the
// comma and the cap tops inside the clip; the negative margin keeps the line box.
const WINDOW = "inline-block overflow-hidden py-[0.2em] -my-[0.2em] align-bottom";

function Word({ children }: { children: string }) {
  return (
    <span className={WINDOW}>
      <span
        data-title-word
        className="inline-block [transform:translateX(-100%)] motion-reduce:[transform:none]"
      >
        {children}
      </span>
    </span>
  );
}

const reduced = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

// One line through the intro; on the fast open the second line parts around
// the roll's place and "Time" takes the sky.
export function HeroTitle() {
  const h1 = useRef<HTMLHeadingElement>(null);
  const open = useIntro((s) => reached(s.stage, "open"));

  // FLIP: note where the intro line has each part, switch to the hero layout,
  // hold every part there, then send each to its place.
  useLayoutEffect(() => {
    if (!open || reduced()) return;
    const parts = [
      ...h1.current!.querySelectorAll<HTMLElement>("[data-title-part]"),
    ];
    const first = parts.map((part) => part.getBoundingClientRect());
    for (const part of parts) part.style.transform = "none";
    h1.current!.dataset.layout = "hero";
    parts.forEach((part, i) => {
      const box = part.getBoundingClientRect();
      gsap.set(part, {
        x: first[i].left - box.left,
        y: first[i].top - box.top,
        scale: 1,
      });
    });

    // In turn: "without", "the rush.", then "Time".
    const pace = getIntro().pace;
    const [lead, ...rest] = parts;
    rest.forEach((part, i) => {
      gsap.fromTo(
        part,
        { "--melt": 1 },
        {
          x: 0,
          y: 0,
          scale: title.heroScale,
          "--melt": title.melt,
          duration: move.rest * pace,
          ease: move.ease,
          delay: i * move.step * pace,
          clearProps: "transform",
        },
      );
    });
    gsap.to(lead, {
      x: 0,
      y: 0,
      scale: title.heroScale,
      duration: move.lead * pace,
      ease: move.leadEase,
      delay: rest.length * move.step * pace,
      clearProps: "transform",
    });
    return () => {
      gsap.killTweensOf(parts);
    };
  }, [open]);

  return (
    <h1
      ref={h1}
      data-layout="intro"
      aria-label={title.label}
      style={STYLE}
      className="absolute inset-x-0 top-0 z-50 text-(length:--title-size) leading-none font-(--title-weight) tracking-(--title-tracking) whitespace-nowrap uppercase intro:pt-[calc(var(--intro-y)-0.5em)] intro:text-center"
    >
      <span
        data-title-part
        aria-hidden
        className={`${PART} inset-x-0 top-[calc(var(--lead-y)-0.5em)] mx-auto w-fit origin-center`}
      >
        <span className={WINDOW}>
          <span className="inline-block animate-slide-in motion-reduce:animate-none">
            {title.lead}
          </span>
        </span>
      </span>{" "}
      <span
        data-title-part
        aria-hidden
        className={`${PART} ${REST} right-[calc(100%-var(--title-margin)-var(--rest-width))]`}
      >
        <Word>{title.rest[0]}</Word>
      </span>{" "}
      <span
        data-title-part
        aria-hidden
        className={`${PART} ${REST} right-(--title-margin)`}
      >
        <Word>{title.rest[1]}</Word> <Word>{title.rest[2]}</Word>
      </span>
    </h1>
  );
}
