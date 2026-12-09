"use client";

import { useEffect, useRef } from "react";
import { INTRO } from "@/config/intro";
import { MOVEMENT, woundAt } from "@/config/movement";
import { useSceneRig } from "@/lib/scene-rig";

// ?debug=movement: the stop, how far along, the counter and the parts
// moving, read after each frame the scene draws.
export function MovementDebug() {
  const rig = useSceneRig();
  const out = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!rig) return;
    return rig.onFrame(() => {
      const { path, lid } = rig.movement;
      const stop = MOVEMENT.stops.find((s) => path >= s.from && path <= s.to);
      const along = path > 0 && path < MOVEMENT.path.length;
      const wound = woundAt(path);
      out.current!.textContent = [
        `stop      ${stop?.name ?? (along ? "between" : "off path")}`,
        `path      ${path.toFixed(2)} / ${MOVEMENT.path.length}`,
        `lid       ${lid.toFixed(2)}`,
        `counter   ${Math.round(wound * INTRO.hours)} H (${wound.toFixed(2)})`,
        `time      ${rig.balance.timeScale.toFixed(2)}×`,
        `active    ${rig.active().join(", ") || "none"}`,
      ].join("\n");
    });
  }, [rig]);

  return (
    <pre
      ref={out}
      aria-hidden
      className="pointer-events-none fixed top-24 right-6 z-50 max-w-[34rem] rounded-md bg-black/75 px-4 py-3 font-mono text-[0.6875rem] leading-[1.6] whitespace-pre-wrap text-white"
    />
  );
}
