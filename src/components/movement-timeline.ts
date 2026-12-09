import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { INTRO } from "@/config/intro";
import { MOVEMENT, woundAt } from "@/config/movement";
import { TIME } from "@/config/time";
import content from "@/content/movement.json";
import type { MovementState, SceneRig } from "@/lib/scene-rig";
import { fitMeta } from "./feature";

gsap.registerPlugin(SplitText);

// Time's text timings, from shares of its pinned scroll to screens.
const { text } = TIME;
const screens = (share: number) => share * TIME.length;

// Builds the section's scrubbed timeline, in screens of its pinned
// scroll: Time's closing leaves, the watch turns on to its back as the page
// goes light, the title beat rises in and leaves; the lid comes off and the
// camera goes in along its path, past the four stops and their text, and
// back out to the closing. The header and counter take the colour that
// reads over what lies behind them.
export function buildMovement(rig: SceneRig, section: HTMLElement) {
  const root = document.documentElement;
  const time = document.querySelector<HTMLElement>("#time")!;
  const closing = time.querySelector<HTMLElement>("[data-closing]")!;
  const stats = time.querySelector<HTMLElement>("[data-stats]")!;
  const title = section.querySelector<HTMLElement>("[data-beat='title']")!;
  const stage = title.parentElement!;
  const stops = [...section.querySelectorAll<HTMLElement>("[data-stop]")];
  const close = section.querySelector<HTMLElement>("[data-beat='close']")!;
  const counter = section.querySelector<HTMLElement>("[data-counter]")!;
  const digits = counter.querySelector<HTMLElement>("[data-digits]")!;
  const control = section.querySelector<HTMLElement>("[data-stop] button")!;
  const zones = [
    ...document.querySelectorAll<HTMLElement>("header [data-tone]"),
    counter,
  ];
  const tones = [...zones, ...stops];
  const veil = section.querySelector<HTMLElement>("[data-veil]")!;
  const veiled = { level: 0 };
  fitMeta(section);
  const mark = zones[1];
  const { lid, path, text: stopText, closing: end } = MOVEMENT;
  const onPath = (at: number) => path.at + at;
  // When the balance's text is up (timeline time), set with the beats.
  let shown = [0, 0];

  const state: MovementState = {
    back: 0,
    view: 0,
    open: 0,
    finish: 0,
    theme: 0,
    shadow: 0,
    lid: 0,
    path: 0,
  };
  rig.movement = state;

  // The title follows the case, split either side of it, level with it; so
  // does Time's closing, held right of it as the turn widens it.
  const gap = MOVEMENT.title.gap * section.clientWidth;
  const closingGap = TIME.closing.gap * section.clientWidth;
  const draw = () => {
    root.style.setProperty("--theme", String(state.theme));
    const [left, top, right, bottom] = rig.update();
    stage.style.setProperty("--case-left", `${left - gap}px`);
    stage.style.setProperty("--case-right", `${right + gap}px`);
    stage.style.setProperty("--case-y", `${(top + bottom) / 2}px`);
    closing.style.setProperty("--closing-x", `${right + closingGap}px`);
    closing.style.setProperty("--closing-y", `${(top + bottom) / 2}px`);
    // Off the path the bracelet stands behind the mark: light over it.
    const along = state.path > 0 && state.path < path.length;
    const inside = timeline.progress() > 0 && timeline.progress() < 1;
    tones.forEach((el, i) => {
      const tone = along
        ? rig.tone[Math.min(i, rig.tone.length - 1)]
        : inside && el === mark
          ? 0
          : undefined;
      if (tone === undefined) el.style.removeProperty("--theme");
      else el.style.setProperty("--theme", String(tone));
    });
    count(woundAt(state.path));
    // The veil only where the text is light, over the movement.
    const textTone = rig.tone[rig.tone.length - 1];
    veil.style.opacity = String(along ? veiled.level * (1 - textTone) : 0);
    const t = timeline.time();
    control.inert = t < shown[0] || t > shown[1];
  };

  // The counter rolls to each step of hours, up or down with the scroll:
  // the old value leaves through its window, the new one comes in.
  // New values from a clean copy: a moved one carries its transform.
  let current = digits;
  let hours = Number(current.textContent);
  const template = digits.cloneNode() as HTMLElement;
  template.removeAttribute("style");
  const count = (wound: number) => {
    const step = INTRO.counterStep;
    const next = Math.floor((wound * INTRO.hours) / step) * step;
    if (next === hours) return;
    const up = next > hours ? 1 : -1;
    hours = next;
    const leaving = current;
    const coming = template.cloneNode() as HTMLElement;
    coming.textContent = String(next).padStart(2, "0");
    leaving.after(coming);
    current = coming;
    const motion = { duration: 0.6, ease: "expo.out" };
    gsap.to(leaving, {
      ...motion,
      yPercent: -120 * up,
      onComplete: () => leaving.remove(),
    });
    gsap.fromTo(coming, { yPercent: 100 * up }, { ...motion, yPercent: 0 });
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
    .set(title, { opacity: 0 }, leave + MOVEMENT.title.out);

  // The lid comes off and the camera goes in; the lid goes back on as the
  // camera comes back to the back shot.
  timeline
    .to(state, { lid: 1, duration: lid.length }, lid.at)
    .to(state, { path: path.length, duration: path.length }, path.at)
    .to(state, { lid: 0, duration: lid.back }, path.at + path.length - lid.back)
    .set({}, {}, MOVEMENT.length);

  // A beat of text, as Time's: its lines rise out of their masks in turn,
  // a line of words lights word by word to `lit`, then the meta rises in;
  // all leave upwards at `out` (if any).
  const beat = (el: HTMLElement, start: number, lit: number, out?: number) => {
    const parts = [...el.querySelectorAll("[data-lines]")].map((line) =>
      SplitText.create(line, {
        type: line.hasAttribute("data-words") ? "lines,words" : "lines",
        mask: "lines",
      }),
    );
    splits.push(...parts);
    const meta = el.querySelectorAll("[data-meta]");
    timeline.set(el, { opacity: 1 }, start);
    parts.forEach((part, i) => {
      const rise = start + i * screens(text.step);
      timeline.fromTo(
        part.lines,
        { yPercent: 110 },
        {
          yPercent: 0,
          duration: screens(text.in),
          stagger: screens(text.stagger),
          ease: text.ease,
        },
        rise,
      );
      if (part.words.length) {
        timeline.fromTo(
          part.words,
          { opacity: text.dim },
          {
            opacity: 1,
            duration: (lit - rise) * 0.3,
            stagger: { amount: (lit - rise) * 0.7 },
          },
          rise,
        );
      }
      if (out !== undefined) {
        timeline.to(
          part.lines,
          {
            yPercent: -110,
            duration: screens(text.out),
            stagger: screens(text.stagger) / 2,
            ease: "power2.in",
          },
          out,
        );
      }
    });
    if (meta.length) {
      timeline.fromTo(
        meta,
        { opacity: 0, yPercent: 100 },
        {
          opacity: 1,
          yPercent: 0,
          duration: screens(text.meta),
          stagger: screens(text.stagger),
          ease: text.ease,
        },
        lit,
      );
      if (out !== undefined) {
        timeline.to(
          meta,
          {
            opacity: 0,
            yPercent: -100,
            duration: screens(text.out),
            ease: "power2.in",
          },
          out,
        );
      }
    }
    if (out !== undefined) {
      timeline.set(el, { opacity: 0 }, out + screens(text.out));
    }
  };

  // The stops' text: in ahead of the camera, lit through the stop, out as
  // it leaves. The slow control works while the balance's is up.
  MOVEMENT.stops.forEach((stop, i) => {
    const start = onPath(
      stop.from + (stopText.late[stop.name] ?? -stopText.before),
    );
    const out = onPath(stop.to + stopText.after);
    beat(stops[i], start, start + (out - start) * text.lit, out);
    if (stop.name === "balance") shown = [start, out];
    timeline
      .to(veiled, { level: 1, duration: screens(text.in) }, start)
      .to(veiled, { level: 0, duration: screens(text.out) }, out);
  });

  // The counter comes in as the lid lifts and stays; the closing rises
  // either side of the case as the camera comes back, the stats after it,
  // counting up.
  timeline.fromTo(
    counter,
    { opacity: 0 },
    { opacity: 1, duration: screens(text.in) },
    MOVEMENT.counter.at,
  );
  // The last stat, the power reserve, takes the counter's number: it moves
  // from the corner into the stat's place (measured before any stat moves)
  // as the counter's words fade, then hands over to the stat's own.
  const statEls = [...close.querySelectorAll<HTMLElement>("[data-stat]")];
  const slot = statEls.length - 1;
  const number = counter.querySelector<HTMLElement>("[data-number]")!;
  const words = counter.querySelectorAll<HTMLElement>("[data-fade]");
  const target = statEls[slot].querySelector<HTMLElement>("[data-count]")!;
  const from = number.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const scale =
    parseFloat(getComputedStyle(target).fontSize) /
    parseFloat(getComputedStyle(number).fontSize);
  const closeAt = onPath(path.length - end.rise);
  beat(close, closeAt, closeAt + end.rise);
  const handAt = closeAt + end.stats + slot * end.step;
  timeline
    .to(words, { opacity: 0, duration: end.count / 2 }, handAt)
    .to(
      number,
      {
        x: to.left - from.left,
        y: to.bottom - from.bottom,
        scale,
        duration: end.count,
        ease: "power2.inOut",
      },
      handAt,
    )
    .fromTo(
      target,
      { opacity: 0 },
      { opacity: 1, duration: 0.01 },
      handAt + end.count,
    )
    .set(number, { opacity: 0 }, handAt + end.count);
  statEls.forEach((stat, i) => {
    const start = closeAt + end.stats + i * end.step;
    const { value } = content.stats[i];
    timeline.fromTo(
      stat,
      { opacity: 0, yPercent: 30 },
      { opacity: 1, yPercent: 0, duration: end.count, ease: text.ease },
      start,
    );
    if (typeof value !== "number" || i === slot) return;
    const figure = stat.querySelector<HTMLElement>("[data-count]")!;
    const shownValue = { value: 0 };
    timeline.to(
      shownValue,
      {
        value,
        duration: end.count,
        ease: "power2.out",
        onUpdate: () => {
          figure.textContent = String(Math.round(shownValue.value));
        },
      },
      start,
    );
  });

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
    gsap.set(
      [
        closing,
        stats,
        ...meta,
        ...stops,
        close,
        counter,
        number,
        target,
        veil,
        ...words,
      ],
      {
        clearProps: "transform,opacity",
      },
    );
    for (const el of tones) el.style.removeProperty("--theme");
    control.inert = false;
    root.style.removeProperty("--theme");
  };
}
