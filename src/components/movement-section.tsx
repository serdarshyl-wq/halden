"use client";

import Image from "next/image";
import {
  type CSSProperties,
  Fragment,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { MOVEMENT } from "@/config/movement";
import { TIME } from "@/config/time";
import content from "@/content/movement.json";
import { reached, useIntro } from "@/lib/intro-store";
import { useSceneRig } from "@/lib/scene-rig";
import { INTRO } from "@/config/intro";
import { Feature, FEATURE_PLACE } from "./feature";
import { META } from "./meta";
import { buildMovement } from "./movement-timeline";
import { SlowControl } from "./slow-control";
import { Stats } from "./stats";
import stillFrame from "../../public/images/movement_still.webp";

// Time's voices: the opening's label and title, a feature's line (lit word
// by word as the scroll goes on) and meta for the intro. The title a size
// down (--title, on the section): its lead has to fit left of the case.
const LABEL =
  "font-mono text-[2.125rem] font-[600] tracking-[0.2em] text-accent-text uppercase";
const TITLE =
  "text-(length:--title) leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const LINE =
  "text-[clamp(2rem,2.3vw,3rem)] leading-[1.15] font-[350] tracking-[-0.01em] whitespace-nowrap";

// In the pinned scene the title beat waits unseen in its place: the title
// split either side of the case, level with it (set from its projection).
// Without the scene (reduced motion, no WebGL) the text stacks on a light
// page.
const PLACE = {
  label: "absolute right-10 bottom-9 -mr-[0.2em]",
  title: "",
  lead: "absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 whitespace-nowrap",
  last: "absolute top-(--case-y) left-(--case-right) -translate-y-1/2 whitespace-nowrap",
};
const STACK = {
  label: "mb-8 text-center",
  title: "text-center",
  lead: "",
  last: "",
};

// In the scene the intro is drawn in halves, each under a word of the title
// from its left edge (the lead's width is measured), both from one top.
const HALF = {
  left: "left-[calc(var(--case-left)-var(--lead-width))]",
  right: "left-(--case-right)",
};
const HALF_TOP = "absolute top-[calc(var(--case-y)+var(--title)*0.44+2.5rem)]";
const DOT = "not-first:before:mx-3 not-first:before:content-['·']";

// The closing, Time's closing voice.
const CLOSING =
  "text-[clamp(2.5rem,3.6vw,4.5rem)] leading-[1.1] font-[300] tracking-[-0.015em]";
const COUNTER_TEXT = "text-fg/50";

// In the scene the stats sit in pairs either side of the case, in columns
// of one width, clear of the watch below it and of the counter.
const STATS_AROUND =
  "grid-cols-[1fr_repeat(2,9rem)_calc(var(--case-right)-var(--case-left)-5rem)_repeat(2,9rem)_1fr] gap-x-10 [&>:nth-child(1)]:col-start-2 [&>:nth-child(3)]:col-start-5";

const split = content.title.lastIndexOf(" ");
const lead = content.title.slice(0, split);
const last = content.title.slice(split + 1);
const intro = [...content.intro.left, ...content.intro.right];
const introMeta = [...content.introMeta.left, ...content.introMeta.right];

const SECTION_STYLE = {
  "--movement-length": MOVEMENT.length,
  "--time-hold": TIME.hold,
} as CSSProperties;

const REDUCED = "(prefers-reduced-motion: reduce)";
const onMotionChange = (change: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

// Set lines, a space apart in the text.
function Lines({ lines }: { lines: string[] }) {
  return lines.map((line, i) => (
    <Fragment key={line}>
      {i > 0 && " "}
      <span className="block">{line}</span>
    </Fragment>
  ));
}

export function MovementSection() {
  const section = useRef<HTMLElement>(null);
  const rig = useSceneRig();
  const opened = useIntro((s) => reached(s.stage, "opened"));
  const webgl = useIntro((s) => s.webgl);
  const motion = useSyncExternalStore(
    onMotionChange,
    () => !matchMedia(REDUCED).matches,
    () => false,
  );
  const scene = webgl && motion;
  // Known once the intro has checked for WebGL; the server leaves it out.
  const still = useIntro((s) => s.webgl || s.sceneReady) && !scene;

  // Built once the rig is ready; rebuilt on resize, as Time's is.
  useEffect(() => {
    if (!scene || !opened || !rig) return;
    let cleanup = () => {};
    let timer = 0;
    let live = true;
    const build = () => {
      cleanup();
      cleanup = buildMovement(rig, section.current!);
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(build, 200);
    };
    document.fonts.ready.then(() => {
      if (!live) return;
      build();
      addEventListener("resize", onResize);
    });
    return () => {
      live = false;
      clearTimeout(timer);
      removeEventListener("resize", onResize);
      cleanup();
    };
  }, [scene, opened, rig]);

  const place = (key: keyof typeof STACK) => (scene ? PLACE[key] : STACK[key]);

  return (
    <section
      ref={section}
      id="movement"
      aria-labelledby="movement-title"
      data-theme={scene ? undefined : "light"}
      style={SECTION_STYLE}
      className={`relative [--title:clamp(4rem,5vw,7.5rem)] ${
        scene
          ? "-mt-[calc((var(--time-hold)+1)*100svh)] h-[calc((var(--movement-length)+1)*100svh)]"
          : "bg-bg px-10 py-32 text-fg"
      }`}
    >
      {/* Over Time's stage, which stays pinned under it while its closing
        leaves. */}
      <div
        className={
          scene
            ? "pointer-events-none sticky top-0 h-svh overflow-hidden"
            : "mx-auto max-w-4xl"
        }
      >
        <div data-beat="title" className={scene ? "opacity-0" : ""}>
          <p data-lines className={`${LABEL} ${place("label")}`}>
            {content.label}
          </p>
          <h2
            id="movement-title"
            data-lines
            className={`${TITLE} ${place("title")}`}
          >
            <span data-part className={place("lead")}>
              {lead}
            </span>{" "}
            <span data-part className={place("last")}>
              {last}
            </span>
          </h2>
          {/* The intro as one sentence; in the scene read only, its halves
            drawn either side of the case. */}
          <p className={scene ? "sr-only" : `${LINE} mt-10 text-center`}>
            <Lines lines={intro} />
          </p>
          <ul
            className={scene ? "sr-only" : `mt-8 flex justify-center ${META}`}
          >
            {introMeta.map((item) => (
              <li key={item} className={DOT}>
                {item}
              </li>
            ))}
          </ul>
          {scene && (
            <div data-lines data-words aria-hidden>
              {(["left", "right"] as const).map((half) => (
                <div key={half} className={`${HALF_TOP} ${HALF[half]}`}>
                  <p data-part className={LINE}>
                    <Lines lines={content.intro[half]} />
                  </p>
                  <ul
                    data-meta
                    className={`mt-8 flex whitespace-nowrap ${META}`}
                  >
                    {content.introMeta[half].map((item) => (
                      <li key={item} className={DOT}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
        {/* The stops' text, its colour set by what lies behind it. */}
        {content.features.map((feature, i) => {
          const stop = MOVEMENT.stops[i];
          return (
            <div
              key={stop.name}
              data-stop={stop.name}
              data-tone
              className={scene ? "text-fg opacity-0" : "mt-28"}
            >
              <Feature
                feature={feature}
                place={FEATURE_PLACE[scene ? "scene" : "stack"]}
                scene={scene}
              >
                {stop.name === "balance" && scene && (
                  <div data-meta className="mt-12">
                    <SlowControl label={content.slow} />
                  </div>
                )}
              </Feature>
            </div>
          );
        })}

        {/* The closing either side of the case, the stats along the foot. */}
        <div data-beat="close" className={scene ? "opacity-0" : "mt-28"}>
          <p className={`${CLOSING} ${scene ? "" : "text-center"}`}>
            {content.closing.map((line, i) => (
              <Fragment key={line}>
                {i > 0 && " "}
                <span
                  data-lines
                  data-words
                  className={scene ? (i ? PLACE.last : PLACE.lead) : "block"}
                >
                  {line}
                </span>
              </Fragment>
            ))}
          </p>
          <Stats
            stats={content.stats}
            className={
              scene
                ? `absolute inset-x-0 bottom-[8svh] grid ${STATS_AROUND}`
                : "mt-20 grid grid-cols-4 gap-8"
            }
          />
        </div>

        {/* Hours wound, in the intro's counter. */}
        {scene && (
          <div
            data-counter
            data-tone
            aria-hidden
            className={`absolute right-10 bottom-9 text-right font-mono uppercase opacity-0 ${COUNTER_TEXT}`}
          >
            <p className="mb-3 text-[0.6875rem] tracking-[0.24em]">
              {content.counter}
            </p>
            <div className="flex items-baseline gap-[0.9em] leading-none">
              <span className="relative inline-block overflow-hidden text-[clamp(3.5rem,5.2vw,6.5rem)] font-normal tracking-[-0.04em] text-fg tabular-nums">
                <span className="opacity-0">00</span>
                <span data-digits className="absolute inset-0">
                  00
                </span>
              </span>
              <span className="text-[0.8125rem] tracking-[0.2em]">
                / {INTRO.hours} H
              </span>
            </div>
          </div>
        )}

        {still && (
          <Image
            src={stillFrame}
            alt="Halden One, the movement through the sapphire caseback"
            sizes="(min-width: 768px) 27rem, 80vw"
            className="mx-auto mt-20 h-auto w-[min(27rem,80vw)]"
          />
        )}
      </div>
    </section>
  );
}
