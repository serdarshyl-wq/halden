import type { ReactNode } from "react";
import { META } from "./meta";

// Feature text in three voices, one step apart: the title, the line (lit
// word by word as its beat plays), the meta.
const GAP = "mt-14";

// In a scene: a column left of the watch, its title in the top-left and
// the text centred on the page's height. Without one, stacked.
export const FEATURE_PLACE = {
  scene: {
    block:
      "absolute inset-y-0 left-[8vw] flex w-[min(40rem,38vw)] flex-col justify-center",
    title: "absolute top-[15svh]",
  },
  stack: { block: "mx-auto w-full max-w-[46ch]", title: "" },
};

// In a scene, meta lines that would not fit on one line stack (read from
// the layout when a section's timeline is built).
export function fitMeta(root: ParentNode) {
  for (const list of root.querySelectorAll<HTMLElement>("[data-meta-list]")) {
    list.removeAttribute("data-stack");
    list.toggleAttribute("data-stack", list.scrollWidth > list.clientWidth);
  }
}

export type FeatureCopy = { title: string; line: string; meta: string[] };

// A feature's block. In a scene its title sits at `place.title`; the meta
// stacks (data-stack, set from the layout) when it would not fit a line.
// From `metaBreak` on, a meta item starts a line of its own (and every item
// below 1600px).
export function Feature({
  feature,
  place,
  scene,
  metaBreak,
  children,
}: {
  feature: FeatureCopy;
  place: { block: string; title: string };
  scene: boolean;
  metaBreak?: number;
  children?: ReactNode;
}) {
  const breaks = metaBreak !== undefined;
  return (
    <div className={`feature-block ${place.block}`}>
      <h3
        data-lines
        className={`feature-title w-fit text-[clamp(4rem,6.25vw,7.5rem)] leading-[0.92] font-[500] tracking-[-0.02em] whitespace-nowrap uppercase ${place.title}`}
      >
        {feature.title}
      </h3>
      <p
        data-lines
        data-words
        className={`feature-line ${GAP} max-w-[22ch] text-[clamp(2rem,2.3vw,2.75rem)] leading-[1.25] font-[350] tracking-[-0.01em]`}
      >
        {feature.line}
      </p>
      <ul
        data-meta-list
        data-stack={scene ? undefined : ""}
        className={`feature-meta group ${GAP} flex whitespace-nowrap data-stack:flex-col data-stack:gap-2 ${breaks ? "flex-wrap gap-y-2 max-[100rem]:flex-col" : ""} ${META}`}
      >
        {feature.meta.map((item, i) => (
          <li
            key={item}
            data-meta
            className={`not-first:before:mx-3 not-first:before:content-['·'] group-data-stack:before:hidden ${breaks ? "max-[100rem]:before:hidden" : ""} ${i === metaBreak ? "basis-full before:hidden max-[100rem]:basis-auto" : ""}`}
          >
            {item}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
