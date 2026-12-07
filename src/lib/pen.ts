import { MARK_BOX, MARK_PATH } from "./mark-path";

// Pen width in path units; the canvas is this many CSS px wider on each side
// than the mark, so the stroke's outer half is never clipped.
const WIDTH = 4;
export const PEN_PAD = 3;

export type PenSetup = {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  dpr: number;
  // The outline's length in path units.
  length: number;
};

// Same shape as the intro line's CSS transitions, so the two stay in step.
export type PenMove = { value: number; duration: number; ease: string };

// A CSS timing function: "linear" or cubic-bezier(x1, y1, x2, y2).
function timing(ease: string) {
  const match = /cubic-bezier\(([^)]+)\)/.exec(ease);
  if (!match) return (x: number) => x;
  const [x1, y1, x2, y2] = match[1].split(",").map(Number);
  const curve = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (a: number, b: number, t: number) =>
    3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const s = slope(x1, x2, t);
      if (Math.abs(s) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - (curve(x1, x2, t) - x) / s));
    }
    return curve(y1, y2, t);
  };
}

// Workers without requestAnimationFrame fall back to a 60 Hz timer.
const nextFrame: (draw: (now: number) => void) => unknown =
  typeof requestAnimationFrame === "function"
    ? requestAnimationFrame
    : (draw) => setTimeout(() => draw(performance.now()), 16);

// Draws the outline up to a share of its length. Each move runs from what is
// shown, as a CSS transition retargets from its current value.
export function pen({ canvas, dpr, length }: PenSetup) {
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const path = new Path2D(MARK_PATH);
  const pad = PEN_PAD * dpr;
  const scale = (canvas.height - 2 * pad) / MARK_BOX.height;
  ctx.setTransform(
    scale,
    0,
    0,
    scale,
    pad - MARK_BOX.x * scale,
    pad - MARK_BOX.y * scale,
  );
  ctx.lineWidth = WIDTH;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#fff";

  let shown = 0;
  let from = 0;
  let to = 0;
  let start = 0;
  let duration = 0;
  let ease = timing("linear");
  let running = false;

  const draw = (now: number) => {
    const k = duration ? Math.min(1, (now - start) / duration) : 1;
    shown = from + (to - from) * ease(k);
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    ctx.setLineDash([length * shown, length]);
    ctx.stroke(path);
    running = k < 1;
    if (running) nextFrame(draw);
  };

  return (move: PenMove) => {
    from = shown;
    to = move.value;
    duration = move.duration * 1000;
    ease = timing(move.ease);
    start = performance.now();
    if (!running) {
      running = true;
      nextFrame(draw);
    }
  };
}
