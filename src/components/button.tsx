import type { ComponentProps, ReactNode } from "react";

// The site's button: a solid pill in the text colour (white, ink on light
// pages) whose right end, on hover or focus, gives way to a round arrow. The whole width never changes: the surface is
// clipped back while the knob grows out of its left side, where the end was. Only clip-path and transforms move (no layout).
// Pending (data-pending), it stays split, the arrow a turning arc.
const ROOT =
  "group/button relative inline-flex h-11 items-center pr-[calc(1.75rem+var(--knob-gap)+var(--knob))] pl-7 font-secondary text-[0.9375rem] leading-none font-[450] tracking-normal text-bg normal-case [--knob-gap:0.375rem] [--knob:2.75rem] rounded-full focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent";
const MOTION =
  "duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";
const SURFACE_COLOR = "bg-fg";

const SURFACE = `absolute inset-0 rounded-full ${SURFACE_COLOR} [clip-path:inset(0_0_0_0_round_9999px)] transition-[clip-path] ${MOTION} group-hover/button:[clip-path:inset(0_calc(var(--knob-gap)+var(--knob))_0_0_round_9999px)] group-focus-visible/button:[clip-path:inset(0_calc(var(--knob-gap)+var(--knob))_0_0_round_9999px)] group-data-pending/button:[clip-path:inset(0_calc(var(--knob-gap)+var(--knob))_0_0_round_9999px)]`;
// Centred on the whole pill at rest, on its own part once split.
const LABEL = `relative translate-x-[calc((var(--knob-gap)+var(--knob))/2)] transition-[translate] ${MOTION} group-hover/button:translate-x-0 group-focus-visible/button:translate-x-0 group-data-pending/button:translate-x-0`;
const KNOB = `absolute inset-y-0 right-0 flex w-(--knob) origin-left scale-0 items-center justify-center rounded-full ${SURFACE_COLOR} transition-[scale] ${MOTION} group-hover/button:scale-100 group-focus-visible/button:scale-100 group-data-pending/button:scale-100`;
const ARROW = "w-3.5 group-data-pending/button:opacity-0";
const ARC =
  "absolute size-4 opacity-0 group-data-pending/button:opacity-100 motion-safe:group-data-pending/button:animate-spin";

function Parts({ children }: { children: ReactNode }) {
  return (
    <>
      <span aria-hidden className={SURFACE} />
      <span className={LABEL}>{children}</span>
      <span aria-hidden className={KNOB}>
        <svg viewBox="0 0 16 10" className={ARROW}>
          <path
            d="M0 5h15M11 1l4 4-4 4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
        </svg>
        <svg viewBox="0 0 16 16" className={ARC}>
          <path
            d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
        </svg>
      </span>
    </>
  );
}

type Props =
  | (ComponentProps<"a"> & { href: string })
  | (ComponentProps<"button"> & { href?: undefined });

// A link when given an href, otherwise a button.
export function Button({ className = "", children, ...props }: Props) {
  const classes = `${ROOT} ${className}`;
  if (props.href !== undefined) {
    return (
      <a {...(props as ComponentProps<"a">)} className={classes}>
        <Parts>{children}</Parts>
      </a>
    );
  }
  return (
    <button
      type="button"
      {...(props as ComponentProps<"button">)}
      className={classes}
    >
      <Parts>{children}</Parts>
    </button>
  );
}
