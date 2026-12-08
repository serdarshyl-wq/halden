"use client";

import Image from "next/image";
import {
  type CSSProperties,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { MOVEMENT } from "@/config/movement";
import { TIME } from "@/config/time";
import content from "@/content/movement.json";
import { reached, useIntro } from "@/lib/intro-store";
import { useSceneRig } from "@/lib/scene-rig";
import { META } from "./meta";
import { buildMovement } from "./movement-timeline";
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
// split either side of the case, level with it (set from its projection),
// the intro under the title's last word, up to the page's right margin. Without the scene (reduced motion,
// no WebGL) the text stacks on a light page.
const PLACE = {
  label: "absolute right-10 bottom-9 -mr-[0.2em]",
  title: "",
  meta: "",
  lead: "absolute top-(--case-y) right-[calc(100%-var(--case-left))] -translate-y-1/2 whitespace-nowrap",
  last: "absolute top-(--case-y) left-(--case-right) -translate-y-1/2 whitespace-nowrap",
  intro:
    "absolute top-[calc(var(--case-y)+var(--title)*0.44+2.5rem)] right-10 left-(--case-right)",
};
const STACK = {
  label: "mb-8 text-center",
  title: "text-center",
  lead: "",
  last: "",
  intro: "mt-10 text-center",
  meta: "items-center justify-center",
};

const split = content.title.lastIndexOf(" ");
const lead = content.title.slice(0, split);
const last = content.title.slice(split + 1);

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
          <div className={`@container ${place("intro")}`}>
            <p data-lines data-words className={LINE}>
              {content.intro.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
            {/* One line, items apart by a dot; stacked where the intro is
              narrower than that line (27rem). */}
            <ul
              className={`mt-8 flex whitespace-nowrap @max-[27rem]:flex-col @max-[27rem]:gap-2 ${place("meta")} ${META}`}
            >
              {content.introMeta.map((item) => (
                <li
                  key={item}
                  data-meta
                  className="not-first:before:mx-3 not-first:before:content-['·'] @max-[27rem]:before:hidden"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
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
