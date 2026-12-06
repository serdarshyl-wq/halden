// Intro copy, title style and every timing (seconds) and ease in one place.
export const INTRO = {
  labels: {
    reserve: "Hand-wound · 72 h reserve",
    launch: "Launch 2027",
    winding: "Winding",
    error: "Connection interrupted",
    retry: "Retry",
  },
  hours: 72,

  title: {
    lead: "Time,",
    rest: ["without", "the", "rush."],
    uppercase: true,
    weight: 200,
    size: "clamp(1.25rem, 2.2vw, 2.75rem)",
    tracking: "0.22em",
    // Vertical centre as a share of the hero image height (dark sky, clear of
    // the open lid and the bright horizon band).
    top: 0.19,
  },

  // How far the intro panels travel while they fade, as a share of their height.
  revealShift: 0.35,

  timing: {
    minDuration: 1.8,
    stallTimeout: 20,
    // Display smoothing rate (1/s) and the share shown before the first frame.
    smoothing: 3,
    loadingCap: 0.96,
    leadEnter: 0.9,
    words: 0.7,
    wordStagger: 0.08,
    counterFinish: 0.6,
    glowAt: 0.55,
    glow: 0.6,
    revealAt: 0.9,
    reveal: 1.2,
    lineFadeDelay: 0.25,
    pause: 0.4,
    // Same session or back/forward: assets are cached, play shorter.
    replayScale: 0.45,
    // Development: ?introSlow=1.
    slowFactor: 4,
  },

  ease: {
    // CSS, for the first-paint entrance of "Time,".
    leadEnter: "cubic-bezier(0.22, 1, 0.36, 1)",
    words: "expo.out",
    counter: "power2.out",
    glow: "sine.inOut",
    reveal: "power3.inOut",
  },
} as const;
