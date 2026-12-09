"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useState,
} from "react";
import { MOVEMENT } from "@/config/movement";
import { useSceneRig } from "@/lib/scene-rig";

const KEYS = new Set([" ", "Enter"]);
const STYLE = { "--slow": `${MOVEMENT.slow.ease}s` } as CSSProperties;
const MOTION = "transition duration-(--slow) ease-in-out";

// Hold to slow time: pressed (pointer, Space or Enter), the calibre eases
// to its slow scale; let go, back. A button of its own, so touch scrolling
// elsewhere is untouched. The ring fills while held.
export function SlowControl({ label }: { label: string }) {
  const rig = useSceneRig();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    rig?.slow(held);
  }, [rig, held]);

  const press = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(true);
  };
  const key = (down: boolean) => (event: KeyboardEvent) => {
    if (!KEYS.has(event.key)) return;
    event.preventDefault();
    if (!event.repeat) setHeld(down);
  };
  const release = () => setHeld(false);

  return (
    <button
      type="button"
      aria-pressed={held}
      data-held={held || undefined}
      style={STYLE}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onKeyDown={key(true)}
      onKeyUp={key(false)}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
      className="group pointer-events-auto flex touch-none items-center gap-5 font-mono text-[0.8125rem] font-[450] tracking-[0.2em] text-fg uppercase select-none focus-visible:outline-1 focus-visible:outline-offset-8 focus-visible:outline-accent"
    >
      <svg viewBox="0 0 48 48" aria-hidden className="size-12 -rotate-90">
        <circle
          cx="24"
          cy="24"
          r="23.5"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.35"
        />
        <circle
          cx="24"
          cy="24"
          r="23.5"
          fill="none"
          pathLength={1}
          className={`stroke-accent [stroke-dasharray:1] [stroke-dashoffset:1] ${MOTION} group-data-held:[stroke-dashoffset:0]`}
        />
        <circle
          cx="24"
          cy="24"
          r="3"
          className={`origin-center fill-current ${MOTION} group-data-held:scale-50`}
        />
      </svg>
      {label}
    </button>
  );
}
