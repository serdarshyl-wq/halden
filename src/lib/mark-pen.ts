import { INTRO } from "@/config/intro";
import { pen } from "./pen";
import type { Move } from "./track";

// The header's canvas starts the pen; the intro moves it with the line.
let move: ((next: Move) => void) | undefined;
let pending: Move | undefined;
let stop = () => {};
const started = new WeakSet<HTMLCanvasElement>();

export function penTo(next: Move) {
  if (move) move(next);
  else pending = next;
}

// Once per canvas: a transferred canvas cannot be transferred again.
export function startPen(canvas: HTMLCanvasElement, length: number) {
  if (started.has(canvas)) return;
  started.add(canvas);
  const dpr = devicePixelRatio;
  const { fillFrom } = INTRO.header;
  canvas.width = Math.round(canvas.offsetWidth * dpr);
  canvas.height = Math.round(canvas.offsetHeight * dpr);

  if ("transferControlToOffscreen" in canvas) {
    const worker = new Worker(new URL("./pen.worker.ts", import.meta.url));
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: offscreen, dpr, length, fillFrom }, [
      offscreen,
    ]);
    move = (next) => worker.postMessage(next);
    stop = () => worker.terminate();
  } else {
    move = pen({ canvas, dpr, length, fillFrom });
  }
  if (pending) move(pending);
}

// After the intro the pen is done with.
export function stopPen() {
  stop();
  move = undefined;
}
