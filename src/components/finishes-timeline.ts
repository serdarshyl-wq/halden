import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FINISHES } from "@/config/finishes";
import type { FinishesState, SceneRig } from "@/lib/scene-rig";
import { beat } from "./beat";

const EVEN = 1 / 3;

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// the Bracelet's closing leaves, the camera pulls back as the title rises
// in either side of the case; past a threshold two lines come down on
// their own clock and split the watch into its three finishes as it comes
// in, the title leaving, the names coming in under it. The strip under the
// pointer widens.
export function buildFinishes(rig: SceneRig, section: HTMLElement) {
  const bracelet = document.querySelector<HTMLElement>("#bracelet")!;
  const closing = bracelet.querySelector<HTMLElement>("[data-closing]")!;
  const sides = [
    ...closing.querySelectorAll<HTMLElement>(
      "[data-beat='light'] [data-lines]",
    ),
  ];
  const row = bracelet.querySelector<HTMLElement>("[data-finishes] > p")!;
  const header = document.querySelector<HTMLElement>("header")!;
  const stage = section.firstElementChild as HTMLElement;
  const title = stage.querySelector<HTMLElement>("[data-beat='title']")!;
  const leaving = [...stage.querySelectorAll<HTMLElement>("[data-leave]")];
  const names = [...stage.querySelectorAll<HTMLElement>("[data-name]")];
  const hint = stage.querySelector<HTMLElement>("[data-hint]")!;
  const tips = [...hint.children];
  const group = stage.querySelector<HTMLElement>("[role='radiogroup']")!;
  const buttons = [...group.querySelectorAll<HTMLButtonElement>("button")];

  const state: FinishesState = {
    frame: 0,
    split: 0,
    shares: { left: EVEN, middle: EVEN, right: EVEN },
    room: [0, 0],
  };
  rig.finishes = state;

  // The case's room and the lines' reach, between the header and the hint
  // (the names' row over it); measured on refresh, not on scroll.
  const { clear, gap: under, over } = FINISHES.compare;
  let reach = [0, 0];
  let height = 0;
  const measure = () => {
    height = stage.clientHeight;
    const top = header.offsetHeight;
    const bottom = hint.offsetTop;
    state.room = [top + clear, bottom - clear - names[0].offsetHeight - under];
    reach = [top + clear / 2, bottom - clear / 2];
  };

  // The edges, the names between them and the choice's strips, from the
  // scene's update; the title either side of the case, level with it. The
  // lines run past the case, drawn as the strips' front passes.
  const gap = FINISHES.title.gap * section.clientWidth;
  const px = (name: string, value: number) =>
    stage.style.setProperty(name, `${value}px`);
  const draw = () => {
    const [left, top, right, bottom] = rig.update();
    px("--edge-1", rig.edges[0]);
    px("--edge-2", rig.edges[1]);
    px("--rim-left", rig.rim[0]);
    px("--rim-right", rig.rim[1]);
    px("--case-left", left - gap);
    px("--case-right", right + gap);
    px("--case-y", (top + bottom) / 2);
    px("--name-y", bottom + under);
    const from = Math.max(top - over, reach[0]);
    const length = Math.min(bottom + over, reach[1]) - from;
    px("--line-top", from);
    px("--line-length", length);
    const drawn = (state.split * height - from) / length;
    stage.style.setProperty("--draw", String(gsap.utils.clamp(0, 1, drawn)));
    group.inert = state.split < 1;
  };

  // The lines down, on their own clock: the title goes outwards as they
  // start, the names come in on the way, the hint after.
  const { exit, camera, split, strips } = FINISHES;
  const clock = gsap
    .timeline({ paused: true, onUpdate: draw })
    .fromTo(
      state,
      { split: 0 },
      { split: 1, duration: split.length, ease: split.ease },
      0,
    )
    .fromTo(
      leaving,
      { opacity: 1, x: 0 },
      {
        opacity: 0,
        x: (_, el: HTMLElement) =>
          `${Number(el.dataset.leave) * split.leave}vw`,
        duration: split.length / 2,
        ease: "power2.in",
      },
      0,
    )
    .fromTo(
      names,
      { opacity: 0 },
      { opacity: 1, duration: 0.8, stagger: 0.1, ease: "power2.out" },
      split.length * split.names,
    )
    .fromTo(hint, { opacity: 0 }, { opacity: 1, duration: 0.6 }, split.length);
  let open = false;

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: () => {
      draw();
      // Down past the threshold, back up over it.
      const past = timeline.time() >= split.at;
      if (past === open) return;
      open = past;
      if (open) clock.play();
      else clock.reverse();
    },
  });

  // The Bracelet's closing: its words out to either side, the finishes'
  // line sinks (not what its own light pass drives).
  timeline
    .fromTo(
      sides,
      { x: 0 },
      {
        x: (i) => `${(i % 2 ? 1 : -1) * exit.shift}vw`,
        duration: exit.length,
        ease: exit.ease,
      },
      exit.at,
    )
    .fromTo(
      closing,
      { opacity: 1 },
      { opacity: 0, duration: exit.length, ease: exit.ease },
      exit.at,
    )
    .fromTo(
      row,
      { yPercent: 0, opacity: 1 },
      { yPercent: 60, opacity: 0, duration: exit.length, ease: exit.ease },
      exit.at,
    )
    .to(
      state,
      { frame: 1, duration: camera.length, ease: camera.ease },
      camera.at,
    )
    .set({}, {}, FINISHES.length);

  // Placed before the split: the title on the case.
  measure();
  draw();
  const splits = beat(timeline, title, FINISHES.title.at, FINISHES.title.lit);

  // The strip under the pointer (or focus) widens, its name with it, full,
  // the others dim; back to even as it leaves. The first one sends the
  // hint away.
  let hinted = false;
  const widen = (k: number) => {
    const { wide, duration, ease, dim } = strips;
    const share = (i: number) =>
      k < 0 ? EVEN : i === k ? wide : (1 - wide) / 2;
    gsap.to(state.shares, {
      left: share(0),
      middle: share(1),
      right: share(2),
      duration,
      ease,
      overwrite: true,
      onUpdate: draw,
    });
    gsap.to(names, {
      "--alpha": (i: number) => `${(k < 0 || i === k ? 1 : dim) * 100}%`,
      duration,
      ease,
      overwrite: true,
    });
    if (k < 0 || hinted) return;
    hinted = true;
    gsap.to(tips, { opacity: 0, duration: 0.5, ease: "power2.out" });
  };
  const handlers = buttons.map((button, i) => {
    const enter = () => widen(i);
    const leave = () => widen(-1);
    button.addEventListener("pointerenter", enter);
    button.addEventListener("focus", enter);
    button.addEventListener("pointerleave", leave);
    button.addEventListener("blur", leave);
    return () => {
      button.removeEventListener("pointerenter", enter);
      button.removeEventListener("focus", enter);
      button.removeEventListener("pointerleave", leave);
      button.removeEventListener("blur", leave);
    };
  });

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: () => `+=${FINISHES.length * stage.offsetHeight}`,
    scrub: true,
    animation: timeline,
    onRefresh: measure,
  });
  // Already past the threshold (a reload, a jump): split, at once.
  if (open) clock.progress(1);

  return () => {
    trigger.kill();
    timeline.kill();
    clock.kill();
    gsap.killTweensOf([state.shares, ...names, ...tips]);
    for (const remove of handlers) remove();
    for (const split of splits) split.revert();
    gsap.set([...sides, closing, row, title, ...leaving, ...names, hint], {
      clearProps: "transform,opacity,--alpha",
    });
    gsap.set(tips, { clearProps: "opacity" });
  };
}
