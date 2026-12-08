import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { MOVEMENT } from "@/config/movement";
import { TIME } from "@/config/time";
import type { MovementState, SceneRig } from "@/lib/scene-rig";

gsap.registerPlugin(SplitText);

// Time's text timings, from shares of its pinned scroll to screens.
const { text } = TIME;
const screens = (share: number) => share * TIME.length;

// Builds the section's one scrubbed timeline, in screens of its pinned
// scroll: Time's closing leaves, the watch turns on to its back as the page
// goes light, the title beat rises in and leaves; the watch turns side on
// and the movement opens out of its back along one line.
export function buildMovement(rig: SceneRig, section: HTMLElement) {
  const root = document.documentElement;
  const time = document.querySelector<HTMLElement>("#time")!;
  const closing = time.querySelector<HTMLElement>("[data-closing]")!;
  const stats = time.querySelector<HTMLElement>("[data-stats]")!;
  const title = section.querySelector<HTMLElement>("[data-beat='title']")!;
  const axis = section.querySelector<HTMLElement>("[data-axis]")!;
  const labels = [...section.querySelectorAll<HTMLElement>("[data-layer]")];

  const state: MovementState = {
    back: 0,
    view: 0,
    open: 0,
    finish: 0,
    theme: 0,
    shadow: 0,
    side: 0,
    pack: 0,
  };
  rig.movement = state;

  // The title follows the case, split either side of it, level with it; so
  // does Time's closing, held right of it as the turn widens it.
  const gap = MOVEMENT.title.gap * section.clientWidth;
  const closingGap = TIME.closing.gap * section.clientWidth;
  const draw = () => {
    root.style.setProperty("--theme", String(state.theme));
    const [left, top, right, bottom] = rig.update();
    title.style.setProperty("--case-left", `${left - gap}px`);
    title.style.setProperty("--case-right", `${right + gap}px`);
    title.style.setProperty("--case-y", `${(top + bottom) / 2}px`);
    closing.style.setProperty("--closing-x", `${right + closingGap}px`);
    closing.style.setProperty("--closing-y", `${(top + bottom) / 2}px`);
    if (!state.pack) return;
    const { marks } = rig;
    const [lead, from, y] = marks.axis;
    axis.style.transform = `translate(${lead}px, ${y - 0.5}px) scaleX(${from - lead})`;
    labels.forEach((label, i) => {
      const [x, below, landed] = marks.layers[i];
      label.style.transform = `translate(${x}px, ${below + (1 - landed) * 8}px) translateX(-50%)`;
      label.style.opacity = String(landed);
    });
  };

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: draw,
  });

  // Time's closing: the sentence slides out to the right, the stats sink.
  const { exit, turn, view } = MOVEMENT;
  timeline
    .fromTo(
      closing,
      { x: 0, opacity: 1 },
      {
        x: `${exit.shift}vw`,
        opacity: 0,
        duration: exit.length,
        ease: exit.ease,
      },
      exit.at,
    )
    .fromTo(
      stats,
      { yPercent: 0, opacity: 1 },
      { yPercent: 60, opacity: 0, duration: exit.length, ease: exit.ease },
      exit.at,
    );

  // The turn on to the back: the camera follows once the closing has gone,
  // the bracelet opens; finish and page change through its middle third, the
  // shadow comes in over its last.
  const third = turn.end / 3;
  const viewAt = exit.at + exit.length;
  timeline
    .to(state, { back: 1, duration: turn.end, ease: turn.ease }, 0)
    .to(
      state,
      { view: 1, duration: turn.end - viewAt, ease: view.ease },
      viewAt,
    )
    .to(state, { open: 1, duration: turn.end, ease: "sine.inOut" }, 0)
    .to(
      state,
      { finish: 1, theme: 1, duration: third, ease: "sine.inOut" },
      third,
    )
    .to(state, { shadow: 1, duration: third, ease: "sine.out" }, third * 2);

  // Placed before the split: the title on the case, the intro's left half
  // under the lead from its left edge.
  draw();
  const leadPart = title.querySelector<HTMLElement>("h2 [data-part]")!;
  title.style.setProperty("--lead-width", `${leadPart.offsetWidth}px`);

  // The title beat: label, title and intro rise out of their masks in turn,
  // as Time's opening does; the title's parts as one. The intro then lights
  // word by word, as a feature's line, left half then right, and both
  // metas rise in together.
  const splits = [...title.querySelectorAll("[data-lines]")].map((el) => {
    const parts = el.querySelectorAll("[data-part]");
    return SplitText.create(parts.length ? parts : el, {
      type: el.hasAttribute("data-words") ? "lines,words" : "lines",
      mask: "lines",
    });
  });
  const meta = title.querySelectorAll("[data-meta]");
  const { at, lit } = MOVEMENT.title;
  timeline.set(title, { opacity: 1 }, at);
  splits.forEach((split, i) => {
    const rise = at + i * screens(text.step);
    timeline.fromTo(
      split.lines,
      { yPercent: 110 },
      {
        yPercent: 0,
        duration: screens(text.in),
        stagger: screens(text.stagger),
        ease: text.ease,
      },
      rise,
    );
    if (!split.words.length) return;
    timeline.fromTo(
      split.words,
      { opacity: text.dim },
      {
        opacity: 1,
        duration: (lit - rise) * 0.3,
        stagger: { amount: (lit - rise) * 0.7 },
      },
      rise,
    );
  });
  timeline.fromTo(
    meta,
    { opacity: 0, yPercent: 100 },
    {
      opacity: 1,
      yPercent: 0,
      duration: screens(text.meta),
      ease: text.ease,
    },
    lit,
  );

  // The title beat leaves upwards, as Time's beats do.
  const { leave } = MOVEMENT.title;
  splits.forEach((split) =>
    timeline.to(
      split.lines,
      {
        yPercent: -110,
        duration: screens(text.out),
        stagger: screens(text.stagger) / 2,
        ease: "power2.in",
      },
      leave,
    ),
  );
  timeline
    .to(
      meta,
      {
        opacity: 0,
        yPercent: -100,
        duration: screens(text.out),
        ease: "power2.in",
      },
      leave,
    )
    .set(title, { opacity: 0 }, MOVEMENT.explode.side.at);

  // The shadow goes with the title beat; the watch turns side on, back to
  // the left, as the camera comes to the line; then the pack opens along
  // it, the axis and each group's label with it.
  const { side, open } = MOVEMENT.explode;
  timeline
    .to(
      state,
      { side: 1, duration: side.length, ease: "sine.inOut" },
      side.at,
    )
    .to(
      state,
      { shadow: 0, duration: side.at + 0.1 - leave, ease: "sine.inOut" },
      leave,
    )
    .set(axis, { opacity: 1 }, open.at)
    .to(
      state,
      { pack: 1, duration: open.length, ease: open.ease },
      open.at,
    )
    .set({}, {}, MOVEMENT.length);

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    animation: timeline,
  });

  return () => {
    trigger.kill();
    timeline.kill();
    for (const split of splits) split.revert();
    gsap.set([closing, stats, ...meta, axis, ...labels], {
      clearProps: "transform,opacity",
    });
    root.style.removeProperty("--theme");
  };
}
