"use client";

import { useEffect, useRef } from "react";
import { FINISHES } from "@/config/finishes";
import { setFinish, useFinish } from "@/lib/finish-store";
import { useSceneRig } from "@/lib/scene-rig";

// To a place in the section's pinned scroll (screens).
function jump(at: number) {
  const section = document.getElementById("finishes")!;
  scrollTo({
    top: section.getBoundingClientRect().top + scrollY + at * innerHeight,
    behavior: "instant",
  });
}

const JUMPS = [
  { label: "Title", at: FINISHES.title.lit },
  { label: "Strips", at: FINISHES.split.at + 0.5 },
];

// ?debug=finishes: the section's state and the strips' edges, read after
// each frame the scene draws; jumps to the title and the strips; the
// finish chosen (the default) or not.
export function FinishesDebug() {
  const rig = useSceneRig();
  const finish = useFinish();
  const out = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!rig) return;
    return rig.onFrame(() => {
      const { frame, split, shares, pick, spread, turn } = rig.finishes;
      out.current!.textContent = [
        `frame     ${frame.toFixed(3)}`,
        `split     ${split.toFixed(3)}`,
        `shares    ${[shares.left, shares.middle, shares.right].map((s) => s.toFixed(2)).join(" ")}`,
        `edges     ${rig.edges.map((x) => x.toFixed(1)).join(" ")} px`,
        `pick      ${pick}  spread ${spread.toFixed(2)}  turn ${turn.toFixed(0)}`,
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
        <button
          type="button"
          onClick={() => setFinish(finish ? null : FINISHES.choice.default)}
          className="rounded-md bg-black/75 px-3 py-1.5 text-left text-white hover:bg-black"
        >
          {finish ? `${finish} → none` : `none → ${FINISHES.choice.default}`}
        </button>
      </nav>
      <pre
        ref={out}
        aria-hidden
        className="pointer-events-none fixed top-24 right-6 z-50 rounded-md bg-black/75 px-4 py-3 font-mono text-[0.6875rem] leading-[1.6] whitespace-pre text-white"
      />
    </>
  );
}
