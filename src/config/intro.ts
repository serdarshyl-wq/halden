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
    lead: "Time,",
    rest: ["without", "the", "rush."],
    // Counter value at which each of the rest starts to reveal.
    restAt: [24, 48, 72],
    uppercase: true,
    weight: 200,
    size: "clamp(1.25rem, 2.2vw, 2.75rem)",
    tracking: "0.22em",
    // Vertical centre as a share of the hero image height (dark sky, clear of
    // the open lid and the bright horizon band).
    top: 0.19,
  },

  // The hero photo starts this much closer and pulls back to its frame while
  // the panels part from the horizon.
  zoomFrom: 1.15,

  timing: {
    minDuration: 1.8,
    stallTimeout: 20,
    // The gold line trails the real progress by about this long (seconds),
    // and holds at loadingCap until the first frame is drawn.
    fillLag: 0.6,
    loadingCap: 0.96,
    leadEnter: 0.9,
    words: 0.9,
    roll: 0.5,
    // Least time between two rolls, so a value settles before the next comes.
    // Faster loads skip to the latest value.
    rollGap: 0.18,
    // Line and counter run to the end, starting at the line's own speed.
    counterFinish: 1,
    glowAt: 1,
    glow: 0.6,
    revealAt: 1.4,
    reveal: 1.1,
    zoom: 1.6,
    lineFadeDelay: 0.25,
    pause: 0.4,
    // Same session or back/forward: the outro plays shorter.
    replayScale: 0.7,
    // Development: ?introSlow=1.
    slowFactor: 4,
  },

  ease: {
    // CSS, for the first-paint reveal of "Time,"; matches words (power3.inOut).
    leadEnter: "cubic-bezier(0.65, 0, 0.35, 1)",
    words: "power3.inOut",
    roll: "expo.out",
    glow: "sine.inOut",
    reveal: "power3.inOut",
    zoom: "power3.inOut",
  },
} as const;
