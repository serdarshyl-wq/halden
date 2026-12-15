import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PHONE } from "@/config/layout";
import { FINISHES } from "@/config/finishes";
import { TIME } from "@/config/time";
import {
  getFinish,
  onFinish,
  setComparison,
  setFinish,
} from "@/lib/finish-store";
import type { FinishesState, SceneRig } from "@/lib/scene-rig";
import { beat } from "./beat";
import { lightPass } from "./light-pass";
import { setTheme } from "./page-theme";

const EVEN = 1 / 3;

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// the Bracelet's closing leaves, the camera pulls back as the title rises
// in either side of the case; past a threshold two lines come down on
// their own clock and split the watch into its three finishes as it comes
// in, the title leaving for "Make it yours". The strip under the pointer
// widens, its finish's name for "yours"; a strip clicked is the pick: its
// lines out to the page's edges, its finish over the watch, the page's
// theme with it, then a light over the watch: "Make it Gold.", the row of
// finishes under it to change it. The pick is the finish store's. Then
// the closing: the pick leaves, the watch goes back to the title's size,
// still; the stats come in along the foot, the closing either side. By
// touch (`tap`) there are no strips: the watch comes in whole, in the
// chosen finish (the default until one is), changed from the row.
export function buildFinishes(
  rig: SceneRig,
  section: HTMLElement,
  tap: boolean,
) {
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
  const name = section.querySelector<HTMLElement>("[data-beat='name']")!;
  const leaving = [
    ...stage.querySelectorAll<HTMLElement>("[data-leave]"),
    ...name.querySelectorAll<HTMLElement>("[data-leave]"),
  ];
  const picked = stage.querySelector<HTMLElement>("[data-picked]")!;
  const pick = stage.querySelector<HTMLElement>("[data-pick]")!;
  const halves = [...pick.children] as HTMLElement[];
  const rises = [...pick.querySelectorAll<HTMLElement>("[data-rise]")];
  const words = [...pick.querySelectorAll<HTMLElement>("[data-word]")];
  const stops = [...pick.querySelectorAll<HTMLElement>("[data-stop]")];
  const lines = [...stage.querySelectorAll<HTMLElement>("[data-line]")];
  const lineBox = stage.querySelector<HTMLElement>("[data-line-place]");
  const row = stage.querySelector<HTMLElement>("[data-row]")!;
  const choices = row.firstElementChild as HTMLElement;
  const names = [...row.querySelectorAll<HTMLButtonElement>("button")];
  const hint = stage.querySelector<HTMLElement>("[data-hint]")!;
  const tips = [...hint.children];
  const group = stage.querySelector<HTMLElement>("[data-strips]")!;
  const buttons = [...group.querySelectorAll<HTMLButtonElement>("button")];
  const ending = stage.querySelector<HTMLElement>("[data-close]")!;
  const stats = [...ending.querySelectorAll<HTMLElement>("[data-stat]")];
  const figures = stats.map((stat) => {
    const el = stat.querySelector<HTMLElement>("[data-count]");
    return el && { el, value: Number(el.dataset.text), shown: { value: 0 } };
  });

  const { order } = FINISHES.strips;
  const { choice } = FINISHES;
  const start = tap ? order.indexOf(getFinish() ?? choice.default) : -1;
  const state: FinishesState = {
    frame: 0,
    split: 0,
    shares: { left: EVEN, middle: EVEN, right: EVEN },
    room: [0, 0],
    pick: start,
    spread: tap ? 1 : 0,
    from: -1,
    change: 0,
    turn: 0,
    close: 0,
  };
  rig.finishes = state;
  // The page's theme as the pick leaves it, over the comparison only; as
  // the lines go back up, back to Movement's, wherever the page is.
  // Mid-turn the stage takes it itself, and the Bracelet's closing, which
  // a jump back up finds still turning.
  const look = { theme: tap ? choice.themes[order[start]] : 1 };
  const toned = [
    stage,
    name,
    document.querySelector<HTMLElement>("#bracelet [data-closing]")!,
  ];
  // And Specs' reservation while it is on screen (its parts that show
  // there): it turns the finish too.
  const specs = document.getElementById("specs")!;
  const withSpecs = [
    ...toned,
    ...specs.querySelectorAll<HTMLElement>("[data-tone]"),
  ];
  let specsShown = false;
  const seen = new IntersectionObserver(([entry]) => {
    specsShown = entry.isIntersecting;
  });
  seen.observe(specs);
  let themed = false;

  // The case's room and the lines' reach, between the header and the hint;
  // the title's size and how many of it each half of the pick takes, at
  // its longest; the row's width on one line. Measured on refresh, not on
  // scroll.
  const { clear, over } = FINISHES.compare;
  let reach = [0, 0];
  let width = 0;
  let size = 0;
  let longest = [0, 0];
  let across = 0;
  let stacked = false;
  const px = (name: string, value: number) =>
    stage.style.setProperty(name, `${value}px`);
  const measure = () => {
    width = stage.clientWidth;
    size = parseFloat(getComputedStyle(title.querySelector("h2")!).fontSize);
    const em = parseFloat(getComputedStyle(pick).fontSize);
    longest = rises.map((rise) => rise.offsetWidth / em);
    choices.removeAttribute("data-stack");
    stacked = false;
    across = choices.offsetWidth;
    const top = header.offsetHeight;
    const bottom = hint.offsetTop;
    state.room = [top + clear, bottom - clear];
    reach = [top + clear / 2, bottom - clear / 2];
    px("--veil", top + 2 * clear);
  };

  // The edges and the choice's strips, from the scene's update; the title
  // and the pick either side of the case, level with it, the pick no
  // bigger than fits, the row under it stacked where it would not. The lines run past the case, drawn as the strips'
  // front passes.
  // Phones keep the row in one line, under the watch.
  const phone = matchMedia(PHONE).matches;
  const gap = FINISHES.title.gap * section.clientWidth;
  const edge = FINISHES.pick.edge * section.clientWidth;
  const draw = () => {
    const [left, top, right, bottom] = rig.update();
    px("--edge-1", rig.edges[0]);
    px("--edge-2", rig.edges[1]);
    px("--rim-left", rig.rim[0]);
    px("--rim-right", rig.rim[1]);
    px("--case-left", left - gap);
    px("--case-right", right + gap);
    px("--case-y", (top + bottom) / 2);
    if (phone) name.style.setProperty("--case-y", `${(top + bottom) / 2}px`);
    const fits = Math.min(
      (left - gap - edge) / longest[0],
      (width - right - gap - edge) / longest[1],
    );
    px("--pick", Math.min(size, fits));
    px("--pick-edge", edge);
    const stack = !phone && across > left - gap - edge;
    if (stack !== stacked) {
      stacked = stack;
      choices.toggleAttribute("data-stack", stack);
    }
    const from = Math.max(top - over, reach[0]);
    const length = Math.min(bottom + over, reach[1]) - from;
    px("--line-top", from);
    px("--line-length", length);
    const drawn = (rig.front - from) / length;
    stage.style.setProperty("--draw", String(gsap.utils.clamp(0, 1, drawn)));
    group.inert = state.split < 1 || state.pick >= 0;
    row.inert = state.split < 1 || state.pick < 0 || state.close > 0;
    if (state.split > 0 || themed) {
      themed = state.split > 0;
      const theme = gsap.utils.interpolate(
        rig.movement.theme,
        look.theme,
        state.split,
      );
      const turning = theme > 0 && theme < 1;
      setTheme(theme, specsShown || !turning ? withSpecs : toned);
    }
  };

  // The lines down, on their own clock: the title goes outwards as they
  // start; the pick rises in after, the hint (or the pick's line and the
  // row) with it. Hovers count once the pick is in; going back over that,
  // it reads "yours" again unless chosen.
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
    .fromTo(
      [hint, row, ...(lineBox ? [lineBox] : [])],
      { opacity: 0 },
      { opacity: 1, duration: 0.6 },
      split.length,
    )
    .call(
      () => {
        ready = !clock.reversed();
        if (ready) sync();
        else reset();
      },
      [],
      split.length + rise + stagger * (rises.length - 1),
    );
  let open = false;

  // Not chosen by the comparison's end (by touch, as the watch comes in):
  // the default is.
  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: () => {
      draw();
      if (!getFinish() && timeline.time() >= choice.auto) {
        setFinish(choice.default);
      }
      // Down past the threshold, back up over it.
      const past = timeline.time() >= split.at;
      if (past === open) return;
      open = past;
      if (open && tap && !getFinish()) setFinish(choice.default);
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
  const { at, lit } = FINISHES.title;
  const splits = [
    ...beat(timeline, title, at, lit),
    ...beat(timeline, name, at, lit),
  ];

  // Chosen, the closing: the pick out to either side as the watch goes
  // back to the title's size, its sway out; the stats one by one, counting
  // up; the closing's lines either side of the case.
  const { close } = FINISHES;
  const out = { duration: close.leave, ease: "power2.in" };
  timeline
    .fromTo(picked, { opacity: 1 }, { opacity: 0, ...out }, close.at)
    .fromTo(
      [halves[0], row],
      { x: 0 },
      { x: `${-split.leave}vw`, ...out },
      close.at,
    )
    .fromTo(
      [halves[1], ...(lineBox ? [lineBox] : [])],
      { x: 0 },
      { x: `${split.leave}vw`, ...out },
      close.at,
    )
    .fromTo(
      state,
      { close: 0 },
      { close: 1, duration: close.length, ease: close.ease },
      close.at,
    )
    .set(ending, { opacity: 1 }, close.at + close.stats);
  stats.forEach((stat, i) => {
    const start = close.at + close.stats + i * close.step;
    const count = { duration: close.count, ease: TIME.text.ease };
    timeline.fromTo(
      stat,
      { opacity: 0, yPercent: 30 },
      { opacity: 1, yPercent: 0, ...count },
      start,
    );
    const figure = figures[i];
    if (!figure) return;
    timeline.fromTo(
      figure.shown,
      { value: 0 },
      {
        value: figure.value,
        ...count,
        onUpdate: () => {
          figure.el.dataset.text = String(Math.round(figure.shown.value));
        },
      },
      start,
    );
  });
  splits.push(
    ...beat(
      timeline,
      ending.querySelector("p")!,
      close.at + close.rise,
      close.at + close.lit,
    ),
  );

  // The strip under the pointer (or focus) widens and its finish's name
  // rolls in from below as the word shown leaves over the top ("yours"
  // back in as it leaves), back to even; a word not yet in drops back
  // unseen. The first one (by touch, the first change) sends the hint away.
  const { wide, duration, ease } = strips;
  let shown = start + 1;
  gsap.set(
    words.filter((_, i) => i !== shown),
    { yPercent: 110 },
  );
  if (tap)
    gsap.set([stops[start], choices, lines[start]].filter(Boolean), {
      opacity: 1,
    });
  // Phones centre the pick on the word shown: its box follows the word.
  const fit = (word: HTMLElement, duration = 0) =>
    phone &&
    gsap.to(rises[1], {
      width: word.offsetWidth,
      duration,
      ease,
      overwrite: "auto",
    });
  fit(words[shown]);
  const roll = (next: number) => {
    if (next === shown) return;
    fit(words[next], duration);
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
  const unhint = () => {
    if (hinted) return;
    hinted = true;
    gsap.to(tips, { opacity: 0, duration: 0.5, ease: "power2.out" });
  };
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
    if (k >= 0) unhint();
  };
  // The store's finish on the watch, one change at a time (the latest
  // waits for the one running). Picked from the strips: the lines out to
  // the page's edges, the theme turning with them; a full stop after the
  // name, the finish's line under it, the row under the watch (focus to
  // it from the strips); then the light's pass. Hovers change nothing
  // after. Changed in the row: one turn of the watch as its finish, the
  // theme, the name and the line change. None (?debug=finishes): the
  // strips again, as first seen.
  const pass = lightPass(rig, choice.sweep);
  const text = { duration: 0.8, ease: TIME.text.ease };
  let busy: gsap.core.Timeline | null = null;
  const done = () => {
    busy = null;
    sync();
  };
  const check = (k: number) =>
    buttons.forEach((button, i) =>
      button.setAttribute("aria-checked", String(i === k)),
    );
  const choose = (k: number) => {
    const focused = group.contains(document.activeElement);
    widen(k);
    state.pick = k;
    check(k);
    const { spread, ease } = choice;
    busy = gsap
      .timeline({ onComplete: done })
      .to(state, { spread: 1, duration: spread, ease, onUpdate: draw }, 0)
      .to(look, { theme: choice.themes[order[k]], duration: spread, ease }, 0)
      .fromTo(
        stops[k],
        { yPercent: 110, opacity: 1 },
        { yPercent: 0, duration: 0.6, ease: TIME.text.ease },
        0.15,
      )
      .fromTo(
        choices,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, ...text },
        spread,
      )
      .call(() => pass.restart(), [], spread);
    if (lines[k]) {
      busy.fromTo(
        lines[k],
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, ...text },
        spread * 0.6,
      );
    }
    draw();
    if (focused) names[k].focus();
  };
  const change = (k: number) => {
    const from = state.pick;
    state.pick = k;
    state.from = from;
    check(k);
    gsap.set(stops[k], { yPercent: 0, opacity: 1 });
    roll(k + 1);
    unhint();
    const { duration, ease } = choice.turn;
    busy = gsap
      .timeline({
        onComplete: () => {
          state.from = -1;
          state.turn = 0;
          draw();
          done();
        },
      })
      .fromTo(
        state,
        { turn: 0, change: 0 },
        { turn: 360, change: 1, duration, ease, onUpdate: draw },
        0,
      )
      .to(look, { theme: choice.themes[order[k]], duration, ease }, 0);
    if (lines[k]) {
      busy
        .to(
          lines[from],
          { opacity: 0, y: -12, duration: 0.4, ease: "power2.in" },
          0,
        )
        .fromTo(
          lines[k],
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, ...text },
          duration / 2,
        );
    }
  };
  const unpick = () => {
    state.pick = -1;
    state.spread = 0;
    look.theme = 1;
    check(-1);
    gsap.set([...stops, ...lines, choices], { opacity: 0 });
    gsap.set(tips, { opacity: 1 });
    hinted = false;
    widen(-1);
    draw();
  };
  function sync() {
    if (busy || !ready) return;
    const name = getFinish() ?? (tap ? choice.default : null);
    const k = name ? order.indexOf(name) : -1;
    if (k === state.pick) return;
    if (k < 0) unpick();
    else if (state.pick < 0) choose(k);
    else change(k);
  }

  // A hover is the pointer moving over a strip once the pick is in: not
  // one resting on the watch as it comes in, nor one a scroll moves.
  const reset = () => {
    if (state.pick < 0) widen(-1);
  };
  group.addEventListener("pointerleave", reset);
  const handlers = buttons.map((button, i) => {
    const move = (event: PointerEvent) => {
      if (ready && (event.movementX || event.movementY)) widen(i);
    };
    const focus = () => widen(i);
    const click = () => setFinish(order[i]);
    button.addEventListener("pointermove", move);
    button.addEventListener("focus", focus);
    button.addEventListener("blur", reset);
    button.addEventListener("click", click);
    return () => {
      button.removeEventListener("pointermove", move);
      button.removeEventListener("focus", focus);
      button.removeEventListener("blur", reset);
      button.removeEventListener("click", click);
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
  // The comparison: on the threshold, rounded up to a whole pixel past it.
  setComparison(() => Math.ceil(trigger.start + split.at * stage.offsetHeight));
  // Already past the threshold (a reload, a jump): split, at once. Already
  // chosen (a resize): as left, at once.
  if (open) clock.progress(1);
  const chosen = getFinish();
  if (chosen && !tap) {
    choose(order.indexOf(chosen));
    for (const tween of gsap.getTweensOf([state.shares, ...words, ...tips])) {
      tween.progress(1);
    }
    busy!.progress(1, true).kill();
    busy = null;
    draw();
  }
  const unsubscribe = onFinish(sync);

  return () => {
    for (const figure of figures) {
      if (figure) figure.el.dataset.text = String(figure.value);
    }
    setComparison(null);
    trigger.kill();
    timeline.kill();
    clock.kill();
    busy?.kill();
    unsubscribe();
    seen.disconnect();
    choices.removeAttribute("data-stack");
    pass.kill();
    rig.sweep(0, 0);
    gsap.killTweensOf([state.shares, ...words, ...tips]);
    for (const button of buttons) button.setAttribute("aria-checked", "false");
    for (const remove of handlers) remove();
    group.removeEventListener("pointerleave", reset);
    for (const split of splits) split.revert();
    gsap.set(
      [
        ...sides,
        closing,
        title,
        name,
        ...leaving,
        picked,
        ...halves,
        pick,
        ...rises,
        ...words,
        ...stops,
        ...lines,
        hint,
        row,
        choices,
        ...(lineBox ? [lineBox] : []),
        ending,
        ...stats,
      ],
      {
        clearProps: "transform,opacity",
      },
    );
    gsap.set(tips, { clearProps: "opacity" });
    for (const el of withSpecs) el.style.removeProperty("--theme");
  };
}
