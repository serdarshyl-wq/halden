// The intro's line moves by CSS transitions: each move runs from where it is
// to `value` over `duration` seconds on a CSS timing function. The pen and
// the counter follow the same moves here, so all three agree on it.
export type Move = { value: number; duration: number; ease: string };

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

// An ease that leaves at `speed` (units a second) and comes to rest
// `distance` further on after `duration` seconds: a new move never jolts
// the line, and one that is not followed settles instead of stopping dead.
export function settle(speed: number, distance: number, duration: number) {
  const slope = distance > 0 ? (speed * duration) / distance : 0;
  const x1 = Math.min(0.3, 1 / slope);
  return `cubic-bezier(${x1}, ${x1 * slope}, 0.3, 1)`;
}

// Times in ms, as performance.now() gives them.
export function track() {
  let from = 0;
  let to = 0;
  let start = 0;
  let duration = 0;
  let ease = timing("linear");
  const at = (now: number) => {
    const k = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
    return from + (to - from) * ease(k);
  };
  return {
    at,
    // Units a second.
    speed: (now: number) => (at(now) - at(now - 1)) * 1000,
    done: (now: number) => now - start >= duration,
    move(next: Move, now: number) {
      from = at(now);
      to = next.value;
      duration = next.duration * 1000;
      ease = timing(next.ease);
      start = now;
    },
  };
}
