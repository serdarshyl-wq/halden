// Specs section: the watch drawn as a technical sheet, in its own finish.
// From the Finishes closing's front the camera goes orthographic, then the
// watch turns through three views about its twelve–six axis, each with its
// dimensions and list; last, the reservation. Positions and durations in
// screens of the section's pinned scroll unless given in seconds.

const VIEWS = 2.4;
const VIEW = 1.2;
const TURN = 0.45;
const RESERVE = VIEWS + 3 * VIEW - TURN;

export const SPECS = {
  // Pinned scroll, in viewport heights: the intro, the three views, the
  // reservation.
  length: RESERVE + 1.4,

  // The Finishes closing (held pinned under this section's first screen)
  // leaves: its lines out to either side, its stats down.
  exit: { at: 0.05, length: 0.35, shift: 6, ease: "power2.in" },

  // The field narrows to `fov` degrees as the camera pulls back, the case
  // as large on screen throughout: orthographic, near enough. Near and far
  // `depth` mm either side of the watch.
  ortho: { at: 0.1, length: 1.1, fov: 0.4, depth: 100, ease: "sine.inOut" },

  // Flat and seen square on, each polished centre link mirrors a single
  // direction: their environment turns to this one (degrees, as the
  // closing's `light`) as the camera goes orthographic, back as it leaves.
  light: { tilt: 0, turn: 90 },

  // Under the header the page's ground, then a fade over `fade` px: the
  // bracelet melts into the page there.
  veil: { fade: 140 },

  // The sheet's crosses: one (`arm` px each way, 1 px) on each node of
  // an unseen grid `pitch` px apart at `width` px wide (scaling with the
  // screen), symmetric about its centre, `opacity` of the text colour.
  // None under the title, a list or the title block while shown (`clear`
  // px round them): they go and come back over `fade` s. In over
  // `length` from `at`.
  crosses: {
    at: 0.3,
    length: 0.8,
    pitch: 240,
    width: 1920,
    arm: 5,
    opacity: 0.18,
    clear: 16,
    fade: 0.4,
  },

  // The title beat either side of the case, in from `at`, lit by `lit`;
  // it leaves outwards (`shift` vw) at `out`, over `leave`.
  title: { at: 0.5, lit: 1.2, out: 1.6, leave: 0.35, shift: 6, gap: 0.03 },

  // Then the sheet: the case's diameter `size` of the canvas height, its
  // centre `y` of it down. Phones (the phone layout): `size` of its width, at
  // most `tall` of its height (as at 390 × 844, so shorter screens keep the
  // figures off the counter), the watch up between the counter and the
  // list at the foot.
  sheet: {
    at: 1.6,
    length: 0.8,
    size: 0.45,
    y: 0.03,
    ease: "sine.inOut",
    phone: { size: 0.55, tall: 0.254, y: -0.22 },
  },

  // FRONT, SIDE, BACK from `at`, `step` apart: each held, then the turn to
  // the next over its last `turn`. The watch turned `angle` degrees about
  // its twelve–six axis: SIDE with the crown away, BACK on its back.
  views: {
    at: VIEWS,
    step: VIEW,
    turn: TURN,
    ease: "sine.inOut",
    angle: [0, -90, -180],
  },

  // The reservation, from `at` as BACK's lines and list go: the watch
  // turns on to its front (`angle`) over `length` as the camera goes back to
  // perspective (the bracelet round again), its case's diameter `size` of
  // the canvas height, `x` of its width left. The closing rises in over
  // the title block from `rise`, lit by `lit`; from `block` the block
  // comes in on its own clock, a row at a time. The Reserve buttons scroll
  // to the section's end at the links' pace (config/scroll). Sent, the form
  // waits `pending` s; then a light passes over the watch in `sweep` s.
  // Phones: the watch centred in the room between the closing under the
  // header and the block at the foot, as large as fills it: the whole
  // watch, bracelet round, stands `reach` of its case's diameter tall
  // (measured).
  reserve: {
    at: RESERVE,
    length: 0.9,
    angle: -360,
    ease: "sine.inOut",
    size: 0.5,
    x: -0.18,
    rise: 0.55,
    lit: 1.1,
    block: 0.8,
    pending: 1.2,
    sweep: 2,
    // Phones: the canvas's pixel ratio there, at most (the watch sits small).
    phone: { reach: 1.8, dpr: 2.5 },
  },

  // On a view, its dimensions draw in turn (s): the extension lines out of
  // the watch, then the dimension line end to end; erased in `erase`.
  // `gap` px off the watch, `over` px past the line, ticks `tick` px
  // either side of it, the figure `lift` px over it.
  draw: {
    duration: 0.6,
    stagger: 0.3,
    erase: 0.3,
    gap: 6,
    over: 8,
    tick: 5,
    lift: 4,
  },

  // The view's list, a row at a time (s).
  rows: { duration: 0.45, stagger: 0.07 },

  // Each view's centre lines through the watch: across the screen (the
  // watch's `across` axis: x for FRONT and BACK, the dial's normal y for
  // SIDE) and along the twelve–six axis, `by` and `along` mm each way
  // from `centre` (watch frame, mm), a little past the watch. Dash-dot
  // (`dash` px), `opacity` of the text colour; drawn out from the centre
  // over `duration` s as the view comes in, erased with its dimensions.
  axes: {
    centre: [0, 4.9, 0],
    reach: [
      { across: 0, by: 26, along: 26 },
      { across: 1, by: 11, along: 26 },
      { across: 0, by: 26, along: 26 },
    ],
    dash: "14 4 2 4",
    opacity: 0.15,
    duration: 0.6,
  },

  // Dimensions in the watch frame (mm; x to three o'clock, y up the dial's
  // normal, z to six o'clock), on the model notes' points, the bracelet
  // laid flat: measured between `from` and `to`, the line drawn where
  // `axis` is `level`; its figure over it, or `aside` past its end.
  dimensions: {
    // FRONT: the case's flanks; the lugs' tips; their inner faces.
    case: { from: [-19.5, 4.1, 0], to: [19.5, 4.1, 0], axis: 2, level: -30 },
    lugs: {
      from: [-12.45, 2.9, -22],
      to: [-12.45, 2.9, 22],
      axis: 0,
      level: -28,
    },
    between: { from: [-10, 2.9, 22], to: [10, 2.9, 22], axis: 2, level: 30 },
    // SIDE: the case back's face to the crystal's crown; the band across.
    thickness: { from: [0, 0, -18.05], to: [0, 9.8, 0], axis: 2, level: -30 },
    bracelet: {
      from: [-9, 1.25, 30],
      to: [-9, 3.85, 30],
      axis: 2,
      level: 30,
      aside: true,
    },
    // BACK: the window's opening; the calibre's plate.
    window: {
      from: [-14.85, 0.3, 0],
      to: [14.85, 0.3, 0],
      axis: 2,
      level: -30,
    },
    calibre: { from: [-15, 4.3, 0], to: [15, 4.3, 0], axis: 2, level: 30 },
  },
} as const;

export type DimensionKey = keyof typeof SPECS.dimensions;
