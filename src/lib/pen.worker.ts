import { pen, type PenSetup } from "./pen";
import type { Move } from "./track";

// Draws the H off the main thread, so model parsing never stalls the pen.
let move: ((next: Move) => void) | undefined;

self.onmessage = ({ data }: MessageEvent<PenSetup | Move>) => {
  if ("canvas" in data) move = pen(data);
  else move?.(data);
};
