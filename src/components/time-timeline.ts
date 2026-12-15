import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { PHONE } from "@/config/layout";
import { type Shot, TIME, TURN_AT, watchPoint } from "@/config/time";
import content from "@/content/time.json";
import type { SceneRig, TimeState } from "@/lib/scene-rig";
import { fitMeta } from "./feature";

gsap.registerPlugin(SplitText);

const { beats, move, text } = TIME;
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

// Builds the section's one scrubbed timeline: backdrop, watch, camera, text
// and stats. Layout is read here, once; the update writes only.
export function buildTime(
  rig: SceneRig,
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

  // Phones share the screen in halves: their own shots where they have them,
  // their text later into each move.
  const phone = matchMedia(PHONE).matches;
  const shots = phone ? { ...TIME.shots, ...TIME.phone.shots } : TIME.shots;
  const riseShare = phone ? TIME.phone.rise : 0.6;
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
  rig.time = state;
  const clock = stage.querySelector<HTMLElement>("[data-local-time]");
  if (clock) clock.textContent = local.label;

  const stats = queryAll<HTMLElement>(stage, "[data-stat]").map((el, i) => ({
    el,
    number: query<HTMLElement>(el, "[data-count]"),
    to: content.stats[i].value,
    count: { value: 0 },
    shown: "",
  }));

  fitMeta(stage);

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

  // The closing sentence follows the case: `gap` right of it, level with it.
  const closing = query<HTMLElement>(stage, "[data-closing]");
  const gap = TIME.closing.gap * stage.clientWidth;
  // Phones: the name's foot on the case's top, where the bracelet meets it.
  const label = query<HTMLElement>(section, ".time-label");
  let caseTop = NaN;

  const draw = () => {
    backdrop.style.setProperty("--sink", String(state.sink));
    backdrop.style.setProperty("--fade", String(state.fade));
    backdrop.style.setProperty("--center", String(state.center));
    backdrop.toggleAttribute("data-clear", state.fade >= 1);

    const [, top, right, bottom] = rig.update();
    closing.style.setProperty("--closing-x", `${right + gap}px`);
    closing.style.setProperty("--closing-y", `${(top + bottom) / 2}px`);
    if (phone && Math.round(top) !== caseTop) {
      caseTop = Math.round(top);
      label.style.setProperty("--case-top", `${caseTop}px`);
    }

    for (const stat of stats) {
      const value = String(Math.round(stat.count.value));
      if (value !== stat.shown) stat.number.dataset.text = stat.shown = value;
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
    const target = shot(shots[name]);
    const arrive = name === "settle" ? settle.end : at(name) + move;
    // The settle's from the hero's (only a phone's differs), as the watch
    // settles.
    timeline.to(
      state,
      {
        ...target,
        duration: arrive - at(name),
        ease: name === "settle" ? settle.ease : TIME.moveEase,
      },
      at(name),
    );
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

  // Closing: the turn starts as the camera settles (power1.in); the second
  // line of its sentence comes in as the turn passes `closing.second`.
  const second =
    TURN_AT + (1 - TURN_AT) * Math.sqrt(TIME.closing.second / TIME.turn);

  // Text: each beat's lines rise in once its camera has nearly arrived and
  // leave upwards just before the next beat moves.
  for (const { name } of beats) {
    const el = block(name);
    const start =
      name === "settle"
        ? away.end
        : at(name) + move * (name === "close" ? TIME.closing.rise : riseShare);
    const end = next(name) - text.out;
    const parts = queryAll(el, "[data-lines]").map(split);
    const groups = parts.map((part) => part.lines);
    const rise = (i: number) =>
      name === "close" ? [start, second][i] : start + i * text.step;
    timeline.set(el, { opacity: 1 }, start);

    // A line with words lights word by word: a feature's through the first
    // part of its beat, the closing's each from its rise to the next or the
    // end. Then a feature's meta rises in, item by item, and leaves with the
    // text.
    const meta = queryAll(el, "[data-meta]");
    const lit = at(name) + (next(name) - at(name)) * text.lit;
    parts
      .filter((part) => part.words.length)
      .forEach((part, i) => {
        const from = name === "close" ? rise(i) : start + text.step;
        const to = name === "close" ? (rise(i + 1) ?? 1) : lit;
        timeline.fromTo(
          part.words,
          { opacity: text.dim },
          {
            opacity: 1,
            duration: (to - from) * 0.3,
            stagger: { amount: (to - from) * 0.7 },
          },
          from,
        );
      });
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
          duration: Math.min(text.in, 1 - rise(i)),
          stagger: text.stagger,
          ease: text.ease,
        },
        rise(i),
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

  // Power reserve: drops low as the camera comes in, then fills until the
  // text leaves.
  timeline
    .to(
      state,
      { reserve: TIME.reserve.from, duration: move, ease: TIME.moveEase },
      at("reserve"),
    )
    .to(
      state,
      {
        reserve: TIME.reserve.full,
        duration: next("reserve") - text.out - at("reserve") - move,
        ease: "power1.inOut",
      },
      at("reserve") + move,
    );

  // Closing: the watch starts to turn towards its back; the stats count up.
  timeline.to(
    state,
    { turn: TIME.turn, duration: 1 - TURN_AT, ease: "power1.in" },
    TURN_AT,
  );
  // On phones the frame follows it from the camera's arrival, keeping it
  // centred as its bracelet comes round.
  if (phone) {
    timeline.to(
      state,
      { x: TIME.phone.turnX, duration: 1 - at("close") - move },
      at("close") + move,
    );
  }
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
    // The beats; the stage stays pinned on through the hold.
    end: () => `+=${TIME.length * stage.offsetHeight}`,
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
    label.style.removeProperty("--case-top");
  };
}
