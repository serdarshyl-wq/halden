import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PHONE } from "@/config/layout";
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
// A view's centre lines: their centre's point and their ends' (in turn),
// drawn out `p` of the way.
type Axes = { first: number; lines: SVGLineElement[]; out: { p: number } };
// A cross on the sheet; `under` the shown things it would lie under (bits:
// a list each, the title block, the label, the title).
type Cross = {
  path: SVGPathElement;
  x: number;
  y: number;
  under: number;
  hidden: boolean;
};

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// the Finishes closing leaves, the camera goes orthographic (the case as
// large) as the sheet's crosses come in and the title rises either side
// of the case; the title leaves as the watch takes the sheet's scale. Then
// the three views, the watch turning between them. On each, on its own
// clock, its centre lines and dimensions draw and its list comes in a row
// at a time; leaving it, they are erased. Last the reservation: the watch on
// to its front, in perspective, to the left; the closing over the title
// block, which comes in on its own clock, a row at a time.
export function buildSpecs(rig: SceneRig, section: HTMLElement) {
  const ending = document.querySelector<HTMLElement>("#finishes [data-close]")!;
  const finishesStage = ending.parentElement!;
  const sides = [...ending.querySelectorAll<HTMLElement>("p [data-lines]")];
  const stats = ending.querySelector<HTMLElement>("[data-stats]")!;
  const stage = section.querySelector<HTMLElement>("[data-stage]")!;
  const paper = section.querySelector<SVGSVGElement>("[data-crosses]")!;
  const veil = stage.querySelector<HTMLElement>("[data-veil]")!;
  const melt = stage.querySelector<HTMLElement>("[data-melt]")!;
  const title = stage.querySelector<HTMLElement>("[data-beat='title']")!;
  const nameLayer = section.querySelector<HTMLElement>("[data-beat='name']")!;
  const leaving = [...section.querySelectorAll<HTMLElement>("[data-leave]")];
  const counter = stage.querySelector<HTMLElement>("[data-counter]")!;
  const names = [...counter.children] as HTMLElement[];
  const lists = [...stage.querySelectorAll<HTMLElement>("[data-view]")];
  const reserve = stage.querySelector<HTMLElement>("[data-reserve]")!;
  const closing = reserve.querySelector<HTMLElement>("[data-beat]")!;
  const block = reserve.querySelector<HTMLElement>("[data-block]")!;
  const phone = matchMedia(PHONE).matches;
  const parts = [
    ...block.querySelectorAll<HTMLElement>(
      "[data-row], [data-entry], [data-note]",
    ),
  ];

  // Each dimension's lines and figure, and its four points for the rig to
  // project: the two measured, the line's two ends. Each view's centre
  // lines and their five: the centre, the ends across, the ends along.
  const points: number[][] = [];
  const { centre, reach } = SPECS.axes;
  const views = content.views.map((view, v) => {
    const { across, by, along } = reach[v];
    const off = (k: number, d: number) =>
      centre.map((c, i) => (i === k ? c + d : c));
    const axes: Axes = {
      first: points.length,
      lines: [
        ...stage.querySelector(`[data-axes='${v}']`)!.children,
      ] as SVGLineElement[],
      out: { p: 0 },
    };
    points.push(
      [...centre],
      off(across, -by),
      off(across, by),
      off(2, -along),
      off(2, along),
    );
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
    return { dimensions, rows, axes };
  });

  const state: SpecsState = {
    ortho: 0,
    sheet: 0,
    lay: 0,
    room: [0, 0],
    turn: 0,
    reserve: 0,
    points,
    marks: [],
  };
  rig.specs = state;

  // The veil solid under the header. The crosses on the nodes of a grid
  // as wide as the screen asks, symmetric about its centre, each knowing
  // what it lies under: the lists, the title block, the label (the title's
  // halves follow the case: draw() places them). Measured on refresh, not
  // on scroll.
  const px = (el: HTMLElement, name: string, value: number) =>
    el.style.setProperty(name, `${value}px`);
  const header = document.querySelector<HTMLElement>("header")!;
  const label = leaving.find((el) => el.dataset.leave === "0")!;
  const halves = leaving.filter((el) => el !== label);
  const BLOCK = 1 << views.length;
  const LABEL = BLOCK << 1;
  const TITLE = LABEL << 1;
  const { arm, clear } = SPECS.crosses;
  type Box = [number, number, number, number];
  const within = ([l, t, r, b]: Box, x: number, y: number) =>
    x > l - clear && x < r + clear && y > t - clear && y < b + clear;
  let crosses: Cross[] = [];
  let sizes: [number, number][] = [];
  // The crosses under what is shown go, the others come back.
  let showing = 0;
  const conceal = (bits: number, now = false) => {
    showing = bits;
    for (const cross of crosses) {
      const hidden = (cross.under & bits) !== 0;
      if (hidden === cross.hidden && !now) continue;
      cross.hidden = hidden;
      gsap.to(cross.path, {
        opacity: hidden ? 0 : 1,
        duration: now ? 0 : SPECS.crosses.fade,
        overwrite: true,
      });
    }
  };
  const boxOf = (el: HTMLElement): Box => {
    const frame = stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return [
      r.left - frame.left,
      r.top - frame.top,
      r.right - frame.left,
      r.bottom - frame.top,
    ];
  };
  const measure = () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    px(stage, "--solid", header.offsetHeight);
    // Phones: the watch's room between the closing and the block, a gap
    // off each (as the CSS gaps: clamp(1rem, 3svh, 1.75rem)).
    if (phone) {
      const gap = Math.min(28, Math.max(16, 0.03 * height));
      state.room = [
        closing.offsetTop + closing.offsetHeight + gap,
        block.offsetTop - gap,
      ];
    }
    px(stage, "--list", height - Math.min(...lists.map((l) => l.offsetTop)));
    // Phones part the closing from the block: the watch between them.
    const regions = [
      ...lists.map((list) => [list]),
      phone ? [closing, block] : [reserve],
      [label],
    ].map((els) => els.map(boxOf));
    sizes = halves.map((half) => [half.offsetWidth, half.offsetHeight]);
    const step = (SPECS.crosses.pitch * width) / SPECS.crosses.width;
    const nodes = (size: number) => {
      const first = size / 2 - Math.floor((size / 2 - arm) / step) * step;
      return Array.from(
        { length: Math.floor((size - arm - first) / step) + 1 },
        (_, i) => first + i * step,
      );
    };
    paper.replaceChildren();
    crosses = nodes(height).flatMap((y) =>
      nodes(width).map((x) => {
        const path = document.createElementNS(paper.namespaceURI, "path");
        const cx = Math.round(x) + 0.5;
        const cy = Math.round(y) + 0.5;
        path.setAttribute(
          "d",
          `M${cx - arm} ${cy}h${2 * arm}M${cx} ${cy - arm}v${2 * arm}`,
        );
        paper.append(path);
        const under = regions.reduce(
          (bits, boxes, k) =>
            boxes.some((box) => within(box, x, y)) ? bits | (1 << k) : bits,
          0,
        );
        return {
          path: path as SVGPathElement,
          x,
          y,
          under,
          hidden: false,
        };
      }),
    );
    stood = NaN;
    conceal(showing, true);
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

  // A view's centre lines, out from the centre each way.
  const placeAxes = ({ first, lines, out }: Axes) => {
    const m = state.marks;
    const i = 2 * first;
    lines.forEach((line, k) => {
      const ex = m[i + 2 + 2 * k];
      const ey = m[i + 3 + 2 * k];
      set(
        line,
        m[i],
        m[i + 1],
        m[i] + (ex - m[i]) * out.p,
        m[i + 1] + (ey - m[i + 1]) * out.p,
      );
    });
  };

  // Each view's clock: its centre lines out; its dimensions in turn, the
  // extension lines then the line end to end, the figure as it ends; its
  // rows one by one.
  const { draw: drawn, rows } = SPECS;
  const third = drawn.duration / 3;
  const clocks = views.map((view) => {
    const clock = gsap.timeline({ paused: true }).fromTo(
      view.axes.out,
      { p: 0 },
      {
        p: 1,
        duration: SPECS.axes.duration,
        ease: "power2.inOut",
        immediateRender: false,
        onUpdate: () => placeAxes(view.axes),
      },
      0,
    );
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
  const { views: pace, reserve: stop, title: words, exit } = SPECS;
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

  // The title either side of the case as it stands (the crosses under
  // it, while it is up); so the Finishes closing while it leaves (a
  // Finishes clock still running, a late choice, may have placed it by
  // this section's watch). The centre lines and dimensions shown (or being
  // erased) on the watch.
  const away = SPECS.title.gap * section.clientWidth;
  const aside = FINISHES.title.gap * section.clientWidth;
  let titled = false;
  // Phones: the title over and under the still case, read once it stands.
  let stood = NaN;
  let parting = false;
  const draw = () => {
    const [left, top, right, bottom] = rig.update();
    const y = (top + bottom) / 2;
    // On the halves, not the stage: a move restyles them alone.
    for (const half of halves) {
      px(half, "--case-left", left - away);
      px(half, "--case-right", right + away);
      px(half, "--case-y", y);
    }
    if (parting) {
      px(finishesStage, "--case-left", left - aside);
      px(finishesStage, "--case-right", right + aside);
      px(finishesStage, "--case-y", y);
    }
    if (titled && phone) {
      if (Math.round(y) !== stood) {
        stood = Math.round(y);
        px(nameLayer, "--case-y", y);
        const boxes = halves.map(boxOf);
        for (const cross of crosses) {
          const under = boxes.some((box) => within(box, cross.x, cross.y));
          cross.under = under ? cross.under | TITLE : cross.under & ~TITLE;
        }
      }
    } else if (titled) {
      const [[leadW, leadH], [lastW, lastH]] = sizes;
      const lead: Box = [
        left - away - leadW,
        y - leadH / 2,
        left - away,
        y + leadH / 2,
      ];
      const tail: Box = [
        right + away,
        y - lastH / 2,
        right + away + lastW,
        y + lastH / 2,
      ];
      for (const cross of crosses) {
        const under =
          within(lead, cross.x, cross.y) || within(tail, cross.x, cross.y);
        cross.under = under ? cross.under | TITLE : cross.under & ~TITLE;
      }
    }
    views.forEach((view, v) => {
      if (v === shown || clocks[v].progress() > 0) {
        view.dimensions.forEach(place);
        placeAxes(view.axes);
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
      titled = time >= words.at && time < words.out + words.leave;
      parting = time < exit.at + exit.length;
      draw();
      conceal(
        (shown >= 0 ? 1 << shown : 0) |
          (time >= stop.at + stop.rise ? BLOCK : 0) |
          (titled ? LABEL | TITLE : 0),
      );
    },
  });

  // The Finishes closing out: its lines to either side, its stats down.
  // Not rendered until reached: its timeline shows them first.
  const { ortho } = SPECS;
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
      [veil, melt],
      { opacity: 0 },
      { opacity: 1, duration: ortho.length, ease: ortho.ease },
      ortho.at,
    )
    .fromTo(
      paper,
      { opacity: 0 },
      { opacity: 1, duration: SPECS.crosses.length },
      SPECS.crosses.at,
    )
    .fromTo(
      leaving,
      { opacity: 1, x: 0 },
      {
        opacity: 0,
        x: (_, el: HTMLElement) =>
          `${Number(el.dataset.leave) * words.shift}vw`,
        duration: words.leave,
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
  // Phones lay the bracelet flat once the title over and under it has
  // gone, by the first view.
  if (phone) {
    const gone = words.out + words.leave;
    timeline.fromTo(
      state,
      { lay: 0 },
      { lay: 1, duration: pace.at - gone, ease: SPECS.sheet.ease },
      gone,
    );
  }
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
  const closed = beat(
    timeline,
    closing,
    stop.at + stop.rise,
    stop.at + stop.lit,
  );
  const splits = [
    ...beat(timeline, title, words.at, words.lit),
    ...beat(timeline, nameLayer, words.at, words.lit),
    ...closed,
  ];

  // Phones: as the page's foot comes, the closing's lines out of their
  // masks upwards; on the way back, up into them from below. On their own
  // clock, as Finishes' pick; in px (y), apart from the timeline's
  // yPercent, which a refresh renders again.
  const lines = closed.flatMap((part) => part.lines);
  const beyond = (_: number, line: HTMLElement) => 1.1 * line.offsetHeight;
  let foot: gsap.core.Tween | null = null;
  let gone = false;
  const toFoot = (out: boolean) => {
    if (!phone || out === gone) return;
    gone = out;
    const { rise: duration, stagger } = FINISHES.pick;
    foot?.kill();
    foot = out
      ? gsap.to(lines, {
          y: (i: number, line: HTMLElement) => -beyond(i, line),
          duration,
          stagger,
          ease: "power2.in",
        })
      : gsap.fromTo(
          lines,
          { y: beyond },
          { y: 0, duration, stagger, ease: TIME.text.ease },
        );
  };

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: () => `+=${SPECS.length * stage.offsetHeight}`,
    scrub: true,
    animation: timeline,
    onRefresh: measure,
  });
  setReserveStop(() => trigger.end);
  // Past the pin the stage leaves upwards; its veil stays under the header,
  // the melt (held to the screen) goes with it.
  const stay = gsap.fromTo(
    [veil, melt],
    { y: 0 },
    {
      y: (i) => (i ? -1 : 1) * stage.offsetHeight,
      ease: "none",
      scrollTrigger: {
        trigger: section,
        start: "bottom bottom",
        end: "bottom top",
        scrub: true,
        invalidateOnRefresh: true,
        onToggle: (self) => toFoot(self.isActive),
      },
    },
  );

  return () => {
    setReserveStop(null);
    trigger.kill();
    timeline.kill();
    stay.scrollTrigger?.kill();
    stay.kill();
    foot?.kill();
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
        paper,
        veil,
        melt,
        ...crosses.map((cross) => cross.path),
        title,
        nameLayer,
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
