import { type Shot, TIME, TURN_AT } from "./time";

// Movement section: the turn onto the back and the beats after it. Positions
// and durations are in screens of the section's pinned scroll.

// Time's turn ends at full speed (power1.in: twice its mean); this one starts
// at that speed and eases out (power2.out: three times its mean).
const TURN_IN = (1 - TURN_AT) * TIME.length;
const TURN = (3 * (180 - TIME.turn) * TURN_IN) / (2 * TIME.turn);

// The explode's beats: the title beat leaves, the watch turns side on, the
// pack opens.
const LEAVE = TURN + 1.5;
const SIDE = { at: LEAVE + 0.1, length: 0.8 };
const OPEN = { at: SIDE.at + SIDE.length, length: 3 };

export const MOVEMENT = {
  // Pinned scroll, in viewport heights.
  length: OPEN.at + OPEN.length + 0.3,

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
  title: { at: TURN + 0.1, lit: TURN + 1, gap: 0.03, leave: LEAVE },

  // The explode. Groups from the case outwards: the movement's explode
  // layers in the model's order, then the back's parts (labels:
  // movement.json `layers`). Movement layers keep the model's offsets, their
  // clear gap widened to `gap` mm; each part eases in over `soft` mm.
  // The watch turns side on, back to the left, over `side`; the pack opens
  // over `open`.
  explode: {
    groups: [
      ["kadran_tarafi", "plaka"],
      ["alt_carklar"],
      ["disli_takimi"],
      ["palet"],
      ["masa_koprusu", "masa_taslari"],
      ["denge"],
      ["kopruler"],
      ["taslar"],
      ["kurma"],
      ["vidalar"],
      ["crystal_back"],
      ["case_back"],
      ["caseback_screw"],
    ],
    gap: 20,
    soft: 6,
    side: SIDE,
    open: { ...OPEN, ease: "power1.inOut" },
  },

  // The explode's camera: `angle` degrees off side on towards the back, so
  // every layer shows its face at that one angle, `distance` m from the
  // axis; the case's centre lands `x` of the canvas right of centre. Once
  // the pack's lead is `follow` of the canvas width left of the case, the
  // camera follows it.
  line: { angle: 22, distance: 0.45, x: 0.27, follow: 0.6 },
} as const;

export const MOVEMENT_TURN = 180 - TIME.turn;

export const BACK_SHOT: Shot = {
  at: "case",
  polar: 0,
  azimuth: 6,
  ...MOVEMENT.back,
};
