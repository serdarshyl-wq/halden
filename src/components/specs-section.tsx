"use client";

import {
  type CSSProperties,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { FINISHES } from "@/config/finishes";
import { SPECS } from "@/config/specs";
import content from "@/content/specs.json";
import { type FinishName, useFinish } from "@/lib/finish-store";
import { reached, useIntro } from "@/lib/intro-store";
import { useSceneRig } from "@/lib/scene-rig";
import { ReserveBlock } from "./reserve-block";
import { SpecsDebug } from "./specs-debug";
import { buildSpecs } from "./specs-timeline";

// Finishes' voices: the label, the title either side of the case.
const LABEL =
  "font-mono text-[2.125rem] font-[600] tracking-[0.2em] text-accent-text uppercase";
const TITLE =
  "text-(length:--title) leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const PLACE = {
  label: "absolute right-10 bottom-9 -mr-[0.2em]",
  lead: "absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 whitespace-nowrap",
  last: "absolute top-(--case-y) left-(--case-right) -translate-y-1/2 whitespace-nowrap",
};

// The sheet: a faint grid behind the watch (under the canvas), through the
// case's centre.
const GRID =
  "fixed inset-0 -z-10 bg-[linear-gradient(to_right,var(--line)_1px,transparent_1px),linear-gradient(to_bottom,var(--line)_1px,transparent_1px)] bg-size-[var(--grid)_var(--grid)] bg-position-[var(--grid-x)_var(--grid-y)] opacity-0 [--line:color-mix(in_oklab,var(--color-fg)_7%,transparent)]";

const MONO = "font-mono uppercase";
// Each view's list beside the watch, level with the sheet's centre: FRONT
// and BACK right of it, SIDE left.
const LIST =
  "absolute top-[calc(50%+var(--sheet-y)*100%)] w-[min(27rem,25vw)] -translate-y-1/2";
const LIST_PLACE = [
  `${LIST} right-[6vw]`,
  `${LIST} left-[6vw]`,
  `${LIST} right-[6vw]`,
];
// The reservation's title block bottom right, as on a drawing sheet.
const RESERVE_PLACE =
  "pointer-events-auto absolute right-[6vw] bottom-14 w-[min(36rem,32vw)]";
const ROW = `flex items-baseline justify-between gap-8 border-b border-fg/15 py-3.5 text-[0.8125rem] leading-[1.4] tracking-[0.14em] first:border-t ${MONO}`;

// Drawn end to end by their offset (0 drawn, 1 not yet).
const DRAWN = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 };

const SECTION_STYLE = {
  "--specs-length": SPECS.length,
  "--finishes-hold": FINISHES.hold,
  "--sheet-y": SPECS.sheet.y,
} as CSSProperties;

const REDUCED = "(prefers-reduced-motion: reduce)";
const noChange = () => () => {};
const onMotionChange = (change: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

type Value = string | Record<FinishName, string>;
const valueOf = (value: Value, finish: FinishName) =>
  typeof value === "string" ? value : value[finish];

export function SpecsSection() {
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
  const finish = useFinish() ?? FINISHES.choice.default;
  const debug = useSyncExternalStore(
    noChange,
    () => new URLSearchParams(location.search).get("debug") === "specs",
    () => false,
  );

  // Built once the rig is ready; rebuilt on resize, as Finishes' is.
  useEffect(() => {
    if (!scene || !opened || !rig) return;
    let cleanup = () => {};
    let timer = 0;
    let live = true;
    const build = () => {
      cleanup();
      cleanup = buildSpecs(rig, section.current!);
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

  const { views } = content;

  return (
    <section
      ref={section}
      id="specs"
      aria-labelledby="specs-title"
      data-theme={
        scene || !FINISHES.choice.themes[finish] ? undefined : "light"
      }
      style={SECTION_STYLE}
      className={`relative [--title:clamp(3.5rem,4.4vw,6.5rem)] ${
        scene
          ? "-mt-[calc((var(--finishes-hold)+1)*100svh)] h-[calc((var(--specs-length)+1)*100svh)]"
          : "bg-bg px-10 py-32 text-fg"
      }`}
    >
      {scene && <div data-grid aria-hidden className={GRID} />}
      {/* Over the Finishes stage, pinned under it while its closing
        leaves. */}
      <div
        data-stage
        className={
          scene
            ? "pointer-events-none sticky top-0 h-svh overflow-hidden"
            : "mx-auto max-w-3xl"
        }
      >
        {/* The bracelet melts into the page under the header, as in
          Finishes. */}
        {scene && (
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-(--veil) bg-[linear-gradient(to_bottom,var(--bg)_calc(100%-2rem),transparent)]"
          />
        )}
        <div data-beat="title" className={scene ? "opacity-0" : ""}>
          <p
            data-lines
            data-leave="0"
            className={`${LABEL} ${scene ? PLACE.label : "mb-8 text-center"}`}
          >
            {content.label}
          </p>
          <h2
            id="specs-title"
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

        {scene && (
          <>
            {/* The view shown and its place in the three. */}
            <p
              data-counter
              aria-hidden
              className={`absolute top-28 left-10 grid overflow-clip text-[0.75rem] font-[450] tracking-[0.2em] text-fg-muted opacity-0 ${MONO}`}
            >
              {views.map((view, i) => (
                <span key={view.name} className="col-start-1 row-start-1">
                  {view.name} — {i + 1}/{views.length}
                </span>
              ))}
            </p>
            {/* Each view's dimensions: extension lines, the line, its
              ticks; the figure over it. */}
            <svg
              aria-hidden
              shapeRendering="crispEdges"
              className="absolute inset-0 size-full fill-none stroke-accent-text"
            >
              {views.map((view, v) =>
                view.dimensions.map((dimension) => (
                  <g key={dimension.key} data-dimension={v}>
                    <line {...DRAWN} className="opacity-55" />
                    <line {...DRAWN} className="opacity-55" />
                    <line {...DRAWN} />
                    <line opacity={0} />
                    <line opacity={0} />
                  </g>
                )),
              )}
            </svg>
            {views.map((view, v) =>
              view.dimensions.map((dimension) => (
                <span
                  key={dimension.key}
                  data-figure={v}
                  aria-hidden
                  className={`absolute top-0 left-0 bg-bg px-1.5 py-1 text-[0.8125rem] leading-none font-[500] tracking-[0.08em] whitespace-nowrap text-accent-text tabular-nums opacity-0 ${MONO}`}
                >
                  {dimension.value}
                </span>
              )),
            )}
          </>
        )}

        {views.map((view, v) => (
          <div
            key={view.name}
            data-view
            className={scene ? LIST_PLACE[v] : "mt-20"}
          >
            <h3
              className={
                scene
                  ? "sr-only"
                  : `mb-4 text-[0.75rem] tracking-[0.2em] text-fg-muted ${MONO}`
              }
            >
              {view.name}
            </h3>
            <dl>
              {view.rows.map((row) => (
                <div
                  key={row.label}
                  data-row
                  className={`${ROW} ${scene ? "opacity-0" : ""}`}
                >
                  <dt className="text-fg-muted">{row.label}</dt>
                  <dd className="text-right text-fg">
                    {valueOf(row.value, finish)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}

        <ReserveBlock
          scene={scene}
          className={scene ? RESERVE_PLACE : "mt-28"}
        />

        {scene && debug && <SpecsDebug />}
      </div>
    </section>
  );
}
