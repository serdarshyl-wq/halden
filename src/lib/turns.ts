// Heavy set-ups run one per frame, in the order they were queued, so no two
// share one long task.
const queue: (() => void)[] = [];
const idle: (() => void)[] = [];
let frame = 0;

function next() {
  const task = queue.shift()!;
  frame = queue.length ? requestAnimationFrame(next) : 0;
  task();
  if (!frame) for (const done of idle.splice(0)) done();
}

export function inTurn(task: () => void) {
  queue.push(task);
  frame ||= requestAnimationFrame(next);
}

export const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

// Sections' scroll scenes are built as the page nears them, `AHEAD`
// screens before they show, each after every scene above it: none is built
// on load for a part of the page not yet in sight. Kept in page order.
const AHEAD = 4;
type Waiting = { section: HTMLElement; build: () => void };
const waiting: Waiting[] = [];
let near: IntersectionObserver | null = null;

const above = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

// Queues the scenes down to `section`'s.
function buildTo(section: Element) {
  const due = waiting.splice(
    0,
    waiting.findIndex((s) => s.section === section) + 1,
  );
  for (const scene of due) {
    near!.unobserve(scene.section);
    inTurn(scene.build);
  }
}

// Builds `section`'s scene once it is near; returns the cancel.
export function whenNear(section: HTMLElement, build: () => void) {
  near ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) buildTo(entry.target);
      }
    },
    // All of the page above the screen counts as near.
    { rootMargin: `10000% 0px ${AHEAD * 100}% 0px` },
  );
  const scene = { section, build };
  const after = waiting.findIndex((s) => above(section, s.section));
  waiting.splice(after < 0 ? waiting.length : after, 0, scene);
  near.observe(section);
  return () => {
    const i = waiting.indexOf(scene);
    if (i < 0) return;
    waiting.splice(i, 1);
    near!.unobserve(section);
  };
}

// Before a glide to `to` (px): the scenes on its way and at its end built;
// resolves once they all are.
export function builtTo(to: number) {
  const reach = to + (1 + AHEAD) * innerHeight;
  const last = waiting.findLast(
    ({ section }) => section.getBoundingClientRect().top + scrollY < reach,
  );
  if (last) buildTo(last.section);
  return new Promise<void>((resolve) => {
    if (frame) idle.push(resolve);
    else resolve();
  });
}
