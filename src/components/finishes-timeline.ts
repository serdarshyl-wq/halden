import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FINISHES } from "@/config/finishes";
import { TIME } from "@/config/time";
import type { FinishesState, SceneRig } from "@/lib/scene-rig";
import { beat } from "./beat";

const EVEN = 1 / 3;

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// the Bracelet's closing leaves, the camera pulls back as the title rises
// in either side of the case; past a threshold two lines come down on
// their own clock and split the watch into its three finishes as it comes
// in, the title leaving for "Make it yours". The strip under the pointer
// widens, its finish's name for "yours".
export function buildFinishes(rig: SceneRig, section: HTMLElement) {
  const bracelet = document.querySelector<HTMLElement>("#bracelet")!;
  const closing = bracelet.querySelector<HTMLElement>("[data-closing]")!;
  const sides = [
    ...closing.querySelectorAll<HTMLElement>(
      "[data-beat='light'] [data-lines]",
    ),
  ];
  const header = document.querySelector<HTMLElement>("header")!;
  const stage = section.firstElementChild as HTMLElement;
  const title = stage.querySelector<HTMLElement>("[data-beat='title']")!;
  const leaving = [...stage.querySelectorAll<HTMLElement>("[data-leave]")];
  const pick = stage.querySelector<HTMLElement>("[data-pick]")!;
  const rises = [...pick.querySelectorAll<HTMLElement>("[data-rise]")];
  const words = [...pick.querySelectorAll<HTMLElement>("[data-word]")];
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

  // The case's room and the lines' reach, between the header and the hint;
  // the title's size and how many of it each half of the pick takes, at
  // its longest. Measured on refresh, not on scroll.
  const { clear, over } = FINISHES.compare;
  let reach = [0, 0];
  let height = 0;
  let width = 0;
  let size = 0;
  let longest = [0, 0];
  const measure = () => {
    height = stage.clientHeight;
    width = stage.clientWidth;
    size = parseFloat(getComputedStyle(title.querySelector("h2")!).fontSize);
    const em = parseFloat(getComputedStyle(pick).fontSize);
    longest = rises.map((rise) => rise.offsetWidth / em);
    const top = header.offsetHeight;
    const bottom = hint.offsetTop;
    state.room = [top + clear, bottom - clear];
    reach = [top + clear / 2, bottom - clear / 2];
  };

  // The edges and the choice's strips, from the scene's update; the title
  // and the pick either side of the case, level with it, the pick no
  // bigger than fits. The lines run past the case, drawn as the strips'
  // front passes.
  const gap = FINISHES.title.gap * section.clientWidth;
  const edge = FINISHES.pick.edge * section.clientWidth;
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
    const fits = Math.min(
      (left - gap - edge) / longest[0],
      (width - right - gap - edge) / longest[1],
    );
    px("--pick", Math.min(size, fits));
    const from = Math.max(top - over, reach[0]);
    const length = Math.min(bottom + over, reach[1]) - from;
    px("--line-top", from);
    px("--line-length", length);
    const drawn = (state.split * height - from) / length;
    stage.style.setProperty("--draw", String(gsap.utils.clamp(0, 1, drawn)));
    group.inert = state.split < 1;
  };

  // The lines down, on their own clock: the title goes outwards as they
  // start; the pick rises in after, the hint with it. Hovers count once
  // the pick is in; going back over that, it reads "yours" again.
  const { exit, camera, split, strips } = FINISHES;
  const { rise, stagger } = FINISHES.pick;
  let ready = false;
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
    .set(pick, { opacity: 1 }, split.length)
    .fromTo(
      rises,
      { yPercent: 110 },
      { yPercent: 0, duration: rise, stagger, ease: TIME.text.ease },
      split.length,
    )
    .fromTo(hint, { opacity: 0 }, { opacity: 1, duration: 0.6 }, split.length)
    .call(
      () => {
        ready = !clock.reversed();
        if (!ready) widen(-1);
      },
      [],
      split.length + rise + stagger * (rises.length - 1),
    );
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

  // The Bracelet's closing: its words out to either side.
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

  // The strip under the pointer (or focus) widens and its finish's name
  // rolls in from below as the word shown leaves over the top ("yours"
  // back in as it leaves), back to even; a word not yet in drops back
  // unseen. The first one sends the hint away.
  const { wide, duration, ease } = strips;
  gsap.set(words.slice(1), { yPercent: 110 });
  let shown = 0;
  const roll = (next: number) => {
    if (next === shown) return;
    const out = words[shown];
    if (Number(gsap.getProperty(out, "yPercent")) >= 100)
      gsap.set(out, { yPercent: 110, overwrite: true });
    else gsap.to(out, { yPercent: -110, duration, ease, overwrite: true });
    const into = words[next];
    const at = Number(gsap.getProperty(into, "yPercent"));
    gsap.fromTo(
      into,
      { yPercent: at > 0 ? at : 110 },
      { yPercent: 0, duration, ease, overwrite: true },
    );
    shown = next;
  };
  let hinted = false;
  let active = -1;
  const widen = (k: number) => {
    if (k === active) return;
    active = k;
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
    roll(k + 1);
    if (k < 0 || hinted) return;
    hinted = true;
    gsap.to(tips, { opacity: 0, duration: 0.5, ease: "power2.out" });
  };
  // A hover is the pointer moving over a strip once the pick is in: not
  // one resting on the watch as it comes in, nor one a scroll moves.
  const reset = () => widen(-1);
  group.addEventListener("pointerleave", reset);
  const handlers = buttons.map((button, i) => {
    const move = (event: PointerEvent) => {
      if (ready && (event.movementX || event.movementY)) widen(i);
    };
    const focus = () => widen(i);
    button.addEventListener("pointermove", move);
    button.addEventListener("focus", focus);
    button.addEventListener("blur", reset);
    return () => {
      button.removeEventListener("pointermove", move);
      button.removeEventListener("focus", focus);
      button.removeEventListener("blur", reset);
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
    gsap.killTweensOf([state.shares, ...words, ...tips]);
    for (const remove of handlers) remove();
    group.removeEventListener("pointerleave", reset);
    for (const split of splits) split.revert();
    gsap.set(
      [...sides, closing, title, ...leaving, pick, ...rises, ...words, hint],
      {
        clearProps: "transform,opacity",
      },
    );
    gsap.set(tips, { clearProps: "opacity" });
  };
}
