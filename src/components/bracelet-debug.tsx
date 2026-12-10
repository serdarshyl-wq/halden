"use client";

import { useEffect, useRef } from "react";
import { BRACELET } from "@/config/bracelet";
import content from "@/content/bracelet.json";
import { STOPS } from "@/lib/bracelet-plan";
import { useSceneRig } from "@/lib/scene-rig";

// To the middle of a stop, in the section's pinned scroll.
function toStop(i: number) {
  const { travel } = BRACELET;
  const [a, b] = STOPS[i].dwell;
  const section = document.getElementById("bracelet")!;
  scrollTo({
    top:
      section.getBoundingClientRect().top +
      scrollY +
      (travel.at + ((a + b) / 2) * travel.length) * innerHeight,
    behavior: "instant",
  });
}

// ?debug=bracelet: the section's state, where the camera is over the
// bracelet and its width there, read after each frame the scene draws;
// a jump to each stop.
export function BraceletDebug() {
  const rig = useSceneRig();
  const out = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!rig) return;
    return rig.onFrame(() => {
      const b = rig.bracelet;
      out.current!.textContent = [
        // Numbers only: GSAP keeps its own cache on the object.
        ...Object.entries(b)
          .filter(([, value]) => typeof value === "number")
          .map(([key, value]) => `${key.padEnd(10)}${value.toFixed(3)}`),
        `eye z     ${rig.eye.z.toFixed(1)} mm`,
        `width     ${rig.eye.width.toFixed(2)} mm`,
      ].join("\n");
    });
  }, [rig]);

  return (
    <>
      <nav className="pointer-events-auto fixed top-24 left-6 z-50 flex flex-col gap-1 font-mono text-[0.6875rem]">
        {STOPS.map((stop, i) => (
          <button
            key={stop.feature}
            type="button"
            onClick={() => toStop(i)}
            className="rounded-md bg-black/75 px-3 py-1.5 text-left text-white hover:bg-black"
          >
            {content.features[stop.feature].title}
          </button>
        ))}
      </nav>
      <pre
        ref={out}
        aria-hidden
        className="pointer-events-none fixed top-24 right-6 z-50 rounded-md bg-black/75 px-4 py-3 font-mono text-[0.6875rem] leading-[1.6] whitespace-pre text-white"
      />
    </>
  );
}
