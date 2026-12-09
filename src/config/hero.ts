// The watch export's version (first 8 of its md5): a new export gets a new
// URL, so no cached copy is served. Change it with every copy from web/dist.
const WATCH_VERSION = "843e4678";

// Files the hero scene needs before it can draw (public/ paths).
export const HERO_ASSETS = {
  roll: "/models/halden_roll.glb",
  watch: `/models/halden_one.glb?v=${WATCH_VERSION}`,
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

// The Bracelet section's long bracelet (export notes 20): loaded in the
// background once the Movement section is under way, not with the hero.
// Each pairs with its own watch file (their texture atlas); the mobile one
// comes in with the mobile watch. Each with its export's version.
export const ROAD = {
  desktop: "/models/halden_bracelet_road.glb?v=89d8407a",
  mobile: "/models/halden_bracelet_road_mobile.glb?v=1724e573",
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
// front of the pedestal, and slides back onto it over the last `slide` seconds
// as its shadow grows in; after `hold` it opens. Seconds.
export const ENTRANCE = {
  drop: 0.3,
  forward: 0.2,
  rise: 1.4,
  riseEase: "power3.out",
  slide: 0.8,
  slideEase: "power2.inOut",
  hold: 0.3,
} as const;

// Over one screen of scroll the pinned hero lifts the watch out of the open
// roll: it rises (roll units, m) and comes towards the camera while it grows.
// The rise leads, so the watch clears the roll's front before it comes out.
// It turns `turn` degrees about the vertical, its face going to the right,
// and its bracelet eases from the wrist pose into a round loop.
export const LIFT = {
  rise: 0.036,
  forward: 0.48,
  scale: 1.55,
  turn: 45,
  riseEase: "power3.out",
  ease: "power1.inOut",
} as const;

// Horizon row measured in halden_bg_back.webp; re-measure if the image changes.
export const HORIZON_ROW = 574;
