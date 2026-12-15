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
import { onLayoutResize } from "@/lib/resize";
import { whenNear } from "@/lib/turns";
import { INTRO } from "@/config/intro";
import { DATA_TEXT } from "./data-text";
import { Feature } from "./feature";
import { META } from "./meta";
import { PartStill } from "./part-still";
import { NAME, NAME_PLACE, NAME_STACK, nameStyle } from "./section-name";
import { MovementDebug } from "./movement-debug";
import { buildMovement } from "./movement-timeline";
import { SlowControl } from "./slow-control";
import { STATS_PLACE, Stats } from "./stats";
import stillFrame from "../../public/images/movement_macro.webp";

// Time's voices: the opening's title, a feature's line (lit word by word as
// the scroll goes on) and meta for the intro. The title a size down
// (--title, on the section): its lead has to fit left of the case.
const TITLE =
  "text-(length:--title) leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const LINE =
  "text-[clamp(2rem,2.3vw,3rem)] leading-[1.15] font-[350] tracking-[-0.01em] whitespace-nowrap";

// In the pinned scene the title beat waits unseen in its place: the title
// split either side of the case, level with it (set from its projection).
// Without the scene (reduced motion, no WebGL) the text stacks on a light
// page, each stop a screen of its own over the scene's last frame of it.
const PLACE = {
  title: "movement-title",
  lead: "absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 whitespace-nowrap",
  last: "absolute top-(--case-y) left-(--case-right) -translate-y-1/2 whitespace-nowrap",
};
const STACK = {
  title: "text-center phone:text-[clamp(1.75rem,10vw,2.75rem)]",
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

// Ink over the movement from the left, fading out by the middle of the
// page, behind the stops' text where it reads light.
const VEIL =
  "absolute inset-y-0 left-0 w-[62vw] bg-[radial-gradient(ellipse_100%_75%_at_0%_50%,color-mix(in_oklab,var(--color-ink)_82%,transparent),color-mix(in_oklab,var(--color-ink)_45%,transparent)_45%,transparent_100%)]";

// What the stops' text stands over at a stop's end (path tones: 1 paper,
// 0 the movement).
const toneAt = (at: number) =>
  MOVEMENT.path.keys.findLast((key) => key.at <= at)!.tone[4];

// The closing, Time's closing voice.
const CLOSING =
  "text-[clamp(2.5rem,3.6vw,4.5rem)] leading-[1.1] font-[300] tracking-[-0.015em]";
const COUNTER_TEXT = "text-fg/50";

const split = content.title.lastIndexOf(" ");
const lead = content.title.slice(0, split);
const last = content.title.slice(split + 1);
const intro = [...content.intro.left, ...content.intro.right];
const introMeta = [...content.introMeta.left, ...content.introMeta.right];

const SECTION_STYLE = {
  "--movement-length": MOVEMENT.length,
  "--movement-hold": MOVEMENT.hold,
  "--time-hold": TIME.hold,
} as CSSProperties;

const REDUCED = "(prefers-reduced-motion: reduce)";
const noChange = () => () => {};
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

// Hours wound, in the intro's counter. In the scene it rolls with the
// winding and, in the closing, its number moves into the stats; without it,
// wound full under the still.
function Counter({ scene }: { scene: boolean }) {
  const hours = scene ? "00" : String(INTRO.hours);
  return (
    <div
      data-counter={scene || undefined}
      data-tone={scene || undefined}
      aria-hidden
      className={`text-right font-mono uppercase ${COUNTER_TEXT} ${scene ? "movement-counter absolute right-10 bottom-9 opacity-0" : "mt-6"}`}
    >
      <p data-fade className="mb-3 text-[0.6875rem] tracking-[0.24em]">
        {content.counter}
      </p>
      <div className="flex items-baseline justify-end gap-[0.9em] leading-none">
        <span
          data-number
          className="relative inline-block origin-bottom-left overflow-hidden text-[clamp(3.5rem,5.2vw,6.5rem)] font-normal tracking-[-0.04em] text-fg tabular-nums"
        >
          <span data-text={hours} className={`opacity-0 ${DATA_TEXT}`} />
          <span data-digits className="absolute inset-0">
            {hours}
          </span>
        </span>
        <span data-fade className="text-[0.8125rem] tracking-[0.2em]">
          / {INTRO.hours} H
        </span>
      </div>
    </div>
  );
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
  const debug = useSyncExternalStore(
    noChange,
    () => new URLSearchParams(location.search).get("debug") === "movement",
    () => false,
  );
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
    const onResize = onLayoutResize(() => {
      clearTimeout(timer);
      timer = window.setTimeout(build, 200);
    });
    let cancel = () => {};
    document.fonts.ready.then(() => {
      if (!live) return;
      cancel = whenNear(section.current!, () => {
        if (!live) return;
        build();
        addEventListener("resize", onResize);
      });
    });
    return () => {
      live = false;
      cancel();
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
          ? "-mt-[calc((var(--time-hold)+1)*100svh)] h-[calc((var(--movement-length)+var(--movement-hold)+1)*100svh)]"
          : "bg-bg py-32 text-fg"
      }`}
    >
      {/* Over Time's stage, which stays pinned under it while its closing
        leaves. */}
      <div
        className={
          scene ? "pointer-events-none sticky top-0 h-svh overflow-hidden" : ""
        }
      >
        {/* Phones: the page over the bracelet behind the opening's text. */}
        {scene && (
          <div
            data-page-veil
            aria-hidden
            className="movement-veil absolute inset-0 opacity-0"
          />
        )}
        <div
          data-beat="title"
          className={
            scene ? "movement-opening opacity-0" : "mx-auto max-w-4xl px-10"
          }
        >
          {!scene && (
            <p
              data-lines
              style={nameStyle("movement")}
              className={`${NAME} ${NAME_STACK}`}
            >
              {content.label}
            </p>
          )}
          <h2
            id="movement-title"
            data-lines
            className={`${TITLE} ${place("title")}`}
          >
            <span data-part className={`movement-title-part ${place("lead")}`}>
              {lead}
            </span>{" "}
            <span data-part className={`movement-title-part ${place("last")}`}>
              {last}
            </span>
          </h2>
          {/* The intro as one sentence; in the scene read only, its halves
            drawn either side of the case. */}
          <p
            className={
              scene
                ? "sr-only"
                : `${LINE} mt-10 text-center phone:text-[clamp(1.5rem,6.4vw,1.875rem)]`
            }
          >
            <Lines lines={intro} />
          </p>
          <ul
            className={
              scene
                ? "sr-only"
                : `mt-8 flex flex-wrap justify-center gap-y-2 phone:flex-col phone:items-center ${META}`
            }
          >
            {introMeta.map((item) => (
              <li
                key={item}
                className={`whitespace-nowrap ${DOT} phone:before:hidden`}
              >
                {item}
              </li>
            ))}
          </ul>
          {scene && (
            <div data-lines data-words aria-hidden className="movement-intro">
              {(["left", "right"] as const).map((half) => (
                <div
                  key={half}
                  className={`movement-intro-half ${HALF_TOP} ${HALF[half]}`}
                >
                  <p data-part className={`movement-intro-line ${LINE}`}>
                    <Lines lines={content.intro[half]} />
                  </p>
                  <ul
                    data-meta
                    className={`movement-intro-meta mt-8 flex whitespace-nowrap ${META}`}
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
        {/* Without the scene: the calibre close up, wound full. */}
        {still && (
          <figure className="mx-auto mt-20 max-w-5xl px-10">
            <Image
              src={stillFrame}
              alt="Halden One, calibre H-01 close up through the sapphire caseback"
              sizes="(min-width: 1024px) 64rem, 100vw"
              className="h-auto w-full"
            />
            <Counter scene={false} />
          </figure>
        )}

        {/* Over the movement a veil from the left keeps the stops' text
          readable: ink fading out by the middle of the page. */}
        {scene && (
          <div
            data-veil
            aria-hidden
            className={`movement-stop-veil ${VEIL} opacity-0`}
          />
        )}

        {/* The stops' text, its colour set by what lies behind it. Without
          the scene, light over the movement; the screen's own theme is what
          lies at its top (the page, or on phones the shade), for the header. */}
        {content.features.map((feature, i) => {
          const stop = MOVEMENT.stops[i];
          const light = !toneAt(stop.to);
          const text = (
            <Feature feature={feature} scene={scene}>
              {stop.name === "balance" && scene && (
                <div data-meta className="movement-slow mt-12">
                  <SlowControl label={content.slow} held={content.slowed} />
                </div>
              )}
            </Feature>
          );
          return (
            <div
              key={stop.name}
              data-stop={stop.name}
              data-tone
              data-still={!scene || undefined}
              className={`movement-stop text-fg ${scene ? "opacity-0" : `movement-still relative isolate mt-28 h-svh overflow-hidden phone:[--theme:0]`}`}
            >
              {still && (
                <PartStill
                  name={`movement-${stop.name}`}
                  alt={`Halden One, ${feature.title.toLowerCase()}`}
                />
              )}
              {still && light && (
                <div aria-hidden className={`${VEIL} -z-[5] phone:hidden`} />
              )}
              {scene || !light ? (
                text
              ) : (
                <div data-tone className="contents text-fg [--theme:0]">
                  {text}
                </div>
              )}
            </div>
          );
        })}

        {/* The closing either side of the case, the stats along the foot. */}
        <div data-beat="close" className={scene ? "opacity-0" : "mt-28 px-10"}>
          <p
            data-closing
            className={`${CLOSING} ${scene ? "movement-closing" : "text-center"}`}
          >
            {content.closing.map((line, i) => (
              <Fragment key={line}>
                {i > 0 && " "}
                <span
                  data-lines
                  data-words
                  className={
                    scene
                      ? `movement-closing-line ${i ? PLACE.last : PLACE.lead}`
                      : "block"
                  }
                >
                  {line}
                </span>
              </Fragment>
            ))}
          </p>
          <Stats
            stats={content.stats}
            className={`closing-stats ${STATS_PLACE[scene ? "scene" : "stack"]}`}
          />
        </div>

        {scene && <Counter scene />}
        {scene && debug && <MovementDebug />}
      </div>
      {/* The name, on its own pinned layer under the page (and the hero's
        canvas), so the watch passes in front of it; with the opening. */}
      {scene && (
        <div
          data-beat="name"
          className="pointer-events-none sticky top-0 -z-10 -mt-[100svh] h-svh overflow-hidden opacity-0"
        >
          <p
            data-lines
            style={nameStyle("movement")}
            className={`movement-label ${NAME} ${NAME_PLACE}`}
          >
            {content.label}
          </p>
        </div>
      )}
    </section>
  );
}
