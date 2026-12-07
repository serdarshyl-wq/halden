import { pen, type PenMove, type PenSetup } from "./pen";

// Draws the H off the main thread, so model parsing never stalls the pen.
let move: ((next: PenMove) => void) | undefined;

self.onmessage = ({ data }: MessageEvent<PenSetup | PenMove>) => {
  if ("canvas" in data) move = pen(data);
  else move?.(data);
};
