"use client";

import Image from "next/image";
import {
  type CSSProperties,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { TIME } from "@/config/time";
import content from "@/content/time.json";
import { reached, useIntro } from "@/lib/intro-store";
import { useSceneRig } from "@/lib/scene-rig";
import { buildTime } from "./time-timeline";
import stillFrame from "../../public/images/time_still.webp";

const LABEL =
  "font-mono text-[0.8125rem] font-[450] tracking-[0.2em] uppercase";
const BODY =
  "font-secondary text-[1.0625rem] leading-[1.65] font-[400] text-fg-muted";

// In the pinned scene each beat's block waits unseen in its place; the
// timeline brings its lines in. Without it (reduced motion, no WebGL) the
// same text stacks around a still of the watch.
const PLACE = {
  // The page's bottom-right corner; the trailing tracking hangs past it.
  label: "absolute right-10 bottom-9 -mr-[0.2em]",
  settle: "absolute inset-x-10 top-1/2 -translate-y-1/2 text-center",
  intro: "absolute inset-x-0 bottom-[9svh] mx-auto max-w-[46ch] text-center",
  // Features: a column left of the watch, its title in the top-left and the
  // text centred on the page's height.
  feature:
    "absolute inset-y-0 left-[8vw] flex w-[min(40rem,38vw)] flex-col justify-center",
  featureTitle: "absolute top-[15svh]",
  // Right of the case, level with it: set from its projection.
  closing: "absolute top-(--closing-y) left-(--closing-x) -translate-y-1/2",
  // Across the content width, from the watch's left edge.
  stats: "absolute inset-x-[8vw] bottom-[8svh] flex justify-between",
};
const STACK = {
  label: "mb-8 text-center",
  settle: "text-center",
  intro: "mx-auto mt-10 max-w-[46ch] text-center",
  feature: "mx-auto w-full max-w-[46ch]",
  featureTitle: "",
  closing: "text-center",
  stats: "mt-20 grid grid-cols-4 gap-8",
};

// Feature text in three voices, one step apart: the title, the line (lit
// word by word as the beat plays), the meta.
const FEATURE_GAP = "mt-14";
const META =
  "font-mono text-[1.0625rem] font-[500] tracking-[0.2em] text-accent-text uppercase";
// The dial's watch reaches into the column: from this meta item on, a line
// of its own; below 1600px every item on its own line.
const META_BREAK: Record<string, number> = { dial: 2 };

const titleRows = content.title.split(/(?<=\.)\s+/);

const SECTION_STYLE = {
  "--time-length": TIME.length,
  "--time-hold": TIME.hold,
} as CSSProperties;
const CLOSING_STYLE = { "--scale": TIME.closing.scale } as CSSProperties;

const REDUCED = "(prefers-reduced-motion: reduce)";
const onMotionChange = (change: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const noSubscribe = () => () => {};
// Development: ?debug=time shows the beat and progress.
const debugParam = () =>
  process.env.NODE_ENV === "development" &&
  new URLSearchParams(location.search).get("debug") === "time";

export function TimeSection() {
  const section = useRef<HTMLElement>(null);
  const debug = useRef<HTMLParagraphElement>(null);
  const rig = useSceneRig();
  const opened = useIntro((s) => reached(s.stage, "opened"));
  const webgl = useIntro((s) => s.webgl);
  // The pinned scene needs WebGL and motion; the server renders the plain
  // version, which reads the same without either.
  const motion = useSyncExternalStore(
    onMotionChange,
    () => !matchMedia(REDUCED).matches,
    () => false,
  );
  const scene = webgl && motion;
  // Known once the intro has checked for WebGL; the server leaves it out.
  const still = useIntro((s) => s.webgl || s.sceneReady) && !scene;
  const debugging = useSyncExternalStore(noSubscribe, debugParam, () => false);

  // Built once the roll is open and the scene's rig is ready; rebuilt on
  // resize, since the split lines follow the layout.
  useEffect(() => {
    if (!scene || !opened || !rig) return;
    let cleanup = () => {};
    let timer = 0;
    let live = true;
    const build = () => {
      cleanup();
      cleanup = buildTime(rig, section.current!, debug.current);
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

  const place = (key: keyof typeof PLACE) => (scene ? PLACE : STACK)[key];
  const hidden = scene ? "opacity-0" : "";
  const [hand, dial, reserve] = content.features;

  return (
    <section
      ref={section}
      id="time"
      aria-labelledby="time-title"
      style={SECTION_STYLE}
      className={
        scene
          ? "relative h-[calc((var(--time-length)+var(--time-hold)+1)*100svh)]"
          : "relative px-10 py-32"
      }
    >
      {/* Its own pinned layer under the page (and the hero's canvas), so the
        watch passes in front of the title. */}
      <div
        data-beat="settle"
        className={
          scene
            ? "pointer-events-none sticky top-0 -z-10 -mb-[100svh] h-svh overflow-hidden opacity-0"
            : "mx-auto mb-28 max-w-4xl"
        }
      >
        <p
          data-lines
          className={`font-mono text-[2.125rem] font-[600] tracking-[0.2em] text-accent-text uppercase ${place("label")}`}
        >
          {content.label}
        </p>
        <div className={place("settle")}>
          {/* One row per sentence, its last word right of the watch and the
            rest left of it, in halves either side of a gap the watch's
            width. */}
          <h2
            id="time-title"
            aria-label={content.title}
            style={{ "--em": TIME.titleEm } as CSSProperties}
            className={`@container leading-[0.88] font-[500] uppercase ${scene ? "[--gap:24cqw]" : "[--gap:4cqw]"}`}
          >
            {titleRows.map((row) => (
              <span
                key={row}
                className="grid grid-cols-[1fr_var(--gap)_1fr] text-[calc((100cqw-var(--gap))/2/var(--em))] tracking-[-0.02em] whitespace-nowrap"
              >
                {row.split(/ (?=\S+$)/).map((part, i) => (
                  <span
                    key={part}
                    data-lines
                    className={i ? "col-start-3 text-left" : "text-right"}
                  >
                    {part}
                  </span>
                ))}
              </span>
            ))}
          </h2>
        </div>
        <p data-lines className={`${BODY} ${place("intro")}`}>
          {content.intro}
        </p>
      </div>

      <div
        data-time-stage
        className={
          scene
            ? "pointer-events-none sticky top-0 h-svh overflow-hidden"
            : "mx-auto flex max-w-4xl flex-col gap-28"
        }
      >
        {still && (
          <Image
            src={stillFrame}
            alt="Halden One"
            sizes="(min-width: 768px) 27rem, 80vw"
            className="mx-auto h-auto w-[min(27rem,80vw)]"
          />
        )}

        {(
          [
            ["hand", hand],
            ["dial", dial],
            ["reserve", reserve],
          ] as const
        ).map(([name, feature]) => (
          <div key={name} data-beat={name} className={hidden}>
            <div className={place("feature")}>
              <h3
                data-lines
                className={`w-fit text-[clamp(4rem,6.25vw,7.5rem)] leading-[0.92] font-[500] tracking-[-0.02em] whitespace-nowrap uppercase ${place("featureTitle")}`}
              >
                {feature.title}
              </h3>
              <p
                data-lines
                data-words
                className={`${FEATURE_GAP} max-w-[22ch] text-[clamp(2rem,2.3vw,2.75rem)] leading-[1.25] font-[350] tracking-[-0.01em]`}
              >
                {feature.line}
              </p>
              {/* One line, items apart by a dot; stacked when it would not
                fit (data-stack, set from the layout). */}
              <ul
                data-meta-list
                data-stack={scene ? undefined : ""}
                className={`group ${FEATURE_GAP} flex whitespace-nowrap data-stack:flex-col data-stack:gap-2 ${name in META_BREAK ? "flex-wrap gap-y-2 max-[100rem]:flex-col" : ""} ${META}`}
              >
                {feature.meta.map((item, i) => (
                  <li
                    key={item}
                    data-meta
                    className={`not-first:before:mx-3 not-first:before:content-['·'] group-data-stack:before:hidden ${name in META_BREAK ? "max-[100rem]:before:hidden" : ""} ${i === META_BREAK[name] ? "basis-full before:hidden max-[100rem]:basis-auto" : ""}`}
                  >
                    {item}
                  </li>
                ))}
              </ul>
              {name === "hand" && TIME.showLocalTime && scene && (
                <p data-meta aria-hidden className={`mt-5 ${META}`}>
                  <span data-local-time />
                </p>
              )}
            </div>
          </div>
        ))}

        <div data-beat="close" className={hidden}>
          <p
            data-closing
            style={CLOSING_STYLE}
            className={`text-[calc(clamp(2.5rem,3.6vw,4.5rem)*var(--scale))] leading-[1.1] font-[300] tracking-[-0.015em] whitespace-nowrap ${place("closing")}`}
          >
            {content.closing.map((line) => (
              <span key={line} data-lines data-words className="block">
                {line}
              </span>
            ))}
          </p>
          <dl data-stats className={place("stats")}>
            {content.stats.map((stat) => (
              <div
                key={stat.label}
                data-stat
                className="flex flex-col-reverse items-start gap-3"
              >
                <dt className={`${LABEL} text-[0.75rem] text-fg/50`}>
                  {stat.label}
                </dt>
                <dd className="flex items-baseline gap-2 text-[3.5rem] leading-none font-[500] tracking-[-0.02em]">
                  <span data-count aria-hidden>
                    {stat.value}
                  </span>
                  <span className="sr-only">{stat.value}</span>
                  {stat.unit && (
                    <span className="text-[1.25rem] font-[450] tracking-normal">
                      {stat.unit}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {debugging && (
          <p
            ref={debug}
            className={`${LABEL} absolute bottom-6 left-6 bg-black/60 px-3 py-2 text-white`}
          />
        )}
      </div>
    </section>
  );
}
