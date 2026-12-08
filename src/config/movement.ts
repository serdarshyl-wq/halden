import { type Shot, TIME, TURN_AT } from "./time";

// Movement section: the turn onto the back and the beats after it. Positions
// and durations are in screens of the section's pinned scroll.

// Time's turn ends at full speed (power1.in: twice its mean); this one starts
// at that speed and eases out (power2.out: three times its mean).
const TURN_IN = (1 - TURN_AT) * TIME.length;
const TURN = (3 * (180 - TIME.turn) * TURN_IN) / (2 * TIME.turn);

// Text placement around the back: the title above the watch, or left of it
// with the watch to the right.
export type MovementLayout = "top" | "side";
// The bracelet on the back: opened from its loop into a ring around the case,
// or laid flat, running off the frame above and below.
export type MovementBracelet = "open" | "flat";

export const MOVEMENT = {
  // Pinned scroll, in viewport heights.
  length: 4,

  layout: "top" as MovementLayout,
  bracelet: "open" as MovementBracelet,

  // Time's closing sentence slides right and its stats sink as the section
  // starts.
  exit: { end: 0.3, shift: 12, ease: "power2.in" },

  // The watch turns on to its back while the camera comes round to the back
  // shot. Through the middle third of the turn the finish goes from Steel to
  // Graphite and the page from ink to paper; the contact shadow comes in over
  // the last third.
  turn: { end: TURN, ease: "power2.out" },
  view: { start: 0.1, ease: "sine.inOut" },

  // Bracelet poses: the share of the way from the round loop to flat.
  open: { open: 0.3, flat: 1 } satisfies Record<MovementBracelet, number>,

  // Back shot per layout and bracelet: distance for the bracelet, x / y for
  // the layout (shares of the canvas; see config/time.ts).
  distance: { open: 1.55, flat: 0.75 } satisfies Record<
    MovementBracelet,
    number
  >,
  offset: {
    top: { x: 0, y: 0.05 },
    side: { x: 0.2, y: 0 },
  } satisfies Record<MovementLayout, { x: number; y: number }>,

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

  // The title beat rises in once the turn is done.
  title: { at: TURN + 0.1 },
} as const;

export const MOVEMENT_TURN = 180 - TIME.turn;

// A back shot for the chosen layout and bracelet.
export function backShot(): Shot {
  const { x, y } = MOVEMENT.offset[MOVEMENT.layout];
  return {
    at: "case",
    polar: 0,
    azimuth: 6,
    distance: MOVEMENT.distance[MOVEMENT.bracelet],
    x,
    y,
  };
}
