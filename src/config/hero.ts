// Files the hero scene needs before it can draw (public/ paths).
export const HERO_ASSETS = {
  roll: "/models/halden_roll.glb",
  watch: "/models/halden_one.glb",
  envDawn: "/env/env_dawn.hdr",
  envStudio: {
    env_main: "/env/env_main_2k.hdr",
    env_mirror: "/env/env_mirror_2k.hdr",
    env_front: "/env/env_front_2k.hdr",
    env_full: "/env/env_full_2k.hdr",
  },
  shadowClosed: "/textures/shadow_roll.webp",
  shadowOpen: "/textures/shadow_roll_open.webp",
  transcoder: ["/basis/basis_transcoder.js", "/basis/basis_transcoder.wasm"],
} as const;

export const SCENE_URLS: string[] = [
  HERO_ASSETS.roll,
  HERO_ASSETS.watch,
  HERO_ASSETS.envDawn,
  ...Object.values(HERO_ASSETS.envStudio),
  HERO_ASSETS.shadowClosed,
  HERO_ASSETS.shadowOpen,
  ...HERO_ASSETS.transcoder,
];

// After the intro the roll rises from `drop` scene units below, `forward` in
// front of the pedestal, slides back onto it over the last `slide` seconds,
// its shadow settles, then it opens. Seconds.
export const ENTRANCE = {
  drop: 0.3,
  forward: 0.2,
  rise: 1.4,
  riseEase: "power3.out",
  slide: 0.8,
  slideEase: "power2.inOut",
  shadow: 0.5,
  shadowEase: "sine.out",
} as const;

// Horizon row measured in halden_bg_back.webp; re-measure if the image changes.
export const HORIZON_ROW = 574;
