import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { type Shot, TIME, watchPoint } from "@/config/time";
import content from "@/content/time.json";
import type { TimeRig, TimeState } from "@/lib/time-rig";

gsap.registerPlugin(SplitText);

const { beats, move, text, line } = TIME;
type Beat = (typeof beats)[number]["name"];

const shot = ({ at, ...rest }: Shot) => {
  const [px, py, pz] = watchPoint(at);
  return { px, py, pz, ...rest };
};

const pad = (n: number) => String(n).padStart(2, "0");

// The visitor's time: dial reading (hours) and the 24-hour label.
function localTime() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  return {
    reading: (hours % 12) + minutes / 60 + now.getSeconds() / 3600,
    label: `${pad(hours)}:${pad(minutes)} ${TIME.localTime}`,
  };
}

// Where the segment from (sx, sy) to (tx, ty) first meets a convex outline;
// the start itself when it does not (it is already inside).
function edge(
  outline: [number, number][],
  sx: number,
  sy: number,
  tx: number,
  ty: number,
): [number, number] {
  const dx = tx - sx;
  const dy = ty - sy;
  let t = Infinity;
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    const ex = bx - ax;
    const ey = by - ay;
    const den = dx * ey - dy * ex;
    if (!den) return;
    const s = ((ax - sx) * ey - (ay - sy) * ex) / den;
    const u = ((ax - sx) * dy - (ay - sy) * dx) / den;
    if (s >= 0 && s <= 1 && u >= 0 && u <= 1) t = Math.min(t, s);
  });
  return t === Infinity ? [sx, sy] : [sx + dx * t, sy + dy * t];
}

const query = <T extends Element>(root: Element, selector: string) =>
  root.querySelector<T>(selector)!;
const queryAll = <T extends Element>(root: Element, selector: string) => [
  ...root.querySelectorAll<T>(selector),
];

// Builds the section's one scrubbed timeline: backdrop, watch, camera, text,
// callouts and stats. Layout is read here, once; the update writes only.
export function buildTime(
  rig: TimeRig,
  section: HTMLElement,
  debug: HTMLElement | null,
) {
  const hero = document.querySelector<HTMLElement>("[data-hero]")!;
  const backdrop = query<HTMLElement>(hero, "[data-backdrop]");
  const stage = query<HTMLElement>(section, "[data-time-stage]");
  const block = (name: Beat) =>
    query<HTMLElement>(section, `[data-beat="${name}"]`);
  const at = (name: Beat) => beats.find((beat) => beat.name === name)!.at;
  const next = (name: Beat) => {
    const i = beats.findIndex((beat) => beat.name === name);
    return beats[i + 1]?.at ?? 1;
  };

  const local = localTime();
  const state: TimeState = {
    sink: 0,
    fade: 0,
    center: 0,
    settle: 0,
    turn: 0,
    local: local.reading,
    toLocal: 0,
    advance: 0,
    reserve: rig.reserve,
    ...shot(TIME.shots.settle),
  };
  const clock = stage.querySelector<HTMLElement>("[data-local-time]");
  if (clock) clock.textContent = local.label;

  // Callouts: from beside each feature title to its part of the watch.
  const callouts = (["hand", "dial", "reserve"] as const).map((name) => {
    const title = query<HTMLElement>(block(name), "h3");
    const box = title.getBoundingClientRect();
    const origin = stage.getBoundingClientRect();
    return {
      from: [
        box.right - origin.left + line.gap,
        box.top - origin.top + box.height / 2,
      ],
      path: query<SVGPathElement>(stage, `[data-callout="${name}"] path`),
      dot: query<SVGGElement>(stage, `[data-callout="${name}"] g`),
      draw: { value: 0 },
      shown: false,
    };
  });

  const stats = queryAll<HTMLElement>(stage, "[data-stat]").map((el, i) => ({
    el,
    number: query<HTMLElement>(el, "[data-count]"),
    to: content.stats[i].value,
    count: { value: 0 },
    shown: "",
  }));

  // Meta lines that would not fit on one line stack.
  for (const list of queryAll<HTMLElement>(stage, "[data-meta-list]")) {
    list.removeAttribute("data-stack");
    list.toggleAttribute("data-stack", list.scrollWidth > list.clientWidth);
  }

  // Lines in masks; [data-words] lines are split into words too.
  const splits: SplitText[] = [];
  const split = (el: Element) => {
    const words = el.hasAttribute("data-words");
    const done = SplitText.create(el, {
      type: words ? "lines,words" : "lines",
      mask: "lines",
    });
    splits.push(done);
    return done;
  };

  const draw = () => {
    hero.style.setProperty("--sink", String(state.sink));
    hero.style.setProperty("--fade", String(state.fade));
    hero.style.setProperty("--center", String(state.center));
    backdrop.toggleAttribute("data-clear", state.fade >= 1);

    const { targets, outline } = rig.update(state);
    callouts.forEach((callout, i) => {
      const value = callout.draw.value;
      const shown = value > 0;
      if (shown) {
        // The line stops at the case's edge; only the dot sits on the part.
        const [x, y] = callout.from;
        const [tx, ty] = targets[i];
        const [ex, ey] = edge(outline, x + line.elbow, y, tx, ty);
        callout.path.setAttribute(
          "d",
          `M${x} ${y}H${x + line.elbow}L${ex} ${ey}`,
        );
        callout.path.setAttribute("stroke-dashoffset", String(1 - value));
        callout.dot.setAttribute(
          "transform",
          `translate(${tx} ${ty}) scale(${gsap.utils.clamp(0, 1, (value - 0.85) / 0.15)})`,
        );
      }
      if (shown !== callout.shown) {
        callout.shown = shown;
        callout.path.parentElement!.toggleAttribute("data-shown", shown);
      }
    });

    for (const stat of stats) {
      const value = String(Math.round(stat.count.value));
      if (value !== stat.shown) stat.number.textContent = stat.shown = value;
    }

    if (debug) {
      const progress = timeline.progress();
      const beat = beats.findLast((b) => progress >= b.at) ?? beats[0];
      debug.textContent = `${beat.name} ${(progress * 100).toFixed(1)}%`;
    }
  };

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: draw,
  });

  // Leaving the hero: the backdrop sinks and fades, the watch settles facing
  // the camera, the canvas centres on it and the hand goes to the local time.
  const { backdrop: away, settle } = TIME;
  timeline
    .to(state, { sink: 1, duration: away.end, ease: away.ease }, 0)
    .to(state, { fade: 1, duration: away.fade }, away.end - away.fade)
    .to(
      state,
      { center: 1, settle: 1, duration: settle.end, ease: settle.ease },
      0,
    )
    .to(state, { toLocal: 1, duration: settle.end, ease: "power2.inOut" }, 0)
    .to(state, { advance: TIME.advance, duration: 1 }, 0);

  // Camera: into each beat's shot, then a slow drift closer until the next.
  for (const { name } of beats) {
    const target = shot(TIME.shots[name]);
    const arrive = name === "settle" ? settle.end : at(name) + move;
    if (name !== "settle") {
      timeline.to(
        state,
        { ...target, duration: move, ease: "power2.inOut" },
        at(name),
      );
    }
    timeline.to(
      state,
      {
        distance: target.distance * (1 - TIME.drift),
        ...(name === "dial" && { azimuth: TIME.glide }),
        duration: next(name) - arrive,
        ease: "sine.inOut",
      },
      arrive,
    );
  }

  // Text: each beat's lines rise in once its camera has nearly arrived and
  // leave upwards just before the next beat moves.
  for (const { name } of beats) {
    const el = block(name);
    const start = name === "settle" ? away.end : at(name) + move * 0.6;
    const end = next(name) - text.out;
    const parts = queryAll(el, "[data-lines]").map(split);
    const groups = parts.map((part) => part.lines);
    timeline.set(el, { opacity: 1 }, start);

    // A feature's line lights word by word through the first part of the
    // beat; then its meta rises in, item by item, and leaves with the text.
    const words = parts.flatMap((part) => part.words);
    const meta = queryAll(el, "[data-meta]");
    const lit = at(name) + (next(name) - at(name)) * text.lit;
    if (words.length) {
      const from = start + text.step;
      timeline.fromTo(
        words,
        { opacity: text.dim },
        {
          opacity: 1,
          duration: (lit - from) * 0.3,
          stagger: { amount: (lit - from) * 0.7 },
        },
        from,
      );
    }
    if (meta.length) {
      timeline
        .fromTo(
          meta,
          { opacity: 0, yPercent: 100 },
          {
            opacity: 1,
            yPercent: 0,
            duration: text.meta,
            stagger: text.stagger,
            ease: text.ease,
          },
          lit,
        )
        .to(
          meta,
          {
            opacity: 0,
            yPercent: -100,
            duration: text.out,
            ease: "power2.in",
          },
          end,
        );
    }
    groups.forEach((group, i) => {
      timeline.fromTo(
        group,
        { yPercent: 110 },
        {
          yPercent: 0,
          duration: text.in,
          stagger: text.stagger,
          ease: text.ease,
        },
        start + i * text.step,
      );
      if (name !== "close") {
        timeline.to(
          group,
          {
            yPercent: -110,
            duration: text.out,
            stagger: text.stagger / 2,
            ease: "power2.in",
          },
          end,
        );
      }
    });
    if (name !== "close") timeline.set(el, { opacity: 0 }, next(name));
  }

  // Callouts draw as the camera arrives and retract before the text goes.
  callouts.forEach((callout, i) => {
    const name = (["hand", "dial", "reserve"] as const)[i];
    timeline
      .to(
        callout.draw,
        { value: 1, duration: line.draw, ease: line.ease },
        at(name) + move * 0.75,
      )
      .to(
        callout.draw,
        { value: 0, duration: line.draw, ease: line.ease },
        next(name) - text.out - line.draw,
      );
  });

  // Power reserve: drops low as the camera comes in, then fills until the
  // callout retracts.
  timeline
    .to(
      state,
      { reserve: TIME.reserve.from, duration: move, ease: "power2.inOut" },
      at("reserve"),
    )
    .to(
      state,
      {
        reserve: TIME.reserve.full,
        duration: next("reserve") - text.out - line.draw - at("reserve") - move,
        ease: "power1.inOut",
      },
      at("reserve") + move,
    );

  // Closing: the watch starts to turn towards its back; the stats count up.
  const turnAt = at("close") + move * 0.8;
  timeline.to(
    state,
    { turn: TIME.turn, duration: 1 - turnAt, ease: "power1.in" },
    turnAt,
  );
  stats.forEach((stat, i) => {
    const start = TIME.stats.at + i * TIME.stats.step;
    timeline
      .fromTo(
        stat.el,
        { opacity: 0, yPercent: 30 },
        {
          opacity: 1,
          yPercent: 0,
          duration: TIME.stats.count,
          ease: text.ease,
        },
        start,
      )
      .to(
        stat.count,
        { value: stat.to, duration: TIME.stats.count, ease: "power2.out" },
        start,
      );
  });
  timeline.set({}, {}, 1);

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    animation: timeline,
    // The hand reads the time at the moment the section is entered.
    onToggle: ({ isActive }) => {
      if (!isActive) return;
      const now = localTime();
      state.local = now.reading;
      if (clock) clock.textContent = now.label;
    },
  });
  draw();

  return () => {
    trigger.kill();
    timeline.kill();
    for (const split of splits) split.revert();
  };
}
