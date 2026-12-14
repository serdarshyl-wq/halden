// Finishes section: the watch as the Bracelet's closing left it, split into
// three vertical strips, a finish in each. Positions and durations in
// screens of the section's pinned scroll unless given in seconds.

const SPLIT = 1.9;
const CLOSE = SPLIT + 3;

export const FINISHES = {
  // Pinned scroll, in viewport heights: the entry, the comparison, then
  // the closing. After it the stage stays pinned `hold` screens more,
  // under the Specs section, while its closing leaves.
  length: CLOSE + 2.2,
  hold: 1,

  // The Bracelet's closing (held pinned under this section's first screen)
  // leaves: its words out to either side.
  exit: { at: 0.05, length: 0.35, shift: 6, ease: "power2.in" },

  // For the title the camera pulls back from the closing's front to
  // `distance` mm; its near plane out to `near` of the distance, or the
  // dial's print fights the dial for depth.
  camera: { at: 0.15, length: 1, distance: 600, near: 0.5, ease: "sine.inOut" },

  // As it pulls back the dawn light's colour goes, the light as bright and
  // its contrast about `mid` up to `contrast`; each finish keeps `warm` of
  // the dawn's colour (Gold's own). So the finishes read apart, and lit.
  light: {
    contrast: 1.2,
    mid: 0.3,
    warm: { Graphite: 0, Steel: 0, Gold: 1 },
  },

  // Compared, the watch comes in as the strips form, its dial `dial` of
  // the screen's height. The case and its lugs (their nearer front drawn
  // `front` times larger) keep `clear` px under the header and over the
  // hint; the edges reach `over` px past them.
  // On tablets on their side the dial is `dial` of a 16:9 screen as wide
  // (the desktop's) when that is less, so the names fit beside it.
  compare: { dial: 0.6, front: 1.02, clear: 12, over: 24, wide: 16 / 9 },

  // The title beat: the label, the title either side of the case (`gap`
  // of the page's width off it), the intro's halves under it; in from
  // `at`, lit by `lit`.
  title: { at: 0.55, lit: 1.3, gap: 0.03 },

  // Past `at` two lines come down over `length` s, on their own clock
  // (back up if scrolled back over it), each strip's finish coming in
  // behind them as the watch comes in; the title leaves as they start,
  // `leave` vw outwards.
  split: { at: SPLIT, length: 1.2, ease: "power2.inOut", leave: 3 },

  // The strips, left to right, as shares of the case's width: even, or
  // the one under the pointer at `wide`, the others halving the rest;
  // eased over `duration` s, "yours" rolling to its finish's name with it.
  strips: {
    order: ["Graphite", "Steel", "Gold"],
    wide: 0.5,
    duration: 0.7,
    ease: "power3.out",
  },

  // Once the strips are up, "Make it yours" either side of the case, as
  // big as the title or as fits its longest word (`edge` of the page's
  // width kept off the sides); its halves rise in over `rise` s, `stagger`
  // apart.
  pick: { edge: 0.04, rise: 0.8, stagger: 0.08 },

  // A strip clicked: its lines out to the page's edges over `spread` s, its
  // finish over the whole watch, then one watch; the page's theme turns
  // with them (`themes`: 0 ink, 1 paper). Then a light passes over it in
  // `sweep` s. Its name takes a full stop; under it, if `line`, the
  // finish's line; under the watch the row of finishes. Unchosen at `auto`
  // (screens), `default` is chosen. A name in the row turns the watch once
  // over `turn` s, its finish, the theme, the name and the line changing.
  choice: {
    spread: 0.9,
    ease: "power2.inOut",
    themes: { Graphite: 0, Steel: 1, Gold: 1 },
    sweep: 2,
    line: true,
    default: "Graphite",
    auto: SPLIT + 2.6,
    turn: { duration: 1.6, ease: "power2.inOut" },
  },

  // Chosen, the closing: from `at` the sentence, its line and the row
  // leave outwards over `leave`, as the title did, and the watch goes
  // back to the title's size, still, over `length`. Then the stats come in
  // along the foot (`stats` after `at`, `step` apart, counting over
  // `count`), and the closing's lines either side of the case (in at
  // `rise`, lit by `lit`). Its last frame is the next section's first.
  close: {
    at: CLOSE,
    leave: 0.35,
    length: 1,
    ease: "sine.inOut",
    stats: 0.85,
    step: 0.12,
    count: 0.5,
    rise: 1.15,
    lit: 1.7,
  },

  // While the strips are up the watch sways ±`angle` degrees about its
  // twelve–six axis, there and back once in `period` s, on its own clock.
  sway: { angle: 8, period: 10 },
} as const;
