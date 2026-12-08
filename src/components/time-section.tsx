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
import { useTimeRig } from "@/lib/time-rig";
import { buildTime } from "./time-timeline";
import stillFrame from "../../public/images/time_still.webp";

const LABEL =
  "font-mono text-[0.8125rem] font-[450] tracking-[0.2em] uppercase";
const BODY =
  "font-secondary text-[1.0625rem] leading-[1.65] font-[400] text-white/70";

// In the pinned scene each beat's block waits unseen in its place; the
// timeline brings its lines in. Without it (reduced motion, no WebGL) the
// same text stacks around a still of the watch.
const PLACE = {
  settle: "absolute inset-x-0 top-[13svh] text-center",
  intro: "absolute inset-x-0 bottom-[9svh] mx-auto max-w-[46ch] text-center",
  feature: "absolute top-1/2 left-[8vw] w-[min(30rem,34vw)] -translate-y-1/2",
  closing: "absolute inset-x-0 top-[14svh] text-center",
  stats: "absolute inset-x-0 bottom-[8svh] flex justify-center gap-[6vw]",
};
const STACK = {
  settle: "text-center",
  intro: "mx-auto mt-10 max-w-[46ch] text-center",
  feature: "mx-auto w-full max-w-[46ch]",
  closing: "text-center",
  stats: "mt-20 grid grid-cols-4 gap-8",
};

const SECTION_STYLE = { "--time-length": TIME.length } as CSSProperties;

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

function Callout({ name }: { name: string }) {
  return (
    <g
      data-callout={name}
      className="opacity-0 transition-opacity duration-150 data-shown:opacity-100"
    >
      <path
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1}
        className="fill-none stroke-accent"
        strokeWidth={1}
      />
      <g>
        <circle r={7} className="fill-none stroke-accent/40" strokeWidth={1} />
        <circle r={2.5} className="fill-accent" />
      </g>
    </g>
  );
}

export function TimeSection() {
  const section = useRef<HTMLElement>(null);
  const debug = useRef<HTMLParagraphElement>(null);
  const rig = useTimeRig();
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
  // resize, since lines and callout origins follow the layout.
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
          ? "relative h-[calc((var(--time-length)+1)*100svh)]"
          : "relative px-10 py-32"
      }
    >
      <div
        data-time-stage
        className={
          scene
            ? "pointer-events-none sticky top-0 h-svh overflow-hidden"
            : "mx-auto flex max-w-4xl flex-col gap-28"
        }
      >
        <div data-beat="settle" className={hidden}>
          <div className={place("settle")}>
            <p data-lines className={`${LABEL} text-accent`}>
              {content.label}
            </p>
            <h2
              id="time-title"
              data-lines
              className="mt-6 text-[clamp(2.5rem,3.9vw,4.25rem)] leading-[0.95] font-[500] tracking-[-0.02em] uppercase"
            >
              {content.title}
            </h2>
          </div>
          <p data-lines className={`${BODY} ${place("intro")}`}>
            {content.intro}
          </p>
        </div>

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
                className="w-fit text-[2.75rem] leading-none font-[500] tracking-[-0.01em] uppercase"
              >
                {feature.title}
              </h3>
              <p data-lines className={`${BODY} mt-6 max-w-[46ch]`}>
                {feature.body}
              </p>
              {name === "hand" && TIME.showLocalTime && scene && (
                <p
                  data-lines
                  aria-hidden
                  className={`${LABEL} mt-8 text-accent`}
                >
                  <span data-local-time />
                </p>
              )}
            </div>
          </div>
        ))}

        <div data-beat="close" className={hidden}>
          <p
            data-lines
            className={`text-[clamp(1.75rem,2.6vw,2.75rem)] leading-[1.1] font-[400] tracking-[-0.01em] ${place("closing")}`}
          >
            {content.closing}
          </p>
          <dl className={place("stats")}>
            {content.stats.map((stat) => (
              <div
                key={stat.label}
                data-stat
                className="flex flex-col-reverse items-center gap-3"
              >
                <dt className={`${LABEL} text-[0.75rem] text-white/50`}>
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

        {scene && (
          <svg aria-hidden className="absolute inset-0 size-full">
            <Callout name="hand" />
            <Callout name="dial" />
            <Callout name="reserve" />
          </svg>
        )}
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
