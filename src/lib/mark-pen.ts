import { pen, type PenMove } from "./pen";

// The header's canvas starts the pen; the intro moves it with the line.
let move: ((next: PenMove) => void) | undefined;
let pending: PenMove | undefined;
let stop = () => {};
const started = new WeakSet<HTMLCanvasElement>();

export function penTo(next: PenMove) {
  if (move) move(next);
  else pending = next;
}

// Once per canvas: a transferred canvas cannot be transferred again.
export function startPen(canvas: HTMLCanvasElement, length: number) {
  if (started.has(canvas)) return;
  started.add(canvas);
  const dpr = devicePixelRatio;
  canvas.width = Math.round(canvas.offsetWidth * dpr);
  canvas.height = Math.round(canvas.offsetHeight * dpr);

  if ("transferControlToOffscreen" in canvas) {
    const worker = new Worker(new URL("./pen.worker.ts", import.meta.url));
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ canvas: offscreen, dpr, length }, [offscreen]);
    move = (next) => worker.postMessage(next);
    stop = () => worker.terminate();
  } else {
    move = pen({ canvas, dpr, length });
  }
  if (pending) move(pending);
}

// After the intro the pen is done with.
export function stopPen() {
  stop();
  move = undefined;
}
