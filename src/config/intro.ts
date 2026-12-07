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

  // The panels part from the horizon in two beats: a slow slit (each side
  // moves this share of the viewport height) while the photo pushes in from
  // zoomFrom to zoomPeak, then a fast open while it pulls back to its frame.
  slit: 0.06,
  zoomFrom: 1.15,
  zoomPeak: 1.25,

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
    // CSS, for the first-paint reveal of "Time,"; matches words (power3.inOut).
    leadEnter: "cubic-bezier(0.65, 0, 0.35, 1)",
    words: "power3.inOut",
    roll: "expo.out",
    glow: "sine.inOut",
    // The slit slows, the open takes over and leaves at full speed as the
    // pull-back peaks.
    slit: "power2.out",
    reveal: "power3.in",
    zoomIn: "sine.out",
    zoom: "power2.inOut",
  },
} as const;
