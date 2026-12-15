"use client";

import { useSpring } from "motion/react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { MOVEMENT } from "@/config/movement";
import { useSceneRig } from "@/lib/scene-rig";
import { DATA_TEXT } from "./data-text";

const KEYS = new Set([" ", "Enter"]);
const STYLE = { "--slow": `${MOVEMENT.slow.ease}s` } as CSSProperties;
const EASE = "duration-(--slow) ease-[cubic-bezier(0.65,0,0.35,1)]";
// The icon's swing at full amplitude (the balance's own, 270°).
const SWING = 270;
// Below this time scale each beat sends a ring out; above, too many.
const RIPPLE_BELOW = 0.5;
// How far the button leans to the pointer, of its offset.
const PULL = 0.22;
const SPRING = { stiffness: 240, damping: 18, mass: 0.6 };

// Hold to slow time: pressed (pointer, Space or Enter), the calibre eases
// to its slow scale; let go, back. In the ring a small balance swings with
// the real one, so it slows with it; held, the ring fills in the accent, each
// beat sends a ring out and the label turns over to `held`, over the time
// scale. A swipe from it still scrolls the page (the browser cancels the
// press as it pans).
export function SlowControl({
  label,
  held: heldLabel,
}: {
  label: string;
  held: string;
}) {
  const rig = useSceneRig();
  const [held, setHeld] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const wheel = useRef<SVGSVGElement>(null);
  const ripples = useRef<HTMLSpanElement>(null);
  const scale = useRef<HTMLSpanElement>(null);
  const heldNow = useRef(false);
  const x = useSpring(0, SPRING);
  const y = useSpring(0, SPRING);

  useEffect(() => {
    heldNow.current = held;
    rig?.slow(held);
  }, [rig, held]);

  // The magnet: the button follows the pointer a little, springing back.
  useEffect(() => {
    const apply = () => {
      button.current!.style.translate = `${x.get()}px ${y.get()}px`;
    };
    const offX = x.on("change", apply);
    const offY = y.on("change", apply);
    return () => {
      offX();
      offY();
    };
  }, [x, y]);

  // After each frame the scene draws: the icon swings, the scale reads on,
  // and a held beat sends a ring out.
  useEffect(() => {
    if (!rig) return;
    const { balance } = rig;
    let beat = Math.floor(balance.beat);
    let shown = "";
    return rig.onFrame(() => {
      wheel.current!.style.rotate = `${balance.swing * SWING}deg`;
      const text = `${balance.timeScale.toFixed(2)}×`;
      if (text !== shown) scale.current!.dataset.text = shown = text;
      const now = Math.floor(balance.beat);
      if (now === beat) return;
      beat = now;
      if (!heldNow.current || balance.timeScale > RIPPLE_BELOW) return;
      const ring = document.createElement("span");
      ring.className = "absolute inset-0 rounded-full border border-accent";
      ripples.current!.append(ring);
      ring.animate(
        [
          { transform: "scale(1)", opacity: 0.7 },
          { transform: "scale(2.1)", opacity: 0 },
        ],
        { duration: 1600, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
      ).onfinish = () => ring.remove();
    });
  }, [rig]);

  const press = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(true);
  };
  const lean = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - box.left - box.width / 2) * PULL);
    y.set((event.clientY - box.top - box.height / 2) * PULL);
  };
  const key = (down: boolean) => (event: KeyboardEvent) => {
    if (!KEYS.has(event.key)) return;
    event.preventDefault();
    if (!event.repeat) setHeld(down);
  };
  const release = () => setHeld(false);
  const rest = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <button
      ref={button}
      type="button"
      aria-label={label}
      aria-pressed={held}
      data-held={held || undefined}
      style={STYLE}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onPointerMove={lean}
      onPointerLeave={rest}
      onKeyDown={key(true)}
      onKeyUp={key(false)}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
      className="group pointer-events-auto -m-3 flex touch-pan-y items-center gap-6 rounded-full p-3 text-left font-mono text-[0.8125rem] font-[450] tracking-[0.2em] text-fg uppercase select-none focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <span
        className={`relative grid size-16 shrink-0 place-items-center transition-transform ${EASE} group-active:scale-[0.92] group-data-held:scale-[0.96]`}
      >
        <span ref={ripples} aria-hidden className="absolute inset-0" />
        <svg
          viewBox="0 0 64 64"
          aria-hidden
          className={`absolute inset-0 -rotate-90 transition-[filter] ${EASE} group-data-held:drop-shadow-[0_0_10px_rgb(200_169_106/0.55)]`}
        >
          <circle
            cx="32"
            cy="32"
            r="31.5"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.28"
            className={`transition-[stroke-opacity] ${EASE} group-hover:[stroke-opacity:0.5]`}
          />
          <circle
            cx="32"
            cy="32"
            r="31.5"
            fill="none"
            pathLength={1}
            strokeLinecap="round"
            className={`stroke-accent [stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] ${EASE} group-data-held:[stroke-dashoffset:0]`}
          />
        </svg>
        {/* The balance: rim, three spokes, hub, a timing weight. */}
        <svg
          ref={wheel}
          viewBox="0 0 32 32"
          aria-hidden
          className={`size-8 transition-colors ${EASE} group-data-held:text-accent`}
        >
          <g fill="none" stroke="currentColor">
            <circle cx="16" cy="16" r="12" strokeWidth="1.25" />
            <path d="M16 16V4M16 16 5.6 22M16 16l10.4 6" strokeWidth="1" />
          </g>
          <circle cx="16" cy="16" r="2" fill="currentColor" />
          <circle cx="16" cy="4" r="1.25" fill="currentColor" />
        </svg>
      </span>
      <span aria-hidden className="flex flex-col gap-2">
        <span className="relative block h-[1.25em] overflow-hidden leading-[1.25]">
          <span
            className={`block transition-transform ${EASE} group-data-held:-translate-y-full`}
          >
            {label}
          </span>
          <span
            data-text={heldLabel}
            className={`absolute inset-x-0 top-full block whitespace-nowrap text-accent transition-transform ${EASE} group-data-held:-translate-y-full ${DATA_TEXT}`}
          />
        </span>
        <span
          ref={scale}
          data-text="1.00×"
          className={`text-[0.6875rem] tracking-[0.24em] text-fg/45 tabular-nums transition-colors ${EASE} group-data-held:text-accent ${DATA_TEXT}`}
        />
      </span>
    </button>
  );
}
