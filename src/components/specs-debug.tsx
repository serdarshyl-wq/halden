"use client";

import { useEffect, useRef } from "react";
import { SPECS } from "@/config/specs";
import { useSceneRig } from "@/lib/scene-rig";

// To a place in the section's pinned scroll (screens).
function jump(at: number) {
  const section = document.getElementById("specs")!;
  scrollTo({
    top: section.getBoundingClientRect().top + scrollY + at * innerHeight,
    behavior: "instant",
  });
}

const { views } = SPECS;
const JUMPS = [
  { label: "Title", at: SPECS.title.lit },
  ...["Front", "Side", "Back"].map((label, i) => ({
    label,
    at: views.at + i * views.step + 0.2,
  })),
  { label: "Reserve", at: SPECS.length },
];

// ?debug=specs: the section's state, read after each frame the scene
// draws; jumps to the title, the views and the reservation.
export function SpecsDebug() {
  const rig = useSceneRig();
  const out = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!rig) return;
    return rig.onFrame(() => {
      const { ortho, sheet, turn, reserve } = rig.specs;
      out.current!.textContent = [
        `ortho     ${ortho.toFixed(3)}`,
        `sheet     ${sheet.toFixed(3)}`,
        `turn      ${turn.toFixed(1)}`,
        `reserve   ${reserve.toFixed(3)}`,
      ].join("\n");
    });
  }, [rig]);

  return (
    <>
      <nav className="pointer-events-auto fixed top-24 left-6 z-50 flex flex-col gap-1 font-mono text-[0.6875rem]">
        {JUMPS.map(({ label, at }) => (
          <button
            key={label}
            type="button"
            onClick={() => jump(at)}
            className="rounded-md bg-black/75 px-3 py-1.5 text-left text-white hover:bg-black"
          >
            {label}
          </button>
        ))}
      </nav>
      <pre
        ref={out}
        className="fixed bottom-6 left-6 z-50 rounded-md bg-black/75 px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-white"
      />
    </>
  );
}
