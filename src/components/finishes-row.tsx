import { Fragment, type KeyboardEvent } from "react";
import { FINISHES } from "@/config/finishes";
import content from "@/content/finishes.json";
import { setFinish, useFinish } from "@/lib/finish-store";

export const DOT = {
  Graphite: "bg-[#3d3d42]",
  Steel: "bg-[#b3b7bd]",
  Gold: "bg-[#c8a96a]",
};

// The chosen one in the accent, a rule drawn in under it; the others
// muted until hovered. The hit area reaches past the text, not the layout.
const NAME =
  "pointer-events-auto relative -mx-1.5 -my-2.5 flex cursor-pointer items-center px-1.5 py-2.5 transition-colors duration-300 aria-checked:text-accent-text not-aria-checked:text-fg-muted not-aria-checked:hover:text-fg focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-accent-text after:absolute after:right-[calc(0.375rem+0.2em)] after:bottom-[calc(0.625rem-0.5em)] after:left-[calc(0.375rem+1rem)] after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-[cubic-bezier(0.16,1,0.3,1)] aria-checked:after:scale-x-100 motion-reduce:transition-none motion-reduce:after:transition-none";

const STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

// Arrows move along a row of finishes; Enter or Space chooses.
export function roveFinishes(event: KeyboardEvent<HTMLDivElement>) {
  const step = STEP[event.key];
  if (!step) return;
  event.preventDefault();
  const names = [...event.currentTarget.querySelectorAll("button")];
  const at = names.indexOf(document.activeElement as HTMLButtonElement);
  names[(at + step + names.length) % names.length].focus();
}

// The finishes under the watch once one is chosen: a radio group, each
// name with its finish's dot; in the scene, shown by its timeline, stacked
// (data-stack) where the line would not fit.
export function FinishesRow({
  scene,
  className,
}: {
  scene: boolean;
  className?: string;
}) {
  const chosen = useFinish();
  const focusable = chosen ?? FINISHES.strips.order[0];

  return (
    <div data-row className={className}>
      <div
        role="radiogroup"
        aria-label="Finish"
        onKeyDown={roveFinishes}
        className={`group -mr-[0.2em] flex items-center font-mono text-[0.9375rem] leading-none font-[500] tracking-[0.2em] whitespace-nowrap uppercase data-stack:flex-col data-stack:items-end data-stack:gap-5 ${scene ? "opacity-0" : ""}`}
      >
        {FINISHES.strips.order.map((name, i) => (
          <Fragment key={name}>
            {i > 0 && (
              <span
                aria-hidden
                className="mx-4 text-fg-muted group-data-stack:hidden"
              >
                ·
              </span>
            )}
            <button
              type="button"
              role="radio"
              aria-checked={chosen === name}
              tabIndex={focusable === name ? 0 : -1}
              aria-label={content.features[i].title}
              aria-describedby={`finish-row-${i}`}
              onClick={() => setFinish(name)}
              className={NAME}
            >
              <span
                aria-hidden
                className={`mr-2.5 size-1.5 rounded-full ${DOT[name]}`}
              />
              {content.features[i].title}{" "}
              <span id={`finish-row-${i}`} className="sr-only">
                {content.features[i].line}
              </span>
            </button>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
