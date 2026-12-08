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
// goes light, then the title beat rises in.
export function buildMovement(rig: SceneRig, section: HTMLElement) {
  const root = document.documentElement;
  const time = document.querySelector<HTMLElement>("#time")!;
  const closing = time.querySelector<HTMLElement>("[data-closing]")!;
  const stats = time.querySelector<HTMLElement>("[data-stats]")!;
  const title = section.querySelector<HTMLElement>("[data-beat='title']")!;

  const state: MovementState = {
    back: 0,
    view: 0,
    open: 0,
    finish: 0,
    theme: 0,
    shadow: 0,
  };
  rig.movement = state;

  // The title follows the case: split either side of it, level with it.
  const gap = MOVEMENT.title.gap * section.clientWidth;
  const draw = () => {
    root.style.setProperty("--theme", String(state.theme));
    const [left, top, right, bottom] = rig.update();
    title.style.setProperty("--case-left", `${left - gap}px`);
    title.style.setProperty("--case-right", `${right + gap}px`);
    title.style.setProperty("--case-y", `${(top + bottom) / 2}px`);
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
      { x: `${exit.shift}vw`, opacity: 0, duration: exit.end, ease: exit.ease },
      0,
    )
    .fromTo(
      stats,
      { yPercent: 0, opacity: 1 },
      { yPercent: 60, opacity: 0, duration: exit.end, ease: exit.ease },
      0,
    );

  // The turn on to the back: the camera follows a little later, the bracelet
  // opens; finish and page change through its middle third, the shadow comes
  // in over its last.
  const third = turn.end / 3;
  timeline
    .to(state, { back: 1, duration: turn.end, ease: turn.ease }, 0)
    .to(
      state,
      { view: 1, duration: turn.end - view.start, ease: view.ease },
      view.start,
    )
    .to(state, { open: 1, duration: turn.end, ease: "sine.inOut" }, 0)
    .to(
      state,
      { finish: 1, theme: 1, duration: third, ease: "sine.inOut" },
      third,
    )
    .to(state, { shadow: 1, duration: third, ease: "sine.out" }, third * 2);

  // The title beat: label, title and intro rise out of their masks in turn,
  // as Time's opening does; the title's parts as one.
  const splits = [...title.querySelectorAll("[data-lines]")].map((el) => {
    const parts = el.querySelectorAll("[data-part]");
    return SplitText.create(parts.length ? parts : el, {
      type: "lines",
      mask: "lines",
    });
  });
  timeline.set(title, { opacity: 1 }, MOVEMENT.title.at);
  splits.forEach((split, i) => {
    timeline.fromTo(
      split.lines,
      { yPercent: 110 },
      {
        yPercent: 0,
        duration: screens(text.in),
        stagger: screens(text.stagger),
        ease: text.ease,
      },
      MOVEMENT.title.at + i * screens(text.step),
    );
  });
  timeline.set({}, {}, MOVEMENT.length);

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    animation: timeline,
  });
  draw();

  return () => {
    trigger.kill();
    timeline.kill();
    for (const split of splits) split.revert();
    gsap.set([closing, stats], { clearProps: "transform,opacity" });
    root.style.removeProperty("--theme");
  };
}
