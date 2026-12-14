// Time section: scroll length, beats, camera shots and timings in one place.
// Beat positions and durations are shares of the section's pinned scroll.

// A camera shot. `at` names a point on the watch (POINTS); the camera sits
// `distance` m from it, `polar` degrees off the dial's normal, towards the
// hour `azimuth` (6 = below the dial). The aim lands `x` / `y` of the canvas
// right / down of its centre.
export type Shot = {
  at: keyof typeof POINTS;
  polar: number;
  azimuth: number;
  distance: number;
  x: number;
  y: number;
};

// Points in the watch's own frame (mm; x towards 3, y off the dial, z
// towards 6), from the GLB: case centre, dial, the power reserve's centre.
export const POINTS = {
  case: [0, 4.9, 0],
  dial: [0, 5.1, 0],
  reserve: [0, 5.44, 7.6],
  // The applied index the dial beat looks at: hour, radius (mm), top (mm).
  index: [10, 13.6, 5.85],
} as const;

// A point by name, in the watch's frame (mm).
export function watchPoint(
  name: keyof typeof POINTS,
): [number, number, number] {
  if (name !== "index") return [...POINTS[name]];
  const [hour, radius, top] = POINTS.index;
  const angle = (hour * Math.PI) / 6;
  return [radius * Math.sin(angle), top, -radius * Math.cos(angle)];
}

export const TIME = {
  // Pinned scroll of the beats, in viewport heights.
  length: 10,

  // The visitor's time under the hand in the hand beat, 24-hour.
  showLocalTime: true,
  localTime: "Where you are",
  // Hours the hand moves forward over the whole section.
  advance: 2,

  // The settle title's widest part ("Leave the"), in em at Chillax 500 and
  // -0.02em tracking: it fills its half beside the watch. Re-measure if the
  // copy or type changes.
  titleEm: 5.085,

  // Leaving the hero, gone as the backdrop starts to darken: over these
  // screens of scroll the title parts (its words slide out of their windows,
  // "without" ahead of the bracelet's swing), the reserve button and edition
  // line fade.
  exit: { title: 0.5, corners: 0.3, ease: "power2.in" },

  // The hero's backdrop (photos, roll, shadow) sinks by `drop` of the camera
  // frame's height and fades to the page colour; the canvas centres on the
  // camera.
  backdrop: { end: 0.1, fade: 0.08, drop: 0.5, ease: "power2.in" },

  // The watch comes from its lifted pose to face the camera at `distance`
  // (m) on its axis, at `scale` of its lifted size.
  settle: { end: 0.12, distance: 1.15, scale: 1, ease: "power2.inOut" },

  // Each beat starts `at`; the camera travels into its shot over `move`.
  beats: [
    { name: "settle", at: 0 },
    { name: "hand", at: 0.24 },
    { name: "dial", at: 0.43 },
    { name: "reserve", at: 0.62 },
    { name: "close", at: 0.81 },
  ],
  move: 0.1,
  moveEase: "sine.inOut",
  // Through each hold the camera keeps drifting closer by this share.
  drift: 0.06,

  shots: {
    settle: { at: "case", polar: 0, azimuth: 6, distance: 1.15, x: 0, y: 0 },
    hand: { at: "dial", polar: 6, azimuth: 6, distance: 0.62, x: 0.2, y: 0 },
    // Low over the dial from beyond 4, looking across it at an index near
    // 10: the dial runs from there to the right of the canvas.
    dial: {
      at: "index",
      polar: 60,
      azimuth: 4,
      distance: 0.26,
      x: 0.08,
      y: 0.04,
    },
    // From below 6, the dial falling away above the gauge.
    reserve: {
      at: "reserve",
      polar: 44,
      azimuth: 6,
      distance: 0.32,
      x: 0.22,
      y: 0.24,
    },
    // To the left: side on at the end, the bracelet's left edge on the
    // page's content edge (8vw; measured, it scales with the width).
    close: {
      at: "case",
      polar: 0,
      azimuth: 6,
      distance: 1.15,
      x: -0.174,
      y: 0,
    },
  } satisfies Record<string, Shot>,
  // Phones (the phone layout): the text and the watch share the screen in halves,
  // so these replace the shots above: the watch low under the settle's and
  // the dial's text, high over the hand's and the reserve's, and at the
  // close between the sentence and the stats. The settle's
  // is eased into from the hero's as the watch settles.
  phone: {
    shots: {
      settle: {
        at: "case",
        polar: 0,
        azimuth: 6,
        distance: 1.35,
        x: 0,
        y: 0.12,
      },
      hand: { at: "dial", polar: 6, azimuth: 6, distance: 1.3, x: 0, y: -0.27 },
      dial: {
        at: "index",
        polar: 60,
        azimuth: 4,
        distance: 0.34,
        x: 0,
        y: 0.09,
      },
      // Nearly face on, from beyond 12 (the bracelet at 6 curves away): any
      // steeper, the dial reads squashed and its crystal shows the sky.
      reserve: {
        at: "reserve",
        polar: -10,
        azimuth: 6,
        distance: 0.76,
        x: 0,
        y: -0.24,
      },
      close: {
        at: "case",
        polar: 0,
        azimuth: 6,
        distance: 1.6,
        x: 0,
        y: -0.115,
      },
    } satisfies Partial<Record<string, Shot>>,
    // A feature's text rises this far into its camera's move (0.6 on wider
    // screens), once the watch has left its half.
    rise: 0.85,
    // As the watch turns, the frame follows its bracelet coming round to the
    // left: the aim ends this share of the width right, the side-on watch
    // centred.
    turnX: 0.307,
  },
  // Along the dial beat the camera glides over the indices to this hour.
  glide: 3,

  // Power reserve, hours left: from `from` to full over the reserve beat.
  reserve: { from: 10, full: 72 },

  // Closing: the watch turns on its vertical axis towards its back. Its
  // sentence follows the case, `gap` of the page width right of it and
  // level with it, at `scale` times its base size. Its first line rises
  // `rise` into the camera's move, the second as the turn passes `second`
  // degrees.
  turn: 90,
  closing: { gap: 0.06, scale: 1.5, rise: 0.85, second: 40 },

  // Text: lines rise into place over `in`, each group `step` after the last,
  // and leave upwards over `out`. The settle beat's rise once the backdrop
  // has gone. A feature's line starts at `dim` and is fully lit by `lit` of
  // its beat; its meta items then rise in over `meta`, `stagger` apart.
  text: {
    in: 0.04,
    step: 0.012,
    out: 0.025,
    stagger: 0.008,
    ease: "power3.out",
    dim: 0.25,
    lit: 0.6,
    meta: 0.02,
  },
  // Stats appear one after another, each counting up over `count`.
  stats: { at: 0.87, step: 0.015, count: 0.03 },

  // After the beats the stage stays pinned this many screens, under the
  // Movement section, while its closing leaves.
  hold: 1,
} as const;

// The closing turn starts as the camera settles into its shot.
export const TURN_AT =
  TIME.beats.find((beat) => beat.name === "close")!.at + TIME.move * 0.6;

// A hero exit's scroll range: `screens` long, ending where the backdrop
// starts to darken (screens past the lift's start).
export function exitRange(screens: number) {
  const darkens = 1 + TIME.length * (TIME.backdrop.end - TIME.backdrop.fade);
  const at = (s: number) => () => `top+=${innerHeight * s} bottom`;
  return { trigger: "#time", start: at(darkens - screens), end: at(darkens) };
}
