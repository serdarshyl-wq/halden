"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { INTRO } from "@/config/intro";
import { exitRange, TIME } from "@/config/time";
import { getIntro, reached, useIntro } from "@/lib/intro-store";

const { title, titleMove: move } = INTRO;

const STYLE = {
  // Widths and the baseline in em; classes size and place the title by them.
  "--title-line": title.lineEm,
  "--title-first-line": title.firstLineEm,
  "--title-baseline": title.baselineEm,
  "--title-tracking": `${title.tracking}em`,
  "--title-weight": title.weight,
  "--title-margin": title.margin,
  "--hero-scale": title.heroScale,
  "--rest-width": `${title.restEm * title.heroScale}em`,
  "--rest-em": title.restEm,
  "--roll-half": title.rollHalf,
  "--roll-gap": title.rollGap,
  // Rows as shares of the photo's height; classes place them on the photo.
  "--intro-row": title.introY,
  "--lead-row": title.leadY,
  "--rest-row": title.restY,
  "--lid-row": title.lidY,
  "--melt": title.melt,
  "--reveal-duration": `${INTRO.timing.words}s`,
  "--reveal-ease": INTRO.ease.words,
} as CSSProperties;

// Hero layout by default (and with reduced motion); the intro variant lays
// the parts out as one centred line (two on phones, kept in the hero). Boxes
// are 1em tall, centred on their row.
const PART =
  "hero-title-part absolute inline-block [transform:scale(var(--hero-scale))] intro:static intro:[transform:none]";
const REST =
  "top-[calc(var(--rest-y)-0.5em)] origin-right [mask-image:linear-gradient(to_bottom,black_45%,rgb(0_0_0/var(--melt)))] intro:[mask-image:none]";

// A clipping window for each word, which it leaves by when the hero goes.
// Padding keeps the cap tops inside the clip; the negative margin keeps the
// line box.
const WINDOW =
  "inline-block overflow-hidden py-[0.2em] -my-[0.2em] align-bottom";

// Leaving the hero each word slides out of its window again, the way
// points.
type Exit = "up" | "left" | "right";
const Out = ({ to, children }: { to: Exit; children: string }) => (
  <span data-title-exit={to} className="inline-block">
    {children}
  </span>
);

// Each word shows whole: it fades in and rises within its window's padding,
// by CSS transition (on the compositor, so a busy main thread never holds it
// half shown) once the intro sets data-shown.
function Word({ exit, children }: { exit: Exit; children: string }) {
  return (
    <span className={WINDOW}>
      <span
        data-title-word
        className="inline-block transition-[opacity,translate] ease-(--reveal-ease) motion-safe:translate-y-1/5 motion-safe:opacity-0 data-shown:translate-y-0 data-shown:opacity-100"
      >
        <Out to={exit}>{children}</Out>
      </span>
    </span>
  );
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// One line through the intro; on the fast open the second line parts around
// the roll's place and "Time" takes the sky. On phones the two lines stay.
export function HeroTitle() {
  const h1 = useRef<HTMLHeadingElement>(null);
  const open = useIntro((s) => reached(s.stage, "open"));

  // FLIP: note where the intro line has each part, switch to the hero layout,
  // hold every part there, then send each to its place and scale.
  useLayoutEffect(() => {
    if (!open || reduced()) return;
    const parts = [
      ...h1.current!.querySelectorAll<HTMLElement>("[data-title-part]"),
    ];
    const first = parts.map((part) => part.getBoundingClientRect());
    h1.current!.dataset.layout = "hero";
    const [leadScale, restScale] = parts.map(
      (part) => new DOMMatrixReadOnly(getComputedStyle(part).transform).a,
    );
    for (const part of parts) part.style.transform = "none";
    parts.forEach((part, i) => {
      const box = part.getBoundingClientRect();
      gsap.set(part, {
        x: first[i].left - box.left,
        y: first[i].top - box.top,
        scale: 1,
      });
    });

    // The second line parts together, then "Time" goes to the centre.
    const pace = getIntro().pace;
    const [lead, ...rest] = parts;
    gsap.fromTo(
      rest,
      { "--melt": 1 },
      {
        x: 0,
        y: 0,
        scale: restScale,
        "--melt": title.melt,
        duration: move.rest * pace,
        ease: move.ease,
        clearProps: "transform",
      },
    );
    gsap.to(lead, {
      x: 0,
      y: 0,
      scale: leadScale,
      duration: move.lead * pace,
      ease: move.leadEase,
      delay: move.leadAt * pace,
      clearProps: "transform",
    });
    return () => {
      gsap.killTweensOf(parts);
    };
  }, [open]);

  // As the backdrop starts to darken the words leave, each out of its
  // window: "Time" up, "without" left, "the rush." right.
  const lifting = useIntro((s) => s.webgl && reached(s.stage, "opened"));
  useLayoutEffect(() => {
    if (!lifting || reduced()) return;
    const leave = gsap.timeline({ paused: true });
    for (const word of h1.current!.querySelectorAll<HTMLElement>(
      "[data-title-exit]",
    )) {
      const to = word.dataset.titleExit as Exit;
      leave.to(
        word,
        {
          xPercent: { left: -110, right: 110, up: 0 }[to],
          yPercent: to === "up" ? -110 : 0,
          opacity: 0,
          ease: TIME.exit.ease,
        },
        0,
      );
    }
    const trigger = ScrollTrigger.create({
      ...exitRange(TIME.exit.title),
      scrub: true,
      animation: leave,
    });
    return () => {
      trigger.kill();
      leave.kill();
    };
  }, [lifting]);

  return (
    <h1
      ref={h1}
      data-layout="intro"
      aria-label={title.label}
      style={STYLE}
      className="hero-title absolute inset-x-0 top-0 z-50 text-(length:--title-size) leading-none font-(--title-weight) tracking-(--title-tracking) whitespace-nowrap uppercase [--intro-y:calc(var(--photo-top)+var(--photo-h)*var(--intro-row))] [--lead-y:calc(var(--photo-top)+var(--photo-h)*var(--lead-row))] [--rest-y:calc(var(--photo-top)+var(--photo-h)*var(--rest-row))] [--title-size:calc((100vw-2*var(--title-margin))/var(--title-line))] intro:pt-[calc(var(--intro-y)-0.5em)] intro:text-center"
    >
      <span
        data-title-part
        aria-hidden
        className={`${PART} inset-x-0 top-[calc(var(--lead-y)-0.5em)] mx-auto w-fit origin-center`}
      >
        <span className={WINDOW}>
          <span className="inline-block animate-rise-in motion-reduce:animate-none">
            <Out to="up">{title.lead}</Out>
          </span>
        </span>
      </span>{" "}
      <span
        data-title-part
        aria-hidden
        className={`${PART} ${REST} right-[calc(100%-var(--title-margin)-var(--rest-width))]`}
      >
        <Word exit="left">{title.rest[0]}</Word>
      </span>{" "}
      <span
        data-title-part
        aria-hidden
        className={`hero-title-tail ${PART} ${REST} right-(--title-margin)`}
      >
        <Word exit="right">{title.rest[1]}</Word>{" "}
        <Word exit="right">{title.rest[2]}</Word>
      </span>
    </h1>
  );
}
