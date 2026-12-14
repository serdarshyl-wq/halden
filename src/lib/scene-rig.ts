import { useSyncExternalStore } from "react";

// What the Time section's timeline drives in the scene; every value is set
// by GSAP and read once per update.
export type TimeState = {
  // Backdrop sink and fade (0–1), canvas centring (0–1).
  sink: number;
  fade: number;
  center: number;
  // Watch: lifted pose → facing the camera (0–1); turn (degrees).
  settle: number;
  turn: number;
  // Hand: dial reading in hours, mixed from the file's to the visitor's (0–1),
  // plus hours added by scroll. Power reserve, hours left.
  local: number;
  toLocal: number;
  advance: number;
  reserve: number;
  // Camera shot, blended (see config/time.ts): aim point (watch mm), polar
  // and azimuth (degrees, hours), distance (m), canvas offset.
  px: number;
  py: number;
  pz: number;
  polar: number;
  azimuth: number;
  distance: number;
  x: number;
  y: number;
};

// What the Movement section's timeline drives, each 0–1: the turn on to the
// back, the camera to the back shot, the bracelet opening, Steel → Graphite,
// the page from dark to light, the contact shadow, the lid off the back;
// and the camera along its path (screens).
export type MovementState = {
  back: number;
  view: number;
  open: number;
  finish: number;
  theme: number;
  shadow: number;
  lid: number;
  path: number;
};

// What the Bracelet section's timeline drives, each 0–1: the camera's way
// down (its keys), Graphite → Gold, the bracelet opening flat, the back's
// shadow going, the bracelet's coming, fog coming in as the camera lands; then along the bracelet, over the clasp, and the
// closing: back to the watch's front as the bracelet curls into its loop.
export type BraceletState = {
  fly: number;
  gold: number;
  flat: number;
  back: number;
  shadow: number;
  land: number;
  travel: number;
  arrive: number;
  close: number;
  wrap: number;
};

// What the Finishes section's timeline drives: the camera back from the
// closing's front and the lines down the page (each 0–1; above the lines'
// tips the strips' finishes), the strips' widths as shares of the case,
// and the room (canvas px, top and bottom) the case keeps to as compared;
// the strip picked (-1 none) and its spread (0–1: the lines out to the
// page's edges, then the watch whole, in its finish). A change from the
// row: the finish it comes from (-1 the Bracelet's), the way to the pick
// (0–1), the watch's turn (degrees). The closing (0–1): the watch back to
// the title's size, its sway out.
export type FinishesState = {
  frame: number;
  split: number;
  shares: { left: number; middle: number; right: number };
  room: [number, number];
  pick: number;
  spread: number;
  from: number;
  change: number;
  turn: number;
  close: number;
};

// What the Specs section's timeline drives, from the Finishes closing's
// front: the camera to orthographic, the case's size kept, the bracelet
// laid flat (0–1); then to the sheet's scale and place (0–1); the watch's
// turn about its twelve–six axis (degrees); to the reservation's scale and
// place (0–1). `points` (watch frame, mm) are projected by update() into
// `marks` (canvas px, x y pairs).
export type SpecsState = {
  ortho: number;
  sheet: number;
  // Phones: the bracelet laid flat, after the title.
  lay: number;
  // Phones: the reservation's room for the watch (px down the stage).
  room: [number, number];
  turn: number;
  reserve: number;
  points: number[][];
  marks: number[];
};

// The case on screen (canvas px): left, top, right, bottom.
export type CaseBox = [number, number, number, number];

export type SceneRig = {
  // Power reserve as exported (hours), shown until the section moves it.
  reserve: number;
  // Each section's timeline writes its own state; update() draws them
  // together, whichever section scrolled.
  time: TimeState | null;
  movement: MovementState;
  bracelet: BraceletState;
  finishes: FinishesState;
  specs: SpecsState;
  // The strips' edges on the canvas (px, left to right) and the case's
  // sides they share (no lugs, no crown), set by update(), at rest.
  edges: [number, number];
  rim: [number, number];
  // How far down the canvas the strips have formed (px), set by update().
  front: number;
  // Where the camera is over the bracelet (z, mm) and its width there.
  eye: { z: number; width: number };
  // Along the movement's path, what lies behind the header's left links,
  // mark, right links, the counter and the stops' text: 1 paper, 0 the
  // movement.
  tone: [number, number, number, number, number];
  // The bracelet's top on the canvas (px), as update() last placed it.
  strapTop(): number;
  // The light's band over the watch at `at` mm up the view from the dial's
  // centre, at `strength` (0 none).
  sweep(at: number, strength: number): void;
  // Loads the Bracelet section's long bracelet in the background (once);
  // until it is in, the camera travels the watch's own.
  road(): void;
  // Hold to slow time: the calibre eases to its slow scale, or back.
  slow(held: boolean): void;
  // The balance as it runs, read after each frame the scene draws.
  balance: {
    readonly swing: number;
    readonly beat: number;
    readonly timeScale: number;
  };
  // The parts moving now, by name (?debug=movement).
  active(): string[];
  // Calls `listener` after each frame the scene draws; returns its removal.
  onFrame(listener: () => void): () => void;
  update(): CaseBox;
};

let rig: SceneRig | null = null;
const listeners = new Set<() => void>();

export function setSceneRig(next: SceneRig | null) {
  rig = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSceneRig() {
  return useSyncExternalStore(
    subscribe,
    () => rig,
    () => null,
  );
}
