"use client";

import {
  type CSSProperties,
  Fragment,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { BRACELET } from "@/config/bracelet";
import { MOVEMENT } from "@/config/movement";
import content from "@/content/bracelet.json";
import { STOPS } from "@/lib/bracelet-plan";
import { reached, useIntro } from "@/lib/intro-store";
import { useSceneRig } from "@/lib/scene-rig";
import { BraceletDebug } from "./bracelet-debug";
import { buildBracelet } from "./bracelet-timeline";
import { Feature, FEATURE_PLACE } from "./feature";
import { META } from "./meta";
import { STATS_PLACE, Stats } from "./stats";

// Movement's voices: label, title, a feature's line and meta.
const LABEL =
  "font-mono text-[2.125rem] font-[600] tracking-[0.2em] text-accent-text uppercase";
const TITLE =
  "text-[clamp(4rem,5vw,7.5rem)] leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const LINE =
  "text-[clamp(2rem,2.3vw,3rem)] leading-[1.15] font-[350] tracking-[-0.01em] whitespace-nowrap";
const CLOSING =
  "text-[clamp(2.5rem,3.6vw,4.5rem)] leading-[1.1] font-[300] tracking-[-0.015em]";
// In the scene, large: its lead at the lower right as the bracelet closes;
// the rest in two rows, left and right of the watch, over and under the
// case's middle (its box set by the timeline).
const CLOSING_SCENE =
  "text-[clamp(4rem,6vw,8.5rem)] leading-[1.15] font-[300] tracking-[-0.03em] whitespace-nowrap";
const CLOSING_LEAD = "absolute right-[5vw] bottom-[9%]";
const CLOSING_SIDE = [
  "absolute top-(--case-y) right-[calc(100%-var(--case-left)+3.5vw)] text-right",
  "absolute top-(--case-y) left-[calc(var(--case-right)+3.5vw)]",
];
const CLOSING_ROW = ["-translate-y-full", ""];
// Its last word, the light, in the accent.
const CLOSING_WORDS = content.closing.rows.flat();
const tint = (words: string) =>
  words === CLOSING_WORDS.at(-1) ? "text-accent-text" : "";

// The finishes, a line to read (the choice is Finishes'): each with a dot
// of its colour, the one shown in the accent, underlined.
const FINISH_DOT: Record<string, string> = {
  Graphite: "bg-[#3d3d42]",
  Steel: "bg-[#b3b7bd]",
  Gold: "bg-[#c8a96a]",
};
const DOT = "not-first:before:mx-3 not-first:before:content-['·']";

// In the scene the intro's halves stand out at the screen's sides, on the
// paper over the horizon, once the title on the ground has been read.
const HALF = {
  left: "absolute top-[26%] left-[5vw] -translate-y-1/2",
  right: "absolute top-[26%] right-[5vw] -translate-y-1/2 text-right",
};

// A stop's caption, on the paper over the horizon on its side: a mono
// title, the line, the meta.
const CAPTION = {
  right: "absolute top-[31%] right-[8vw] -translate-y-1/2 text-right",
  left: "absolute top-[31%] left-[8vw] -translate-y-1/2",
};
const CAPTION_TITLE =
  "font-mono text-[0.9375rem] font-[600] tracking-[0.24em] uppercase";
const CAPTION_LINE =
  "mt-5 text-[clamp(2rem,2.1vw,2.5rem)] leading-[1.18] font-[300] tracking-[-0.01em]";
const sideOf = (feature: number) =>
  STOPS.find((stop) => stop.feature === feature)!.side > 0 ? "right" : "left";

const intro = [...content.intro.left, ...content.intro.right];
const introMeta = [...content.introMeta.left, ...content.introMeta.right];

const SECTION_STYLE = {
  "--bracelet-length": BRACELET.length,
  "--bracelet-hold": BRACELET.hold,
  "--movement-hold": MOVEMENT.hold,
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

function Finishes() {
  const { names, shown } = content.finishes;
  return (
    <p className="flex items-center justify-center font-mono text-[0.9375rem] font-[500] tracking-[0.2em] whitespace-nowrap uppercase">
      {names.map((name) => (
        <span
          key={name}
          className="flex items-center text-fg-muted not-first:before:mx-4 not-first:before:content-['·']"
        >
          <span
            aria-hidden
            className={`mr-2.5 size-1.5 rounded-full ${FINISH_DOT[name]}`}
          />
          <span
            className={
              name === shown
                ? "text-accent-text underline decoration-1 underline-offset-[0.5em]"
                : ""
            }
          >
            {name}
          </span>
        </span>
      ))}
    </p>
  );
}

export function BraceletSection() {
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
    () => new URLSearchParams(location.search).get("debug") === "bracelet",
    () => false,
  );

  // Built once the rig is ready; rebuilt on resize, as Movement's is.
  useEffect(() => {
    if (!scene || !opened || !rig) return;
    let cleanup = () => {};
    let timer = 0;
    let live = true;
    const build = () => {
      cleanup();
      cleanup = buildBracelet(rig, section.current!);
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

  return (
    <section
      ref={section}
      id="bracelet"
      aria-labelledby="bracelet-title"
      data-theme={scene ? undefined : "light"}
      style={SECTION_STYLE}
      className={`relative ${
        scene
          ? "-mt-[calc((var(--movement-hold)+1)*100svh)] h-[calc((var(--bracelet-length)+var(--bracelet-hold)+1)*100svh)]"
          : "bg-bg px-10 py-32 text-fg"
      }`}
    >
      {/* Over Movement's stage, pinned under it while its closing leaves. */}
      <div
        className={
          scene
            ? "pointer-events-none sticky top-0 h-svh overflow-hidden"
            : "mx-auto max-w-4xl"
        }
      >
        {/* The title is the scene's words on the ground; here, read only. */}
        <div data-beat="intro" className={scene ? "opacity-0" : ""}>
          <p
            data-lines
            className={`${LABEL} ${scene ? "absolute right-10 bottom-9 -mr-[0.2em]" : "mb-8 text-center"}`}
          >
            {content.label}
          </p>
          <h2
            id="bracelet-title"
            className={scene ? "sr-only" : `${TITLE} text-center`}
          >
            <Lines lines={content.title} />
          </h2>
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
        </div>
        {/* The intro's halves, once the title on the ground has been read. */}
        {scene && (
          <div data-beat="halves" aria-hidden className="opacity-0">
            {(["left", "right"] as const).map((half) => (
              <div key={half} className={HALF[half]}>
                <p data-lines data-words className={LINE}>
                  <Lines lines={content.intro[half]} />
                </p>
                <ul
                  data-meta
                  className={`mt-8 flex whitespace-nowrap ${META} ${half === "right" ? "justify-end" : ""}`}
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

        {/* Along the bracelet, each feature's caption at its stop. */}
        {scene &&
          content.features.map((feature, i) => (
            <div
              key={feature.title}
              data-stop={i}
              className={`${CAPTION[sideOf(i)]} w-max max-w-[min(30rem,26vw)] opacity-0`}
            >
              <h3 data-lines className={CAPTION_TITLE}>
                {feature.title}
              </h3>
              <p data-lines data-words className={CAPTION_LINE}>
                {feature.line}
              </p>
              <ul className={`mt-6 flex flex-col gap-2 ${META}`}>
                {feature.meta.map((item) => (
                  <li key={item} data-meta>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}

        {scene && (
          <p data-closing className={`absolute inset-0 ${CLOSING_SCENE}`}>
            <span data-beat="choose" className="opacity-0">
              <span data-lines className={CLOSING_LEAD}>
                {content.closing.lead}
              </span>
            </span>{" "}
            <span data-beat="light" className="opacity-0">
              {content.closing.rows.flatMap((row, i) =>
                row.map((words, side) => (
                  <Fragment key={words}>
                    {" "}
                    <span
                      data-lines
                      className={`${CLOSING_SIDE[side]} ${CLOSING_ROW[i]} ${tint(words)}`}
                    >
                      {words}
                    </span>
                  </Fragment>
                )),
              )}
            </span>
          </p>
        )}
        {scene && (
          <div
            data-finishes
            className="absolute inset-x-0 bottom-[3.5%] opacity-0"
          >
            <Finishes />
          </div>
        )}

        {/* The figures: in the scene for now read only, until the measures
          come in. */}
        <div className={scene ? "sr-only" : ""}>
          {!scene &&
            content.features.map((feature) => (
              <div key={feature.title} className="mt-28">
                <Feature
                  feature={feature}
                  place={FEATURE_PLACE.stack}
                  scene={false}
                />
              </div>
            ))}
          {!scene && (
            <>
              <p className={`${CLOSING} mt-28 text-center`}>
                <span className="block">{content.closing.lead}</span>{" "}
                <span className="block">
                  {CLOSING_WORDS.map((words, i) => (
                    <Fragment key={words}>
                      {i > 0 && " "}
                      <span className={tint(words)}>{words}</span>
                    </Fragment>
                  ))}
                </span>
              </p>
              <div className="mt-10">
                <Finishes />
              </div>
            </>
          )}
          <Stats stats={content.stats} className={STATS_PLACE.stack} />
        </div>

        {scene && debug && <BraceletDebug />}
      </div>
    </section>
  );
}
