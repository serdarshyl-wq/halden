// Heavy set-ups run one per frame, in the order they were queued, so the
// sections' builds (all due once the roll is open) never share one long
// task.
const queue: (() => void)[] = [];
let frame = 0;

function next() {
  const task = queue.shift()!;
  frame = queue.length ? requestAnimationFrame(next) : 0;
  task();
}

export function inTurn(task: () => void) {
  queue.push(task);
  frame ||= requestAnimationFrame(next);
}
