// The scene's files (public/ paths), per device: touch screens take the
// mobile export (lighter model and roll, 1K maps; export notes 5, 10). The
// road is the Bracelet section's long bracelet (export notes 20), loaded in
// the background once the Movement section is under way; each pairs with
// its own watch (their texture atlas). Watch and road carry their export's
// version (first 8 of its md5), so a new export gets a new URL and no cached
// copy is served: change it with every copy from web/dist.
const assets = (touch: boolean) => {
  const maps = touch ? "1k" : "2k";
  return {
    roll: touch ? "/models/halden_roll_mobile.glb" : "/models/halden_roll.glb",
    watch: touch
      ? "/models/halden_one_mobile.glb?v=75c36338"
      : "/models/halden_one.glb?v=843e4678",
    road: touch
      ? "/models/halden_bracelet_road_mobile.glb?v=1724e573"
      : "/models/halden_bracelet_road.glb?v=89d8407a",
    envDawn: "/env/env_dawn.hdr",
    envStudio: {
      env_main: `/env/env_main_${maps}.hdr`,
      env_mirror: `/env/env_mirror_${maps}.hdr`,
      env_front: `/env/env_front_${maps}.hdr`,
      env_full: `/env/env_full_${maps}.hdr`,
    },
    shadowClosed: "/textures/shadow_roll.webp",
    shadowOpen: "/textures/shadow_roll_open.webp",
    transcoder: ["/basis/basis_transcoder.js", "/basis/basis_transcoder.wasm"],
  };
};

export const ASSETS = { desktop: assets(false), touch: assets(true) };

// This device's set (desktop's on the server, which only lists both).
export const TOUCH =
  typeof window !== "undefined" && matchMedia("(hover: none)").matches;
export const HERO_ASSETS = TOUCH ? ASSETS.touch : ASSETS.desktop;
// The canvas's pixel ratio: a phone's GPU holds 60 fps at 1.5, not at 2.
export const CANVAS_DPR = TOUCH ? 1.5 : 2;

// What the scene needs before it can draw (the road comes later).
export const sceneUrls = (set: typeof HERO_ASSETS) => [
  set.roll,
  set.watch,
  set.envDawn,
  ...Object.values(set.envStudio),
  set.shadowClosed,
  set.shadowOpen,
  ...set.transcoder,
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
