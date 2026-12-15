"use client";

import {
  type AnimationPlaybackControls,
  animate,
  motion,
  useReducedMotion,
} from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { FINISHES } from "@/config/finishes";
import content from "@/content/finishes.json";
import { useFinish } from "@/lib/finish-store";
import { DATA_TEXT } from "./data-text";

const EASE = [0.16, 1, 0.3, 1] as const;
const DURATION = 0.6;
const RISE = 0.08;

type Shown = { key: string; word: string };

// A Reserve button's label: its first word, then its own rest ("yours", or
// none) until a finish is chosen, then the finish's ("Reserve Gold"). A
// change eases the button from the last word's width to the new one's
// while the word rises in from under its mask, the last one leaving over
// the top. Read whole by assistive tech.
export function ReserveLabel({ own }: { own: string }) {
  const finish = useFinish();
  const label = finish
    ? content.features[FINISHES.strips.order.indexOf(finish)].reserve
    : own;
  const [lead] = own.split(" ");
  const word = label.slice(lead.length);
  const key = finish ?? "own";
  const still = useReducedMotion();
  const transition = { duration: still ? 0 : DURATION, ease: EASE };

  // The word shown and the one leaving, kept from the last render; the
  // first word in place, the ones after rising in.
  const [shown, setShown] = useState<Shown>({ key, word });
  const [gone, setGone] = useState<Shown | null>(null);
  const [moved, setMoved] = useState(false);
  if (shown.key !== key) {
    setShown({ key, word });
    setGone(shown.word ? shown : null);
    setMoved(true);
  }

  // From the width shown (mid-change, as it is) to the new word's; back to
  // the word's own once there.
  const mask = useRef<HTMLSpanElement>(null);
  const running = useRef<AnimationPlaybackControls>(null);
  useLayoutEffect(() => {
    const el = mask.current;
    if (!el || !moved) return;
    const width = (part: string) =>
      el.querySelector<HTMLElement>(part)?.offsetWidth ?? 0;
    const start = el.style.width ? el.offsetWidth : width("[data-gone]");
    el.style.width = `${start}px`;
    const run = animate(
      el,
      { width: [start, width("[data-word]")] },
      { duration: still ? 0 : DURATION, ease: EASE },
    );
    running.current = run;
    run.then(() => {
      if (running.current === run) el.style.width = "";
    });
  }, [key, moved, still]);

  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden data-text={lead} className={DATA_TEXT}>
        {(shown.word || gone) && (
          <span
            ref={mask}
            className="reserve-word relative -my-[0.2em] inline-block overflow-clip py-[0.2em] whitespace-pre"
          >
            {shown.word && (
              <motion.span
                key={shown.key}
                data-word
                initial={moved ? { y: "140%" } : false}
                animate={{ y: 0 }}
                transition={{ ...transition, delay: still ? 0 : RISE }}
                data-text={shown.word}
                className={`inline-block ${DATA_TEXT}`}
              />
            )}
            {gone && (
              <motion.span
                key={`out-${gone.key}`}
                data-gone
                animate={{ y: "-140%" }}
                transition={transition}
                onAnimationComplete={() => setGone(null)}
                data-text={gone.word}
                className={`absolute top-[0.2em] left-0 ${DATA_TEXT}`}
              />
            )}
          </span>
        )}
      </span>
    </>
  );
}
