import { useSyncExternalStore } from "react";
import { FINISHES } from "@/config/finishes";

export type FinishName = (typeof FINISHES.strips.order)[number];

// The visitor's finish, none until chosen: the strips, the row under the
// watch and the debug toggle set it; the scene and the Reserve buttons
// read it.
let chosen: FinishName | null = null;
const listeners = new Set<() => void>();

export function getFinish() {
  return chosen;
}

export function setFinish(next: FinishName | null) {
  if (next === chosen) return;
  chosen = next;
  listeners.forEach((listener) => listener());
}

export function onFinish(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFinish() {
  return useSyncExternalStore(onFinish, getFinish, () => null);
}

// Where the finish is chosen, while the Finishes scene is up (its timeline
// sets it): the header's Specs link goes there until one is.
let comparison: (() => number) | null = null;

export function setComparison(at: (() => number) | null) {
  comparison = at;
}

export function getComparison() {
  return comparison?.();
}
