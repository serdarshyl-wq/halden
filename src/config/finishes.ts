// Finishes section: the watch as the Bracelet's closing left it, split into
// three vertical strips, a finish in each. Positions and durations in
// screens of the section's pinned scroll unless given in seconds.

const SPLIT = 1.9;

export const FINISHES = {
  // Pinned scroll, in viewport heights: the entry, then the comparison.
  length: SPLIT + 3,

  // The Bracelet's closing (held pinned under this section's first screen)
  // leaves: its words out to either side.
  exit: { at: 0.05, length: 0.35, shift: 6, ease: "power2.in" },

  // For the title the camera pulls back from the closing's front to
  // `distance` mm; its near plane out to `near` of the distance, or the
  // dial's print fights the dial for depth.
  camera: { at: 0.15, length: 1, distance: 600, near: 0.5, ease: "sine.inOut" },

  // Compared, the watch comes in as the strips form, its dial `dial` of
  // the screen's height. The case and its lugs (their nearer front drawn
  // `front` times larger) keep `clear` px under the header and over the
  // hint; the edges reach `over` px past them.
  compare: { dial: 0.6, front: 1.02, clear: 12, over: 24 },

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

  // While the strips are up the watch sways ±`angle` degrees about its
  // twelve–six axis, there and back once in `period` s, on its own clock.
  sway: { angle: 8, period: 10 },
} as const;
