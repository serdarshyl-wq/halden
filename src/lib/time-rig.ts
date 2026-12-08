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

// On screen (canvas px): the callout targets (hand tip, index, power
// reserve) and the case's outline, a convex polygon in order.
export type Callouts = {
  targets: [number, number][];
  outline: [number, number][];
};

export type TimeRig = {
  // Power reserve as exported (hours), shown until the section moves it.
  reserve: number;
  update(state: TimeState): Callouts;
};

let rig: TimeRig | null = null;
const listeners = new Set<() => void>();

export function setTimeRig(next: TimeRig | null) {
  rig = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTimeRig() {
  return useSyncExternalStore(
    subscribe,
    () => rig,
    () => null,
  );
}
