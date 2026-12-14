import type { CSSProperties } from "react";
import { TIME } from "@/config/time";

// A section's name in its scene: big, centred, drawn in outline in the
// page's ink at 0.65, fading out from its letters' middle to their foot
// (48–82% of the line). The stroke runs under a fill of the page's ground,
// so only its outer half shows: no lines where the font's shapes overlap.
export const NAME =
  "leading-none font-[500] tracking-[-0.02em] text-bg uppercase [-webkit-text-stroke:3px_var(--fg)] [paint-order:stroke_fill] [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.65)_48%,transparent_82%)]";

// Under the header's mark, under the scene (the watch passes in front of
// it), every section's at Time's place and size: 32svh, or as big as keeps
// its letters' foot (0.823em down, measured) over Time's title's top (its
// two rows, 0.88 each, centred; a row 0.38 of 100vw - 5rem over its ems),
// or as fits the word (--name-em wide) in 90vw.
export const NAME_PLACE =
  "section-name absolute inset-x-0 top-28 text-center text-[length:min(32svh,calc((50svh-0.88*0.38*(100vw-5rem)/var(--title-em)-7rem)/0.823),calc(90vw/var(--name-em)))]";

// Each name's width in ems, measured.
const NAME_EM = {
  time: 2.361,
  movement: 5.757,
  bracelet: 4.831,
  finishes: 4.36,
  specs: 3.023,
};
export const nameStyle = (section: keyof typeof NAME_EM) =>
  ({
    "--title-em": TIME.titleEm,
    "--name-em": NAME_EM[section],
  }) as CSSProperties;
// Without the scene, over the section's stacked text, at most as wide as
// its column (100vw less 5rem of padding).
export const NAME_STACK =
  "mb-8 text-center text-[length:min(clamp(4rem,10vw,8rem),calc((100vw-5rem)/var(--name-em)))]";
