import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FINISHES } from "@/config/finishes";
import { type DimensionKey, SPECS } from "@/config/specs";
import { TIME } from "@/config/time";
import content from "@/content/specs.json";
import { setReserveStop } from "@/lib/reserve";
import type { SceneRig, SpecsState } from "@/lib/scene-rig";
import { beat } from "./beat";

type Dimension = {
  first: number;
  lines: SVGLineElement[];
  figure: HTMLElement;
  aside: boolean;
};

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// the Finishes closing leaves, the camera goes orthographic (the case as
// large) as the sheet's grid comes in and the title rises in either side
// of the case; the title leaves as the watch takes the sheet's scale. Then
// the three views, the watch turning between them. On each, on its own
// clock, its dimensions draw in turn and its list comes in a row at a
// time; leaving it, they are erased. Last the reservation: the watch on
// to its front, in perspective, to the left; the closing over the title
// block, which comes in on its own clock, a row at a time.
export function buildSpecs(rig: SceneRig, section: HTMLElement) {
  const ending = document.querySelector<HTMLElement>("#finishes [data-close]")!;
  const sides = [...ending.querySelectorAll<HTMLElement>("p [data-lines]")];
  const stats = ending.querySelector<HTMLElement>("[data-stats]")!;
  const grid = section.querySelector<HTMLElement>("[data-grid]")!;
  const stage = section.querySelector<HTMLElement>("[data-stage]")!;
  const title = stage.querySelector<HTMLElement>("[data-beat='title']")!;
  const leaving = [...title.querySelectorAll<HTMLElement>("[data-leave]")];
  const counter = stage.querySelector<HTMLElement>("[data-counter]")!;
  const names = [...counter.children] as HTMLElement[];
  const lists = [...stage.querySelectorAll<HTMLElement>("[data-view]")];
  const reserve = stage.querySelector<HTMLElement>("[data-reserve]")!;
  const closing = reserve.querySelector<HTMLElement>("[data-beat]")!;
  const block = reserve.querySelector<HTMLElement>("[data-block]")!;
  const parts = [
    ...block.querySelectorAll<HTMLElement>(
      "[data-row], [data-entry], [data-note]",
    ),
  ];

  // Each dimension's lines and figure, and its four points for the rig to
  // project: the two measured, the line's two ends.
  const points: number[][] = [];
  const views = content.views.map((view, v) => {
    const groups = stage.querySelectorAll(`[data-dimension='${v}']`);
    const figures = stage.querySelectorAll<HTMLElement>(`[data-figure='${v}']`);
    const dimensions = view.dimensions.map(({ key }, i): Dimension => {
      const dimension = SPECS.dimensions[key as DimensionKey];
      const { from, to, axis, level } = dimension;
      const end = (p: readonly number[]) =>
        p.map((c, k) => (k === axis ? level : c));
      const first = points.length;
      points.push([...from], [...to], end(from), end(to));
      return {
        first,
        lines: [...groups[i].children] as SVGLineElement[],
        figure: figures[i],
        aside: "aside" in dimension,
      };
    });
    const rows = [...lists[v].querySelectorAll<HTMLElement>("[data-row]")];
    return { dimensions, rows };
  });

  const state: SpecsState = {
    ortho: 0,
    sheet: 0,
    turn: 0,
    reserve: 0,
    points,
    marks: [],
  };
  rig.specs = state;

  // The veil under the header, as Finishes' is; the grid's pitch at the
  // sheet's scale, a line through the case's centre. Measured on refresh,
  // not on scroll.
  const { size, y } = SPECS.sheet;
  const { from, to } = SPECS.dimensions.case;
  const px = (el: HTMLElement, name: string, value: number) =>
    el.style.setProperty(name, `${value}px`);
  const header = document.querySelector<HTMLElement>("header")!;
  const measure = () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    px(stage, "--veil", header.offsetHeight + 2 * FINISHES.compare.clear);
    const pitch = (SPECS.grid.mm * size * height) / (to[0] - from[0]);
    px(grid, "--grid", pitch);
    px(grid, "--grid-x", (width / 2) % pitch);
    px(grid, "--grid-y", (height * (0.5 + y)) % pitch);
  };

  // A dimension on the canvas: the extension lines from `gap` px off the
  // watch to `over` px past the line; the line, its ticks across it, the
  // figure over its middle (or past its far end), read left to right or
  // bottom to top.
  const { gap, over, tick, lift } = SPECS.draw;
  const set = (
    line: SVGLineElement,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => {
    line.setAttribute("x1", String(x1));
    line.setAttribute("y1", String(y1));
    line.setAttribute("x2", String(x2));
    line.setAttribute("y2", String(y2));
  };
  const extend = (
    line: SVGLineElement,
    x: number,
    y: number,
    ex: number,
    ey: number,
  ) => {
    const length = Math.hypot(ex - x, ey - y) || 1;
    const ux = (ex - x) / length;
    const uy = (ey - y) / length;
    set(line, x + ux * gap, y + uy * gap, ex + ux * over, ey + uy * over);
  };
  const place = ({ first, lines, figure, aside }: Dimension) => {
    const m = state.marks;
    const i = 2 * first;
    const [cx, cy, dx, dy] = [m[i + 4], m[i + 5], m[i + 6], m[i + 7]];
    extend(lines[0], m[i], m[i + 1], cx, cy);
    extend(lines[1], m[i + 2], m[i + 3], dx, dy);
    set(lines[2], cx, cy, dx, dy);
    const length = Math.hypot(dx - cx, dy - cy) || 1;
    let ux = (dx - cx) / length;
    let uy = (dy - cy) / length;
    const back = Math.abs(ux) < Math.abs(uy) ? uy > 0 : ux < 0;
    if (back) {
      ux = -ux;
      uy = -uy;
    }
    set(
      lines[3],
      cx + uy * tick,
      cy - ux * tick,
      cx - uy * tick,
      cy + ux * tick,
    );
    set(
      lines[4],
      dx + uy * tick,
      dy - ux * tick,
      dx - uy * tick,
      dy + ux * tick,
    );
    const angle = `rotate(${Math.atan2(uy, ux)}rad)`;
    figure.style.transform = aside
      ? `translate(${back ? cx : dx}px, ${back ? cy : dy}px) ${angle} translate(${lift}px, -50%)`
      : `translate(${(cx + dx) / 2}px, ${(cy + dy) / 2}px) ${angle} translate(-50%, calc(-100% - ${lift}px))`;
  };

  // Each view's clock: its dimensions in turn, the extension lines then
  // the line end to end, the figure as it ends; its rows one by one.
  const { draw: drawn, rows } = SPECS;
  const third = drawn.duration / 3;
  const clocks = views.map((view) => {
    const clock = gsap.timeline({ paused: true });
    view.dimensions.forEach(({ lines, figure }, i) => {
      const at = i * drawn.stagger;
      clock
        .fromTo(
          lines.slice(0, 2),
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: third, ease: "power2.out" },
          at,
        )
        .set(lines[3], { opacity: 1 }, at + third)
        .fromTo(
          lines[2],
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 2 * third, ease: "power2.inOut" },
          at + third,
        )
        .set(lines[4], { opacity: 1 }, at + drawn.duration)
        .fromTo(
          figure,
          { opacity: 0 },
          { opacity: 1, duration: third, ease: "power1.out" },
          at + drawn.duration - third,
        );
    });
    return clock.fromTo(
      view.rows,
      { opacity: 0, y: 10 },
      {
        opacity: 1,
        y: 0,
        duration: rows.duration,
        stagger: rows.stagger,
        ease: TIME.text.ease,
      },
      0,
    );
  });

  // The view held at a place in the scroll (-1 before the first, turning,
  // or past the last).
  const { views: pace, reserve: stop } = SPECS;
  const last = views.length - 1;
  const viewAt = (time: number) => {
    const k = Math.floor((time - pace.at) / pace.step);
    if (time < pace.at || k > last) return -1;
    return time - pace.at - k * pace.step < pace.step - pace.turn ? k : -1;
  };
  let shown = -1;
  const show = (next: number) => {
    if (next === shown) return;
    const out = clocks[shown];
    if (out) out.timeScale(out.duration() / drawn.erase).reverse();
    clocks[next]?.timeScale(1).play();
    shown = next;
  };
  // The counter: the view's name in from below as the last leaves over
  // the top (the other way going back); gone before the first.
  const roll = { duration: 0.5, ease: TIME.text.ease, overwrite: true };
  let named = -1;
  gsap.set(names, { yPercent: 110 });
  const name = (next: number) => {
    if (next === named) return;
    const down = next > named;
    if (named >= 0) {
      gsap.to(names[named], { yPercent: down ? -110 : 110, ...roll });
    }
    if (next >= 0) {
      gsap.fromTo(
        names[next],
        { yPercent: down ? 110 : -110 },
        { yPercent: 0, ...roll },
      );
    }
    gsap.to(counter, { opacity: next >= 0 ? 1 : 0, ...roll });
    named = next;
  };

  // The title block, on its own clock: its frame, then its rows, the form
  // and the note in turn; out of reach until in, erased going back.
  const opened = gsap
    .timeline({ paused: true })
    .fromTo(
      block,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.7, ease: TIME.text.ease },
    )
    .fromTo(
      parts,
      { opacity: 0, y: 10 },
      {
        opacity: 1,
        y: 0,
        duration: rows.duration,
        stagger: rows.stagger,
        ease: TIME.text.ease,
      },
      0.2,
    );
  let arrived = false;
  reserve.inert = true;
  const arrive = (next: boolean) => {
    if (next === arrived) return;
    arrived = next;
    reserve.inert = !next;
    if (next) opened.timeScale(1).play();
    else opened.timeScale(opened.duration() / drawn.erase).reverse();
  };

  // The title either side of the case as it stands; the dimensions shown
  // (or being erased) on the watch.
  const away = SPECS.title.gap * section.clientWidth;
  const draw = () => {
    const [left, top, right, bottom] = rig.update();
    px(stage, "--case-left", left - away);
    px(stage, "--case-right", right + away);
    px(stage, "--case-y", (top + bottom) / 2);
    views.forEach((view, v) => {
      if (v === shown || clocks[v].progress() > 0) {
        view.dimensions.forEach(place);
      }
    });
  };

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: () => {
      const time = timeline.time();
      const k = viewAt(time);
      show(k);
      if (time < pace.at || time >= stop.at) name(-1);
      else if (k >= 0) name(k);
      arrive(time >= stop.at + stop.block);
      draw();
    },
  });

  // The Finishes closing out: its lines to either side, its stats down.
  // Not rendered until reached: its timeline shows them first.
  const { exit, ortho, title: words } = SPECS;
  const leave = {
    duration: exit.length,
    ease: exit.ease,
    immediateRender: false,
  };
  timeline
    .fromTo(
      sides,
      { x: 0 },
      { x: (i) => `${(i % 2 ? 1 : -1) * exit.shift}vw`, ...leave },
      exit.at,
    )
    .fromTo(stats, { yPercent: 0 }, { yPercent: 40, ...leave }, exit.at)
    .fromTo(ending, { opacity: 1 }, { opacity: 0, ...leave }, exit.at)
    .fromTo(
      state,
      { ortho: 0 },
      { ortho: 1, duration: ortho.length, ease: ortho.ease },
      ortho.at,
    )
    .fromTo(
      grid,
      { opacity: 0 },
      { opacity: 1, duration: SPECS.grid.length },
      SPECS.grid.at,
    )
    .fromTo(
      leaving,
      { opacity: 1, x: 0 },
      {
        opacity: 0,
        x: (_, el: HTMLElement) =>
          `${Number(el.dataset.leave) * words.shift}vw`,
        duration: 0.35,
        ease: "power2.in",
      },
      words.out,
    )
    .fromTo(
      state,
      { sheet: 0 },
      { sheet: 1, duration: SPECS.sheet.length, ease: SPECS.sheet.ease },
      SPECS.sheet.at,
    );
  // The turns, each into the next view's angle.
  pace.angle.slice(1).forEach((angle, i) => {
    timeline.fromTo(
      state,
      { turn: pace.angle[i] },
      {
        turn: angle,
        duration: pace.turn,
        ease: pace.ease,
        immediateRender: false,
      },
      pace.at + (i + 1) * pace.step - pace.turn,
    );
  });
  // The reservation: on to the front as the camera goes back to
  // perspective and the watch to the left.
  const move = {
    duration: stop.length,
    ease: stop.ease,
    immediateRender: false,
  };
  timeline
    .fromTo(
      state,
      { turn: pace.angle[last] },
      { turn: stop.angle, ...move },
      stop.at,
    )
    .fromTo(
      state,
      { ortho: 1, reserve: 0 },
      { ortho: 0, reserve: 1, ...move },
      stop.at,
    )
    .set({}, {}, SPECS.length);

  measure();
  draw();
  const splits = [
    ...beat(timeline, title, words.at, words.lit),
    ...beat(timeline, closing, stop.at + stop.rise, stop.at + stop.lit),
  ];

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: () => `+=${SPECS.length * stage.offsetHeight}`,
    scrub: true,
    animation: timeline,
    onRefresh: measure,
  });
  setReserveStop(() => trigger.end);

  return () => {
    setReserveStop(null);
    trigger.kill();
    timeline.kill();
    for (const clock of clocks) clock.kill();
    opened.kill();
    reserve.inert = false;
    gsap.killTweensOf([counter, ...names]);
    for (const split of splits) split.revert();
    gsap.set(
      [
        ...sides,
        stats,
        ending,
        grid,
        title,
        ...leaving,
        counter,
        ...names,
        closing,
        block,
        ...parts,
        ...views.flatMap((view) => [
          ...view.rows,
          ...view.dimensions.map((dimension) => dimension.figure),
        ]),
      ],
      { clearProps: "transform,opacity" },
    );
    gsap.set(
      views.flatMap((view) => view.dimensions.flatMap((d) => d.lines)),
      { clearProps: "strokeDashoffset,opacity" },
    );
  };
}
