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
import { onLayoutResize } from "@/lib/resize";
import { inTurn } from "@/lib/turns";
import { META } from "./meta";
import { Feature, FEATURE_PLACE } from "./feature";
import { STATS_PLACE, Stats } from "./stats";
import { buildTime } from "./time-timeline";
import stillFrame from "../../public/images/time_still.webp";

const LABEL =
  "font-mono text-[0.8125rem] font-[450] tracking-[0.2em] uppercase";
// The section's name: big, centred, drawn in outline in the page's ink at
// 0.65, fading out from its letters' middle to their foot (48–82% of the
// line), where the title starts. The stroke runs under a fill of the page's
// ground, so only its outer half shows: no lines where the font's shapes
// overlap.
const NAME =
  "leading-none font-[500] tracking-[-0.02em] text-bg uppercase [-webkit-text-stroke:3px_var(--fg)] [paint-order:stroke_fill] [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.65)_48%,transparent_82%)]";
const BODY =
  "font-secondary text-[1.0625rem] leading-[1.65] font-[400] text-fg-muted";

// In the pinned scene each beat's block waits unseen in its place; the
// timeline brings its lines in. Without it (reduced motion, no WebGL) the
// same text stacks around a still of the watch.
const PLACE = {
  // Under the header's mark, over the watch, which passes in front of it:
  // 32svh, or as big as keeps its letters' foot (0.823em down, measured)
  // over the title's top (its two rows, 0.88 each, centred; a row 0.38 of
  // the settle's width over --em).
  label:
    "time-label absolute inset-x-0 top-28 text-center text-[length:min(32svh,calc((50svh-0.88*0.38*(100vw-5rem)/var(--em)-7rem)/0.823))]",
  settle:
    "time-settle absolute inset-x-10 top-1/2 -translate-y-1/2 text-center",
  intro:
    "time-intro absolute inset-x-0 bottom-[9svh] mx-auto max-w-[46ch] text-center",
  // Right of the case, level with it: set from its projection.
  closing:
    "time-closing absolute top-(--closing-y) left-(--closing-x) -translate-y-1/2",
};
const STACK = {
  label: "mb-8 text-center text-[clamp(4rem,10vw,8rem)]",
  settle: "text-center",
  intro: "mx-auto mt-10 max-w-[46ch] text-center",
  closing: "text-center",
};

// The dial's watch reaches into the column: its meta breaks from this item.
const META_BREAK: Record<string, number> = { dial: 2 };

const titleRows = content.title.split(/(?<=\.)\s+/);

const SECTION_STYLE = {
  "--time-length": TIME.length,
  "--time-hold": TIME.hold,
} as CSSProperties;
// The title's width in ems, for its size and the name's.
const EM_STYLE = { "--em": TIME.titleEm } as CSSProperties;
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
    const onResize = onLayoutResize(() => {
      clearTimeout(timer);
      timer = window.setTimeout(build, 200);
    });
    document.fonts.ready.then(() =>
      inTurn(() => {
        if (!live) return;
        build();
        addEventListener("resize", onResize);
      }),
    );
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
        style={EM_STYLE}
        className={
          scene
            ? "time-settle-layer pointer-events-none sticky top-0 -z-10 -mb-[100svh] h-svh overflow-hidden opacity-0"
            : "mx-auto mb-28 max-w-4xl"
        }
      >
        <p data-lines className={`${NAME} ${place("label")}`}>
          {content.label}
        </p>
        <div className={place("settle")}>
          {/* One row per sentence, its last word right of the watch and the
            rest left of it, in halves either side of a gap the watch's
            width. */}
          <h2
            id="time-title"
            aria-label={content.title}
            className={`@container leading-[0.88] font-[500] uppercase ${scene ? "time-title [--gap:24cqw]" : "[--gap:4cqw]"}`}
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
          <div
            key={name}
            data-beat={name}
            className={`time-feature time-${name} ${hidden}`}
          >
            <Feature
              feature={feature}
              place={FEATURE_PLACE[scene ? "scene" : "stack"]}
              scene={scene}
              metaBreak={META_BREAK[name]}
            >
              {name === "hand" && TIME.showLocalTime && scene && (
                <p data-meta aria-hidden className={`time-local mt-5 ${META}`}>
                  <span data-local-time />
                </p>
              )}
            </Feature>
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
          <Stats
            stats={content.stats}
            className={`closing-stats ${STATS_PLACE[scene ? "scene" : "stack"]}`}
          />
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
