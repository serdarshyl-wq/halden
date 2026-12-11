import { useSyncExternalStore } from "react";
import { FINISHES } from "@/config/finishes";
import content from "@/content/finishes.json";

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

// A Reserve button's label: the chosen finish's ("Reserve Gold"), else its
// own.
export function useReserveLabel(own: string) {
  const finish = useFinish();
  if (!finish) return own;
  return content.features[FINISHES.strips.order.indexOf(finish)].reserve;
}
