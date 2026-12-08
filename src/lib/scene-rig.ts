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
// the page from dark to light, the contact shadow; the turn side on with
// the camera to the line, the explode's pack travel.
export type MovementState = {
  back: number;
  view: number;
  open: number;
  finish: number;
  theme: number;
  shadow: number;
  side: number;
  pack: number;
};

// The explode on screen (canvas px), set by update(): the axis from the
// case's back to the pack's lead (left, right, y); per group, its label's
// anchor under it (x, y) and how far it has landed (0–1).
export type LineMarks = {
  axis: [number, number, number];
  layers: [number, number, number][];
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
  marks: LineMarks;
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
