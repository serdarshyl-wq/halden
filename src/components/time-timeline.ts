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
    query<HTMLElement>(stage, `[data-beat="${name}"]`);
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

  const splits: SplitText[] = [];
  const lines = (el: Element) => {
    const split = SplitText.create(el, { type: "lines", mask: "lines" });
    splits.push(split);
    return split.lines;
  };

  const draw = () => {
    hero.style.setProperty("--sink", String(state.sink));
    hero.style.setProperty("--fade", String(state.fade));
    hero.style.setProperty("--center", String(state.center));
    backdrop.toggleAttribute("data-clear", state.fade >= 1);

    const targets = rig.update(state);
    callouts.forEach((callout, i) => {
      const value = callout.draw.value;
      const shown = value > 0;
      if (shown) {
        const [x, y] = callout.from;
        const [tx, ty] = targets[i];
        callout.path.setAttribute(
          "d",
          `M${x} ${y}H${x + line.elbow}L${tx} ${ty}`,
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
    const start = name === "settle" ? settle.end * 0.55 : at(name) + move * 0.6;
    const end = next(name) - text.out;
    const groups = queryAll(el, "[data-lines]").map(lines);
    timeline.set(el, { opacity: 1 }, start);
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
        start + i * text.in * 0.4,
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
