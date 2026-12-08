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
import { buildMovement } from "./movement-timeline";
import stillFrame from "../../public/images/movement_still.webp";

// The same three voices as Time's opening: label, title, intro.
const LABEL =
  "font-mono text-[2.125rem] font-[600] tracking-[0.2em] text-accent-text uppercase";
const TITLE =
  "text-[clamp(4rem,6.25vw,7.5rem)] leading-[0.88] font-[500] tracking-[-0.02em] uppercase";
const BODY =
  "font-secondary text-[1.0625rem] leading-[1.65] font-[400] text-fg-muted";

// In the pinned scene the title beat waits unseen in its place, by layout;
// without it (reduced motion, no WebGL) the text stacks on a light page.
const PLACE = {
  top: {
    label: "absolute right-10 bottom-9 -mr-[0.2em]",
    title: "absolute inset-x-10 top-[11svh] text-center whitespace-nowrap",
    intro: "absolute inset-x-0 bottom-[7svh] mx-auto max-w-[46ch] text-center",
  },
  side: {
    label: "absolute right-10 bottom-9 -mr-[0.2em]",
    title: "absolute top-1/2 left-[8vw] w-[min(40rem,38vw)] -translate-y-[60%]",
    intro: "absolute top-[66svh] left-[8vw] max-w-[38ch]",
  },
};
const STACK = {
  label: "mb-8 text-center",
  title: "text-center",
  intro: "mx-auto mt-10 max-w-[46ch] text-center",
};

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

  const place = (key: keyof typeof STACK) =>
    scene ? PLACE[MOVEMENT.layout][key] : STACK[key];

  return (
    <section
      ref={section}
      id="movement"
      aria-labelledby="movement-title"
      data-theme={scene ? undefined : "light"}
      style={SECTION_STYLE}
      className={
        scene
          ? "relative -mt-[calc((var(--time-hold)+1)*100svh)] h-[calc((var(--movement-length)+1)*100svh)]"
          : "relative bg-bg px-10 py-32 text-fg"
      }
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
            {content.title}
          </h2>
          <p data-lines className={`${BODY} ${place("intro")}`}>
            {content.intro}
          </p>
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
