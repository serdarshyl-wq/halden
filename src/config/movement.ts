import { type Shot, TIME, TURN_AT } from "./time";

// Movement section: the turn onto the back and the beats after it. Positions
// and durations are in screens of the section's pinned scroll.

// Time's turn ends at full speed (power1.in: twice its mean); this one starts
// at that speed and eases out (power2.out: three times its mean).
const TURN_IN = (1 - TURN_AT) * TIME.length;
const TURN = (3 * (180 - TIME.turn) * TURN_IN) / (2 * TIME.turn);

type Vec = readonly [number, number, number];
export type PathKey = {
  at: number;
  aim: Vec;
  from: Vec;
  distance: number;
  up?: Vec;
  x: number;
  y: number;
  tone: readonly [number, number, number, number, number];
};

// The title beat leaves; the camera goes in.
const LEAVE = TURN + 1.5;
const OUT = (TIME.text.out + TIME.text.stagger) * TIME.length;
const PATH = { at: LEAVE + 0.4, length: 12 };

// Along the path (screens from its start): each stop, from the camera's
// arrival to its leaving; and the train's wheels, as the camera reaches
// each.
const STOP = {
  bridges: [2, 3.2],
  barrel: [4, 5.6],
  train: [6.3, 8.6],
  balance: [9.3, 10.8],
} as const;
const WHEEL = {
  barrel: 6.3,
  wheel_center: 6.9,
  wheel_third: 7.5,
  wheel_fourth: 8.1,
  wheel_escape: 8.6,
};

export const MOVEMENT = {
  // Pinned scroll, in viewport heights.
  length: PATH.at + PATH.length + 1.4,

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

  // Phones (the phone layout) keep the watch in the middle, the title above it
  // and the intro below: their own back shot. Along the path the aim lands
  // centred across and `y` down, between a stop's title and its text; the
  // movement fills the screen, behind every zone (`tone`). The counter
  // comes in once the camera is over the movement, clear of the bracelet;
  // the closing rises (`rise` screens before the path's end) as the camera
  // settles on the back, the page over the bracelet with it.
  phone: {
    back: { distance: 1.2, x: 0, y: -0.135 },
    path: { x: 0, y: -0.22, tone: [0, 0, 0, 0, 0] },
    counter: { at: PATH.at + 0.6 },
    closing: { rise: 0.1 },
  },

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

  // The title beat rises in once the turn is done, its title split either
  // side of the case, `gap` (a share of the width) from it. The intro is
  // fully lit by `lit`; its meta rises in then.
  title: { at: TURN + 0.1, lit: TURN + 1, gap: 0.03, leave: LEAVE, out: OUT },

  // The way in. Watch frame, mm: +x towards three (the crown), -z towards
  // twelve, -y out of the back. As the title beat leaves, the lid (case
  // back, its sapphire and screws) lifts `lift` mm off the case and slides
  // `slide` mm towards nine, out of frame, and is left out; it comes back
  // on over the path's last `back` screens. The sapphire (`glass`) shows
  // nothing behind it off the case, so it is left out as soon as the lid
  // lifts.
  lid: {
    parts: ["case_back", "crystal_back", "caseback_screw"],
    glass: "crystal_back",
    at: LEAVE,
    length: 1,
    lift: 4,
    slide: 90,
    back: 1,
    ease: "power2.inOut",
  },

  // One camera path from the back shot through the four stops and back to
  // it, over `length` screens from `at`. At a key, `at` screens in, the
  // camera aims at `aim` from the direction `from`, `distance` mm off, with
  // `up` (default twelve) up the screen; the aim lands `x` / `y` of the
  // canvas right / down of centre. In between it runs one smooth curve
  // through the keys, timed by them. A stop is a pair of keys it drifts
  // between. `tone` is what lies behind the header's left links, its mark,
  // its right links, the counter's corner and the stops' text: 1 paper, 0
  // the movement; each takes the colour that reads over it.
  path: {
    ...PATH,
    // The back shot's tones, either end: the bracelet behind the mark.
    backTone: [1, 0, 1, 1, 1],
    // prettier-ignore
    keys: [
      // Over the movement, all of it still.
      { at: 1, aim: [0, 2.5, 0], from: [0, -1, 0.18], distance: 170, x: 0, y: 0, tone: [1, 0, 1, 1, 1] },
      // The bridges: low over the barrel bridge's band, six to twelve,
      // the case's edge the horizon.
      { at: STOP.bridges[0], aim: [10, 1.9, 6], from: [-0.6, -0.6, 0.5], distance: 75, x: 0.2, y: 0, tone: [1, 1, 0, 0, 1] },
      { at: STOP.bridges[1], aim: [9.5, 1.9, -6], from: [-0.5, -0.6, 0.6], distance: 68, x: 0.2, y: 0, tone: [1, 1, 0, 0, 1] },
      // The barrel: ratchet, crown wheel and click, the crown beyond.
      { at: STOP.barrel[0], aim: [8.5, 1.85, 1.3], from: [-0.65, -0.72, 0.25], distance: 74, x: 0.3, y: 0, tone: [1, 1, 0, 0, 1] },
      { at: STOP.barrel[1], aim: [8.5, 1.85, 1.3], from: [-0.6, -0.75, 0.3], distance: 68, x: 0.3, y: 0, tone: [1, 1, 0, 0, 1] },
      // The train, wheel by wheel: barrel, centre, third, fourth, escape.
      { at: WHEEL.barrel, aim: [5.11, 2.5, 2.53], from: [-0.25, -0.8, 0.55], distance: 66, x: 0.2, y: 0, tone: [1, 0, 0, 0, 0] },
      { at: WHEEL.wheel_center, aim: [0, 2.7, 0], from: [-0.25, -0.8, 0.55], distance: 62, x: 0.2, y: 0, tone: [0, 0, 0, 0, 0] },
      { at: WHEEL.wheel_third, aim: [-3.71, 2.7, -3.93], from: [-0.25, -0.8, 0.55], distance: 60, x: 0.2, y: 0, tone: [0, 0, 0, 0, 0] },
      { at: WHEEL.wheel_fourth, aim: [-6.93, 2.7, -1.15], from: [-0.25, -0.8, 0.55], distance: 58, x: 0.2, y: 0, tone: [0, 0, 0, 0, 0] },
      { at: WHEEL.wheel_escape, aim: [-5.17, 3.1, 1.9], from: [-0.3, -0.8, 0.5], distance: 56, x: 0.2, y: 0, tone: [0, 0, 0, 0, 0] },
      // The balance: low enough to see under the cock.
      { at: STOP.balance[0], aim: [-7.89, 2.9, 6.62], from: [-0.45, -0.75, 0.45], distance: 64, x: 0.2, y: 0, tone: [0, 0, 0, 0, 0] },
      { at: STOP.balance[1], aim: [-7.89, 2.9, 6.62], from: [-0.5, -0.72, 0.45], distance: 60, x: 0.2, y: 0, tone: [0, 0, 0, 0, 0] },
    ] as PathKey[],
  },

  // The stops' text (movement.json `features`, in STOP's order): it rises
  // in `before` screens ahead of the camera's arrival and leaves `after`
  // past its going.
  stops: Object.entries(STOP).map(([name, [from, to]]) => ({ name, from, to })),
  // TRAIN's text waits past the stop's start, until the camera has swung
  // from the paper onto the movement and the ground behind it is dark.
  text: {
    before: 0.35,
    after: 0.15,
    late: { train: 0.4 } as Record<string, number>,
  },

  // The counter, from the lid's lift to the end: WINDING, hours of 72, in
  // steps of the intro's.
  counter: { at: LEAVE + 0.5 },

  // Winding, over the barrel stop: hours 0 → 72, and the ratchet turns
  // `turns` times (shortened: 72 h is 10.3 turns of the barrel, which goes
  // once round in 7 h), forward only. Scrolled back, the click holds it
  // and the crown slips back. The ratchet (64) turns the crown wheel (32);
  // the crown turns `crown` times per crown-wheel turn (the winding
  // pinion's teeth are not in the notes: 1 until known). `direction` is the
  // ratchet's winding sense about its axis.
  wind: {
    from: STOP.barrel[0] - 0.1,
    to: STOP.barrel[1] - 0.2,
    turns: 1.5,
    ratchet: 64,
    crownWheel: 32,
    crown: 1,
    direction: 1,
    // The click rides up a tooth by this angle (rad) and drops off it.
    click: 0.12,
  },

  // The train (model notes): each wheel drives the next one's pinion,
  // wheel / pinion teeth, down to the escape wheel (20 teeth, half a tooth a
  // beat). As the camera reaches a wheel (WHEEL) it wakes, spinning up over
  // `spinUp` s, the train at `rate` times its real speed. The train bridge
  // (its two halves, screws and jewels) lifts `lift` mm through `bridge`.
  train: {
    gears: [
      ["barrel", 84, 12],
      ["wheel_center", 80, 10],
      ["wheel_third", 75, 10],
      ["wheel_fourth", 72, 8],
    ],
    escape: "wheel_escape",
    escapeTeeth: 20,
    wake: WHEEL,
    spinUp: 0.4,
    rate: 4,
    bridge: {
      parts: [
        "train_bridge_a",
        "train_bridge_b",
        "screw_train_bridge",
        "jewel_center",
        "jewel_third",
        "jewel_fourth",
      ],
      lift: 2.5,
      at: [WHEEL.barrel - 0.4, STOP.train[1] + 0.3],
      length: 0.4,
    },
  },

  // The balance (frequency and amplitude from the model): it swings once
  // the back faces the camera `from` of the turn, and dies out over a few
  // swings (`fall` s) as the lid lifts. As the camera reaches it (`beat`,
  // on the path) everything stops; `pause` s later the escape wheel and
  // pallet fork move, the balance gives its first beat and swings up over
  // `rise` s, and the train runs with it, beat by beat. The pallet fork
  // flips `pallet` rad either side (not in the notes) as the balance
  // passes its centre, over `impulse` of a beat.
  balance: {
    from: 0.6,
    beat: STOP.balance[0],
    pause: 0.8,
    rise: 0.25,
    fall: 0.4,
    pallet: 0.12,
    impulse: 0.12,
  },

  // Hold to slow time, shown through the balance stop: held, time eases to
  // `scale` of real over `ease` s; let go, back.
  slow: { scale: 0.08, ease: 0.6 },

  // After the beats the stage stays pinned this many screens, under the
  // Bracelet section, while its closing leaves.
  hold: 1,

  // The closing, as the camera comes back: its lines rise either side of
  // the case `rise` screens before the path's end, the stats `stats` after
  // them, one by one `step` apart, counting over `count`.
  closing: { rise: 0.5, gap: 0.03, stats: 0.3, step: 0.12, count: 0.5 },
} as const;

export const MOVEMENT_TURN = 180 - TIME.turn;

export const BACK_SHOT: Shot = {
  at: "case",
  polar: 0,
  azimuth: 6,
  ...MOVEMENT.back,
};
export const PHONE_BACK_SHOT: Shot = { ...BACK_SHOT, ...MOVEMENT.phone.back };

// How far wound (0–1) the camera's path has it.
export function woundAt(path: number) {
  const { from, to } = MOVEMENT.wind;
  return Math.min(Math.max((path - from) / (to - from), 0), 1);
}
