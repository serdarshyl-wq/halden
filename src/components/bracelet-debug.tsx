"use client";

import { useEffect, useRef } from "react";
import { useSceneRig } from "@/lib/scene-rig";

// ?debug=bracelet: the section's state, where the camera is over the
// bracelet and its width there, read after each frame the scene draws.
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
    <pre
      ref={out}
      aria-hidden
      className="pointer-events-none fixed top-24 right-6 z-50 rounded-md bg-black/75 px-4 py-3 font-mono text-[0.6875rem] leading-[1.6] whitespace-pre text-white"
    />
  );
}
