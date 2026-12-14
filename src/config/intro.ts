// Intro copy, title style and every timing (seconds) and ease in one place.
export const INTRO = {
  labels: {
    progress: "Loading",
    error: "Connection interrupted",
    retry: "Retry",
  },
  hours: 72,
  // The counter moves in steps of this many hours.
  counterStep: 6,

  title: {
    label: "Time without the rush.",
    lead: "Time",
    rest: ["without", "the", "rush."],
    // Counter value at which each of the rest starts to reveal.
    restAt: [24, 48, 72],
    weight: 500,
    tracking: -0.02,
    // Chillax at this weight and tracking, in em: the whole line, "the rush."
    // and "Time without", the first of its two lines on phones (re-measure if
    // either changes). The intro line fills the page between the margins, so
    // its size is that width over lineEm.
    lineEm: 12.45,
    restEm: 5.044,
    firstLineEm: 7.077,
    // Its baseline below the top of a line one em tall (ascent 0.98, descent
    // 0.33).
    baselineEm: 0.825,
    margin: "2.5rem",
    // The hero words are this share of the intro size; the intro size is
    // what renders, so nothing is ever scaled up.
    heroScale: 0.92,
    // The open roll's half width, a share of the photo's width, and the room
    // (em) between the second line and it on a 16:9 desktop (both measured):
    // where the photo is cropped wider (tablets on their side) the title
    // shrinks to keep that room.
    rollHalf: 0.0792,
    rollGap: 0.559,
    // Vertical centres as a share of the hero image height: the intro line,
    // then the hero's "Time" (dark sky, clear of the open lid) and its second
    // line (under the bright horizon band, beside the roll).
    introY: 0.19,
    leadY: 0.2,
    restY: 0.51,
    // The open lid's top edge in the hero, measured as a share of the image
    // height; on phones the title's last baseline sits a foot above it.
    lidY: 0.324,
    // The second line melts towards the mist down to this opacity.
    melt: 0.55,
  },

  // Title move, intro line → hero (seconds), from the fast open: "without"
  // and "the rush." together, then "Time" leadAt later, each in one straight
  // move.
  titleMove: {
    leadAt: 0.6,
    rest: 1.4,
    lead: 1.3,
    ease: "expo.inOut",
    leadEase: "power4.inOut",
    // The edition line fades in once the roll is seated.
    cornerFade: 0.6,
  },

  // Header. The H is drawn under the line at markScale times its header size,
  // and rises into place with the second line (titleMove.rest): it moves on
  // expo.inOut and shrinks early (power3.out), so it clears "without".
  // Once the panels have gone the links drop in from above the page, nearest
  // the H first, each `step` after the one before (seconds).
  header: {
    markScale: 8,
    markEase: "cubic-bezier(0.87, 0, 0.13, 1), cubic-bezier(0.33, 1, 0.68, 1)",
    duration: 1.1,
    step: 0.08,
    ease: "cubic-bezier(0.16, 1, 0.3, 1)",
  },

  edition: "Edition of 300",
  // Centred under the roll, in the mist at the rock's foot; y is a share of
  // the hero image height. Once the roll is seated it rises from below the
  // page over `rise` seconds.
  reserve: {
    label: "Reserve yours",
    href: "#reserve",
    y: 0.8,
    rise: 1.2,
    ease: "cubic-bezier(0.16, 1, 0.3, 1)",
  },

  // The panels part from the horizon in two beats: a slow slit (each side
  // moves this share of the viewport height) while the photo pushes in from
  // zoomFrom to zoomPeak, then a fast open while it pulls back to its frame.
  slit: 0.06,
  zoomFrom: 1.15,
  zoomPeak: 1.25,

  // The scene's set-up after the download, per device set, measured on first
  // visits (touch: a 4× slower CPU): its seconds, and each step's share of
  // them (from the step that ends before it to its own end), counted once
  // the step is done. The models parse while the maps decode; then the
  // studio is built, shaders compiled, a frame drawn.
  prep: {
    seconds: { desktop: 1.35, touch: 2.75 },
    steps: {
      desktop: {
        roll: 0.26,
        maps: 0.15,
        watch: 0.04,
        envs: 0.15,
        shaders: 0.39,
        // Made at the roll's opening here.
        rig: 0,
        frame: 0.01,
      },
      touch: {
        roll: 0.23,
        watch: 0.06,
        maps: 0.07,
        envs: 0.25,
        shaders: 0.22,
        rig: 0.14,
        frame: 0.03,
      },
    },
  },

  timing: {
    minDuration: 1.8,
    stallTimeout: 20,
    // Each move of the accent line takes this long, leaving at the line's
    // own speed and coming to rest at the real progress.
    fillLag: 0.6,
    // Each word, "Time" on first paint, the rest as the counter passes their
    // hours.
    words: 0.9,
    roll: 0.5,
    // Least time between two rolls, so a value settles before the next comes.
    // Faster loads skip to the latest value.
    rollGap: 0.18,
    // Line and counter run to the end, starting at the line's own speed.
    counterFinish: 1,
    // The glow grows with the line, its opacity line × glowFill (full from
    // 1/glowFill on), then fades from glowAt.
    glowFill: 1.2,
    glowAt: 1,
    glow: 0.6,
    revealAt: 1.4,
    slit: 1.2,
    // The fast open starts this long after revealAt, while the slit is still
    // slowing, so the panels never come to rest between the beats.
    openAt: 0.6,
    reveal: 0.8,
    zoom: 2,
    // After the open starts, the hero's roll begins to rise. Its first moments
    // are below the frame, so it shows just as the zoom settles.
    entrance: 1.4,
    // Same session or back/forward: the outro plays shorter.
    replayScale: 0.7,
    // Development: ?introSlow=1.
    slowFactor: 4,
  },

  ease: {
    // CSS (power3.inOut).
    words: "cubic-bezier(0.65, 0, 0.35, 1)",
    roll: "expo.out",
    // CSS, where linear() is missing: expo.out's usual stand-in.
    rollFallback: "cubic-bezier(0.16, 1, 0.3, 1)",
    glow: "sine.inOut",
    // The slit slows, the open takes over and leaves at full speed as the
    // pull-back peaks.
    slit: "power2.out",
    reveal: "power3.in",
    zoomIn: "sine.out",
    zoom: "power2.inOut",
  },
} as const;
