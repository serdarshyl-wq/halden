"use client";

import {
  type CSSProperties,
  Fragment,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { BRACELET } from "@/config/bracelet";
import { FINISHES } from "@/config/finishes";
import content from "@/content/finishes.json";
import { reached, useIntro } from "@/lib/intro-store";
import { useSceneRig } from "@/lib/scene-rig";
import { Feature, FEATURE_PLACE } from "./feature";
import { FinishesDebug } from "./finishes-debug";
import { FinishesRow } from "./finishes-row";
import { buildFinishes } from "./finishes-timeline";
import { STATS_PLACE, Stats } from "./stats";

// Movement's voices: the label, the title (a size down, --title on the
// section, so its longer half fits beside the case).
const LABEL =
  "font-mono text-[2.125rem] font-[600] tracking-[0.2em] text-accent-text uppercase";
const DISPLAY = "leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const TITLE = `text-(length:--title) ${DISPLAY}`;
const DOT = "not-first:before:mx-3 not-first:before:content-['·']";
// The closing, Time's closing voice.
const CLOSING =
  "text-[clamp(2.5rem,3.6vw,4.5rem)] leading-[1.1] font-[300] tracking-[-0.015em]";

// In the scene, as Movement's: the title split either side of the case,
// level with it; it leaves outwards (`data-leave`) as the strips form.
// The closing takes its place.
const PLACE = {
  label: "absolute right-10 bottom-9 -mr-[0.2em]",
  lead: "absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 whitespace-nowrap",
  last: "absolute top-(--case-y) left-(--case-right) -translate-y-1/2 whitespace-nowrap",
};

// The strips' edges: hairlines past the case, drawn from the top.
const EDGE = ["left-(--edge-1)", "left-(--edge-2)"];

// Compared, "Make it yours" in the title's place, as big as fits (--pick);
// each half rises in from a mask, the last word one of a stack: "yours",
// or the hovered strip's finish.
const PICK = {
  lead: "absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 overflow-clip whitespace-nowrap",
  last: "absolute top-(--case-y) left-(--case-right) -translate-y-1/2 overflow-clip whitespace-nowrap",
};
const WORD = "col-start-1 row-start-1";
// Picked, under each half: the finish's line under its name, as wide as
// the page leaves it; the row of finishes under "Make it", flush with it.
const UNDER = "absolute top-[calc(var(--case-y)+var(--pick)*0.44+1.25rem)]";
const LINE_PLACE = `${UNDER} right-(--pick-edge) left-(--case-right) grid`;
const ROW_PLACE = `${UNDER} right-[calc(100%-var(--case-left))]`;
const LINE =
  "col-start-1 row-start-1 text-[1.375rem] leading-[1.35] font-[300] text-pretty text-fg-muted opacity-0";

// The choice: a strip of the watch each, between its edges.
const STRIP = [
  "left-(--rim-left) w-[calc(var(--edge-1)-var(--rim-left))]",
  "left-(--edge-1) w-[calc(var(--edge-2)-var(--edge-1))]",
  "left-(--edge-2) w-[calc(var(--rim-right)-var(--edge-2))]",
];

const SECTION_STYLE = {
  "--finishes-length": FINISHES.length,
  "--bracelet-hold": BRACELET.hold,
} as CSSProperties;

const REDUCED = "(prefers-reduced-motion: reduce)";
const noChange = () => () => {};
const onMotionChange = (change: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export function FinishesSection() {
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
    () => new URLSearchParams(location.search).get("debug") === "finishes",
    () => false,
  );

  // Built once the rig is ready; rebuilt on resize, as Bracelet's is.
  useEffect(() => {
    if (!scene || !opened || !rig) return;
    let cleanup = () => {};
    let timer = 0;
    let live = true;
    const build = () => {
      cleanup();
      cleanup = buildFinishes(rig, section.current!);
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
      id="finishes"
      aria-labelledby="finishes-title"
      data-theme={scene ? undefined : "light"}
      style={SECTION_STYLE}
      className={`relative [--title:clamp(3.5rem,4.4vw,6.5rem)] ${
        scene
          ? "-mt-[calc((var(--bracelet-hold)+1)*100svh)] h-[calc((var(--finishes-length)+1)*100svh)]"
          : "bg-bg px-10 py-32 text-fg"
      }`}
    >
      {/* Over the Bracelet's stage, pinned under it while its closing
        leaves. */}
      <div
        className={
          scene
            ? "pointer-events-none sticky top-0 h-svh overflow-hidden [--draw:0]"
            : "mx-auto max-w-4xl"
        }
      >
        {/* Compared, the bracelet melts into the page under the header. */}
        {scene && (
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-(--veil) bg-[linear-gradient(to_bottom,var(--bg)_calc(100%-2rem),transparent)] opacity-(--draw)"
          />
        )}
        {scene &&
          EDGE.map((place) => (
            <div
              key={place}
              aria-hidden
              className={`absolute top-(--line-top) h-(--line-length) w-px origin-top -translate-x-1/2 scale-y-(--draw) bg-accent-text ${place}`}
            />
          ))}

        <div data-beat="title" className={scene ? "opacity-0" : ""}>
          <p
            data-lines
            data-leave="0"
            className={`${LABEL} ${scene ? PLACE.label : "mb-8 text-center"}`}
          >
            {content.label}
          </p>
          <h2
            id="finishes-title"
            className={scene ? TITLE : `${TITLE} text-center`}
          >
            <span
              data-lines
              data-leave="-1"
              className={scene ? PLACE.lead : "block"}
            >
              {content.title[0]}
            </span>{" "}
            <span
              data-lines
              data-leave="1"
              className={scene ? PLACE.last : "block"}
            >
              {content.title[1]}
            </span>
          </h2>
        </div>

        {scene ? (
          <>
            {/* The pick: the sentence, its line, the row; they leave
              together for the closing. */}
            <div data-picked>
              <p
                data-pick
                className={`text-(length:--pick) opacity-0 ${DISPLAY}`}
              >
                <span className={PICK.lead}>
                  <span data-rise className="block">
                    {content.pick[0]}
                  </span>
                </span>{" "}
                <span className={PICK.last}>
                  <span data-rise className="grid">
                    <span data-word className={WORD}>
                      {content.pick[1]}
                    </span>
                    {content.features.map((feature) => (
                      <span
                        key={feature.title}
                        data-word
                        aria-hidden
                        className={WORD}
                      >
                        {feature.title}
                        <span data-stop className="inline-block opacity-0">
                          .
                        </span>
                      </span>
                    ))}
                  </span>
                </span>
              </p>
              {FINISHES.choice.line && (
                <div data-line-place aria-hidden className={LINE_PLACE}>
                  {content.features.map((feature) => (
                    <p key={feature.title} data-line className={LINE}>
                      {feature.line}
                    </p>
                  ))}
                </div>
              )}
              <FinishesRow className={ROW_PLACE} />
            </div>
            <ul
              data-hint
              className="absolute bottom-3 left-1/2 flex -translate-x-1/2 font-mono text-[0.6875rem] font-[450] tracking-[0.2em] whitespace-nowrap text-fg/45 uppercase opacity-0"
            >
              {content.hint.map((item) => (
                <li key={item} className={DOT}>
                  {item}
                </li>
              ))}
            </ul>
            {/* Each finish's line and meta, read with its choice. */}
            <div data-strips role="radiogroup" aria-label="Finish" inert>
              {content.features.map((feature, i) => (
                <button
                  key={feature.title}
                  type="button"
                  role="radio"
                  aria-checked={false}
                  aria-label={feature.title}
                  aria-describedby={`finish-${i}`}
                  className={`pointer-events-auto absolute inset-y-0 cursor-pointer outline-accent-text focus-visible:outline-1 focus-visible:-outline-offset-1 ${STRIP[i]}`}
                >
                  <span id={`finish-${i}`} className="sr-only">
                    {feature.line} {feature.meta.join(", ")}.
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          content.features.map((feature) => (
            <div key={feature.title} className="mt-28">
              <Feature
                feature={feature}
                place={FEATURE_PLACE.stack}
                scene={false}
              />
            </div>
          ))
        )}

        {/* The stats along the foot, then the closing either side of the
          case. */}
        <div data-close className={scene ? "opacity-0" : "mt-28"}>
          <Stats
            stats={content.stats}
            className={STATS_PLACE[scene ? "scene" : "stack"]}
          />
          <p className={`${CLOSING} ${scene ? "" : "mt-20 text-center"}`}>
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
        </div>

        {scene && debug && <FinishesDebug />}
      </div>
    </section>
  );
}
