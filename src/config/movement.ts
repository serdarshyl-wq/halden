import { type Shot, TIME, TURN_AT } from "./time";

// Movement section: the turn onto the back and the beats after it. Positions
// and durations are in screens of the section's pinned scroll.

// Time's turn ends at full speed (power1.in: twice its mean); this one starts
// at that speed and eases out (power2.out: three times its mean).
const TURN_IN = (1 - TURN_AT) * TIME.length;
const TURN = (3 * (180 - TIME.turn) * TURN_IN) / (2 * TIME.turn);

export const MOVEMENT = {
  // Pinned scroll, in viewport heights.
  length: 4,

  // Time's closing sentence, whole by the section's start, is held beside
  // the turning watch; from `at` it slides right and its stats sink, over
  // `length`, gone before the text colour turns.
  exit: { at: 0.6, length: 0.3, shift: 12, ease: "power2.in" },

  // The watch turns on to its back; once the closing has gone the camera
  // comes round to the back shot. Through the middle third of the turn the
  // finish goes from Steel to Graphite and the page from ink to paper; the
  // contact shadow comes in over the last third.
  turn: { end: TURN, ease: "power2.out" },
  view: { ease: "sine.inOut" },

  // The bracelet opens from its round loop this share of the way to flat:
  // just enough for the clasp to clear the case back.
  open: 0.3,

  // The back shot, centred: the case about half the screen's height, the
  // bracelet running off the frame above and below.
  back: { distance: 0.72, x: 0, y: 0 },

  // On paper the back is lit as in Cycles' back shot, whose light rig turns
  // with the watch (export notes 5.4): as the page changes the environment
  // turns `turn` degrees with the watch, tilts `tilt` degrees towards the
  // sky and goes to `intensity` (the back view's own is 0.76). By eye: the
  // gilt wheels and rubies read, the Graphite stays dark.
  env: { intensity: 1.3, turn: 90, tilt: -45 },

  // Contact shadow on the page beyond the dial: the watch's outline seen
  // along its axis, blurred, `opacity` ink, `offset` mm towards six and
  // `gap` mm past the crystal.
  shadow: { opacity: 0.22, size: 96, blur: 4, pad: 12, gap: 2, offset: 3 },

  // The balance swings once the back faces the camera this far.
  balanceFrom: 0.6,

  // The title beat rises in once the turn is done, its title split either
  // side of the case, `gap` (a share of the width) from it. The intro is
  // fully lit by `lit`; its meta rises in then.
  title: { at: TURN + 0.1, lit: TURN + 1, gap: 0.03 },
} as const;

export const MOVEMENT_TURN = 180 - TIME.turn;

export const BACK_SHOT: Shot = {
  at: "case",
  polar: 0,
  azimuth: 6,
  ...MOVEMENT.back,
};
