import { TOUCH } from "@/config/hero";

// A resize handler that skips, on touch, changes of height alone: the address
// bar showing or hiding, which the svh layouts and ScrollTrigger both ignore.
export function onLayoutResize(handler: () => void) {
  let width = innerWidth;
  return () => {
    if (TOUCH && innerWidth === width) return;
    width = innerWidth;
    handler();
  };
}
