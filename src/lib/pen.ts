import { MARK_BOX, MARK_PATH } from "./mark-path";
import { type Move, track } from "./track";

// Pen width in path units; the canvas is this many CSS px wider on each side
// than the mark, so the stroke's outer half is never clipped.
const WIDTH = 4;
export const PEN_PAD = 3;

export type PenSetup = {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  dpr: number;
  // The outline's length in path units.
  length: number;
  // The share of the line from which the H fills in.
  fillFrom: number;
};

// Workers without requestAnimationFrame fall back to a 60 Hz timer.
const nextFrame: (draw: (now: number) => void) => unknown =
  typeof requestAnimationFrame === "function"
    ? requestAnimationFrame
    : (draw) => setTimeout(() => draw(performance.now()), 16);

// Draws the outline up to the line's share of its length, and the H filling
// in under it over the line's last stretch.
export function pen({ canvas, dpr, length, fillFrom }: PenSetup) {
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
  ctx.fillStyle = "#fff";

  const line = track();
  let running = false;

  const draw = (now: number) => {
    const shown = line.at(now);
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    const fill = (shown - fillFrom) / (1 - fillFrom);
    if (fill > 0) {
      ctx.globalAlpha = Math.min(1, fill);
      ctx.fill(path);
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([length * shown, length]);
    ctx.stroke(path);
    running = !line.done(now);
    if (running) nextFrame(draw);
  };

  return (move: Move) => {
    line.move(move, performance.now());
    if (!running) {
      running = true;
      nextFrame(draw);
    }
  };
}
