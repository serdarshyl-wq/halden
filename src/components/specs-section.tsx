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
import { onLayoutResize } from "@/lib/resize";
import { whenNear } from "@/lib/turns";
import { DATA_TEXT } from "./data-text";
import { PartStill } from "./part-still";
import { ReserveBlock } from "./reserve-block";
import { NAME, NAME_PLACE, NAME_STACK, nameStyle } from "./section-name";
import { SpecsDebug } from "./specs-debug";
import { buildSpecs } from "./specs-timeline";

// Finishes' voices: the title either side of the case.
const TITLE =
  "text-(length:--title) leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const PLACE = {
  lead: "specs-title-lead absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 whitespace-nowrap",
  last: "specs-title-last absolute top-(--case-y) left-(--case-right) -translate-y-1/2 whitespace-nowrap",
};

// The sheet: faint crosses behind the watch (under the canvas), placed by
// the timeline; pinned and leaving with the stage, which lies over it.
const CROSSES =
  "sticky top-0 -z-10 block h-svh w-full fill-none stroke-fg opacity-0 [stroke-opacity:var(--crosses)]";
// Under the header the ground, then an eased fade: the bracelet melts into
// the page. In as the bracelet lays flat (not while the stage comes up over
// Finishes); it stays under the header as the stage leaves.
const VEIL =
  "absolute inset-x-0 top-0 h-[calc(var(--solid)+var(--fade))] bg-bg opacity-0 [mask-image:linear-gradient(to_bottom,black_var(--solid),rgb(0_0_0/0.84)_calc(var(--solid)+var(--fade)*0.25),rgb(0_0_0/0.5)_calc(var(--solid)+var(--fade)*0.5),rgb(0_0_0/0.16)_calc(var(--solid)+var(--fade)*0.75),transparent)]";

// Phones: the same over the list at the foot (solid `--rest` px up).
const MELT =
  "specs-melt absolute inset-x-0 bottom-0 hidden h-[calc(var(--rest)+var(--fade))] bg-bg opacity-0 [mask-image:linear-gradient(to_top,black_var(--rest),rgb(0_0_0/0.84)_calc(var(--rest)+var(--fade)*0.25),rgb(0_0_0/0.5)_calc(var(--rest)+var(--fade)*0.5),rgb(0_0_0/0.16)_calc(var(--rest)+var(--fade)*0.75),transparent)]";

const MONO = "font-mono uppercase";
// Each view's list beside the watch, level with the sheet's centre: FRONT
// and BACK right of it, SIDE left.
const LIST =
  "specs-list absolute top-[calc(50%+var(--sheet-y)*100%)] w-[min(27rem,25vw)] -translate-y-1/2";
const LIST_PLACE = [
  `${LIST} right-[6vw]`,
  `${LIST} left-[6vw]`,
  `${LIST} right-[6vw]`,
];
// Without the scene, each view a screen of its own over the scene's last
// frame of it (in the finish chosen), its name where the counter stands.
const STILL = "specs-still relative isolate mt-28 h-svh overflow-hidden";
// A part's still in each finish, by the finish.
const stills = (part: string) =>
  FINISHES.strips.order.map((name) => `specs-${part}-${name.toLowerCase()}`);
const COUNTER = `specs-counter absolute top-28 left-10 text-[0.75rem] font-[450] tracking-[0.2em] text-fg-muted ${MONO}`;

// The reservation's title block bottom right, as on a drawing sheet.
const RESERVE_PLACE =
  "specs-reserve pointer-events-auto absolute right-[6vw] bottom-14 w-[min(36rem,32vw)]";
const ROW = `flex items-baseline justify-between gap-8 border-b border-fg/15 py-3.5 text-[0.8125rem] leading-[1.4] tracking-[0.14em] first:border-t ${MONO}`;

// Drawn end to end by their offset (0 drawn, 1 not yet).
const DRAWN = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 };

const SECTION_STYLE = {
  "--specs-length": SPECS.length,
  "--finishes-hold": FINISHES.hold,
  "--sheet-y": SPECS.sheet.y,
  "--fade": `${SPECS.veil.fade}px`,
  "--crosses": SPECS.crosses.opacity,
  "--axis": SPECS.axes.opacity,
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
  // Known once the intro has checked for WebGL; the server leaves it out.
  const still = useIntro((s) => s.webgl || s.sceneReady) && !scene;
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
          ? "specs-scene -mt-[calc((var(--finishes-hold)+1)*100svh)] h-[calc((var(--specs-length)+1)*100svh)]"
          : "bg-bg py-32 text-fg"
      }`}
    >
      {scene && (
        <svg
          data-crosses
          data-tone
          aria-hidden
          shapeRendering="crispEdges"
          className={CROSSES}
        />
      )}
      {/* Over the Finishes stage, pinned under it while its closing
        leaves. */}
      <div
        data-stage
        className={
          scene
            ? "pointer-events-none sticky top-0 -mt-[100svh] h-svh overflow-hidden"
            : ""
        }
      >
        {scene && (
          <>
            <div data-veil data-tone aria-hidden className={VEIL} />
            <div data-melt data-tone aria-hidden className={MELT} />
          </>
        )}
        <div
          data-beat="title"
          className={scene ? "opacity-0" : "mx-auto max-w-3xl px-10"}
        >
          {!scene && (
            <p
              data-lines
              style={nameStyle("specs")}
              className={`${NAME} ${NAME_STACK}`}
            >
              {content.label}
            </p>
          )}
          <h2
            id="specs-title"
            className={
              scene
                ? TITLE
                : `${TITLE} text-center phone:text-[clamp(1.75rem,10vw,2.75rem)]`
            }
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
              className={`specs-counter absolute top-28 left-10 grid overflow-clip text-[0.75rem] font-[450] tracking-[0.2em] text-fg-muted opacity-0 ${MONO}`}
            >
              {views.map((view, i) => (
                <span
                  key={view.name}
                  data-text={`${view.name} — ${i + 1}/${views.length}`}
                  className={`col-start-1 row-start-1 ${DATA_TEXT}`}
                />
              ))}
            </p>
            {/* Each view's centre lines, out from the centre each way;
              its dimensions: extension lines, the line, its ticks; the
              figure over it. */}
            <svg
              aria-hidden
              shapeRendering="crispEdges"
              className="absolute inset-0 size-full fill-none stroke-accent-text"
            >
              {views.map((view, v) => (
                <g
                  key={view.name}
                  data-axes={v}
                  strokeDasharray={SPECS.axes.dash}
                  className="stroke-fg [stroke-opacity:var(--axis)]"
                >
                  <line />
                  <line />
                  <line />
                  <line />
                </g>
              ))}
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
            data-still={!scene || undefined}
            className={scene ? LIST_PLACE[v] : STILL}
          >
            {still && (
              <PartStill
                name={`specs-${view.name.toLowerCase()}-${finish.toLowerCase()}`}
                set={stills(view.name.toLowerCase())}
                alt={`Halden One, ${view.name.toLowerCase()} view, in ${finish.toLowerCase()}`}
                fit="center"
              />
            )}
            <h3 className={scene ? "sr-only" : COUNTER}>
              {view.name}
              {!scene && (
                <span aria-hidden>
                  {" "}
                  — {v + 1}/{views.length}
                </span>
              )}
            </h3>
            <dl className={scene ? "" : LIST_PLACE[v]}>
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

        {scene ? (
          <ReserveBlock scene className={RESERVE_PLACE} />
        ) : (
          <div
            data-still
            className="specs-reserve-still relative isolate mt-28 flex min-h-svh flex-col items-end justify-end pb-14"
          >
            {still && (
              <PartStill
                name={`specs-reserve-${finish.toLowerCase()}`}
                set={stills("reserve")}
                alt={`Halden One in ${finish.toLowerCase()}`}
                fit="center"
              />
            )}
            <ReserveBlock
              scene={false}
              className="mr-[6vw] w-[min(36rem,32vw)]"
            />
          </div>
        )}

        {scene && debug && <SpecsDebug />}
      </div>
      {/* The name, on its own pinned layer under the page (and the hero's
        canvas), so the watch passes in front of it; with the title. */}
      {scene && (
        <div
          data-beat="name"
          data-tone
          className="pointer-events-none sticky top-0 -z-10 -mt-[100svh] h-svh overflow-hidden opacity-0"
        >
          <p
            data-lines
            data-leave="0"
            style={nameStyle("specs")}
            className={`specs-label ${NAME} ${NAME_PLACE}`}
          >
            {content.label}
          </p>
        </div>
      )}
    </section>
  );
}
