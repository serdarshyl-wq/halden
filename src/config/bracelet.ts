// Bracelet section: the camera comes down on to the bracelet, laid flat, and
// travels along it from the case to the clasp. Positions and durations are
// in screens of the section's pinned scroll; places in the watch frame (mm:
// x towards three, y off the dial, z towards six; the twelve side, with
// the clasp, runs towards −z).

type Vec = readonly [number, number, number];
export type FlyKey = {
  at: number;
  aim: Vec;
  from: Vec;
  distance: number;
  up: Vec;
  fov: number;
};

// The camera's way down, then along (the long bracelet's scroll, in
// screens: one value).
const FLY = { at: 0.5, length: 2.6 };
const TRAVEL = { at: FLY.at + FLY.length + 0.3, length: 8.5 };
const ARRIVE = { at: TRAVEL.at + TRAVEL.length - 0.6, length: 1.1 };
const CLOSE = { at: ARRIVE.at + ARRIVE.length + 0.3, length: 3.2 };

export const BRACELET = {
  // Pinned scroll, in viewport heights. After it the stage stays pinned
  // `hold` screens more, under the Finishes section, while its closing
  // leaves.
  length: CLOSE.at + CLOSE.length + 1,
  hold: 1,

  // Movement's closing (held pinned under this section's first screen)
  // leaves: its halves out to either side, its stats sinking.
  exit: { at: 0.1, length: 0.35, shift: 6, ease: "power2.in" },

  // The way down (`fly`, 0–1 over its screens): the watch rolls over on to
  // its dial about its twelve–six axis, by the crown, then the camera comes
  // down behind the twelve lug on to the bracelet. Shares of the way: the
  // finish goes from Graphite to Gold (`gold`) while the back or the side
  // faces the camera; the bracelet opens flat; the back's shadow goes as the
  // case turns side on, the bracelet's comes in on the ground as the dial
  // faces up; fog comes in as the camera lands.
  fly: {
    ...FLY,
    ease: "sine.inOut",
    gold: [0.08, 0.32],
    flat: [0.2, 0.55],
    backShadow: [0, 0.18],
    shadow: [0.55, 0.95],
    land: [0.75, 1],
    // The calibre stops being drawn once the back is out of sight; the
    // crystal's reflection goes by `glass` (from above, the dawn's bright
    // horizon would lie across the dial).
    still: 0.3,
    glass: 0.3,
    // The long bracelet swaps in at `swap` of the way down, the real
    // one's tail (past where the two tapers part) out of the frame on any
    // desktop screen, 4:3 to 21:9 (out over 0.666–0.694 at 4:3).
    swap: 0.68,
  },

  // Keys of the way down, `at` a share of it, between Movement's back shot
  // (first) and the camera on the bracelet (last), both filled in as they
  // stand. Each as Movement's path keys: the camera aims at `aim` from the
  // direction `from`, `distance` mm off, `up` up the screen, with a vertical
  // field of view of `fov` degrees.
  // prettier-ignore
  keys: [
    // Side on, the crown towards the camera.
    { at: 0.3, aim: [0, 4.9, 0], from: [1, -0.1, 0.12], distance: 330, up: [0, 0, -1], fov: 16 },
    // Over the dial, the bracelet flat either side.
    { at: 0.58, aim: [0, 3, -12], from: [0.1, 1, 0.3], distance: 300, up: [0, 0, -1], fov: 20 },
    // Closer over the case, the twelve side's far end out of the frame.
    { at: 0.68, aim: [0, 3, -8], from: [0, 1, 0.35], distance: 150, up: [0, 0, -1], fov: 20 },
    // Low behind the case, the bracelet ahead.
    { at: 0.82, aim: [0, 3, -48], from: [0, 0.55, 0.84], distance: 90, up: [0, 0.84, -0.55], fov: 34 },
  ] as FlyKey[],

  // On the bracelet: the eye `height` mm over its top, looking `pitch`
  // degrees down (the horizon about a third down the screen), `fov`
  // degrees; its aim `ahead` mm along its view. It travels from over
  // link `from` to over link `to` (numbers on the long bracelet, 1–67; on
  // the real one, as far along), a slight sway either side (`sway` mm) and
  // roll (`roll` degrees), `waves` times over the way.
  camera: {
    height: 5,
    pitch: 11,
    fov: 52,
    ahead: 30,
    from: 0.5,
    to: 59.5,
    sway: 0.35,
    roll: 0.6,
    waves: 1.5,
    // Near and far planes (mm) while the camera is down.
    near: 0.3,
    far: 600,
  },
  travel: TRAVEL,

  // At the clasp the camera slows, rises a little and looks down on the
  // H emblem, centred: `pitch` degrees down, `distance` mm off.
  arrive: { ...ARRIVE, pitch: 34, distance: 36, fov: 46, ease: "power2.inOut" },

  // The closing (`close`, 0–1 over its screens, linear): over the clasp
  // the long bracelet gives way to the real one, the two clasps being the
  // same; as the bracelet closes into its loop (`wrap`) the camera, held
  // to the clasp, turns to its side (`side`, from the crown), where the
  // six side's end comes in to it; then it turns and pulls back to the
  // watch's front, centred (`open`, to `front`). Shares of it: the fog goes
  // (`land`), the contact shadow goes (`shadow`) before the bracelet
  // lifts; the closing's lead is in from `lead[0]`, as the closing bracelet
  // clears the lower right, and out at `lead[1]` as the camera turns to
  // the front, before the bracelet comes back there; the rest either
  // side of the case rises in, dim, from `lines`; the watch then holds
  // for the next section.
  // Past `sweep.at` of it, a light passes over the watch once, on its own
  // clock (`length` s, eased in and out; again if scrolled back over
  // `at`): a band `width` mm high, at `strength`, from `from` mm over the
  // dial's centre to as far under it, surfaces facing up catching it up
  // to `facing` mm early. The words are full with it at `words` (shares
  // of it, "light." as it crosses the dial's centre, half way).
  // Seen from the front, the road's light would leave the polished centre
  // links and the ends' centres dark: over `open` theirs turns to `light`
  // (`tilt`, `turn` in degrees, as `env`'s), at `gain` of its intensity.
  // prettier-ignore
  close: {
    ...CLOSE,
    side: { from: [1, -0.25, 0], distance: 80, up: [0, 1, 0], fov: 40 },
    front: { aim: [0, 4, 0], from: [0, 1, 0], distance: 380, up: [0, 0, -1], fov: 16 },
    land: [0, 0.1],
    shadow: [0, 0.06],
    wrap: [0.06, 0.55],
    open: [0.58, 0.94],
    lead: [0.36, 0.62],
    lines: 0.84,
    sweep: { at: 0.9, length: 1.5, width: 2, strength: 1.2, from: 40, facing: 10, words: [0.2, 0.32, 0.42, 0.5] },
    light: { centre: { tilt: 180, turn: 0, gain: 0.75 }, ends: { tilt: -30, turn: 90, gain: 0.75 } },
  },

  // The far bracelet melts into the page (mm from the eye).
  fog: { near: 26, far: 78 },

  // Light on the gold: the environment at `intensity`, tilted and turned
  // (degrees) as Movement's, turning `flow` degrees more over the way so
  // the reflections run along the links; the polished centre links' tilted
  // `mirror` degrees more, on to the bright floor of their map.
  env: { intensity: 1.15, tilt: -30, turn: 70, flow: 40, mirror: 90 },

  // On the long bracelet, only its links from `behind` mm behind the eye
  // to `beyond` mm ahead (past the fog) are drawn.
  cull: { behind: 4, beyond: 90 },

  // Contact shadow on the ground under the flat bracelet.
  shadow: { opacity: 0.55, size: 1024, blur: 5, pad: 8 },

  // The title in the scene, word by word on the ground beside the
  // bracelet, read from the camera: Chillax 500 caps, `size` mm, drawn
  // `stretch` times longer along the way (as road markings). Left, right,
  // left, right, each from `gap` mm off the bracelet's edge outwards, in
  // two rows, the first further on, at links of the long bracelet (number,
  // 1–67; on the real one, the link as far along), `lift` mm over the
  // ground: read at mid distance as the camera lands, gone out of the
  // sides as it sets off, before the intro's halves. Each comes in once the
  // camera is down: whole from `near` mm ahead of the eye, gone `fade` mm
  // further.
  words: {
    reveal: { near: 60, fade: 12 },
    size: 3,
    stretch: 4.2,
    links: [27.5, 27.5, 21.5, 21.5],
    gap: 0.3,
    lift: 0.03,
    color: "#0e0c0a",
  },

  // The features' stops, after the words, in the content's order: the
  // link the camera stops over. Along the way, by share of it: the words
  // take `title`; the camera slows at each stop over `dwell`, drifting
  // `drift` links. Each caption comes in `enter` screens before its stop
  // and leaves as it ends; one at a time, right then left.
  stops: {
    list: [{ link: 40 }, { link: 46 }, { link: 58 }, { link: 52 }],
    title: 0.3,
    dwell: 0.1,
    drift: 1.5,
    enter: 0.35,
  },

  // The label as the camera comes down (shares of the way down), gone as
  // it starts along. The intro's halves, either side of the screen, once
  // the title on the ground has been read (screens), gone `gap` before the
  // first stop's caption.
  intro: {
    at: 0.5,
    lit: 0.85,
    out: TRAVEL.at - 0.15,
    halves: { at: 4.7, lit: 5.0, gap: 0.3 },
  },

  // Phones (the phone layout): the ground beside the bracelet is out of their
  // frame, so the title reads on screen with the label, on the paper over
  // the horizon: in as the camera lands (shares of the way down), gone
  // before the intro (screens). The stops' last caption leaves `leave`
  // screens before its stop ends, gone as the clasp rises into it.
  phone: {
    intro: { at: 0.85, lit: 1, out: 4.35 },
    leave: 0.15,
    front: { distance: 560, y: -0.1 },
  },
} as const;
