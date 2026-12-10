import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BRACELET } from "@/config/bracelet";
import { STOPS } from "@/lib/bracelet-plan";
import type { BraceletState, SceneRig } from "@/lib/scene-rig";
import { beat, screens } from "./beat";

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// Movement's closing leaves; the watch rolls over on to its dial, gold now,
// its bracelet laid flat, and the camera comes down on to the bracelet
// and along it to the clasp: the title on the ground, then the intro
// either side, then the stops.
export function buildBracelet(rig: SceneRig, section: HTMLElement) {
  const movement = document.querySelector<HTMLElement>("#movement")!;
  const closing = movement.querySelector<HTMLElement>("[data-closing]")!;
  const halves = [...closing.children] as HTMLElement[];
  const stats = movement.querySelector<HTMLElement>(
    "[data-beat='close'] [data-stats]",
  )!;
  const intro = section.querySelector<HTMLElement>("[data-beat='intro']")!;
  const sides = section.querySelector<HTMLElement>("[data-beat='halves']")!;
  const closeLines = section.querySelector<HTMLElement>("[data-closing]")!;

  const state: BraceletState = {
    fly: 0,
    gold: 0,
    flat: 0,
    back: 0,
    shadow: 0,
    land: 0,
    travel: 0,
    arrive: 0,
    close: 0,
    wrap: 0,
  };
  rig.bracelet = state;

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: () => {
      // The closing lines either side of the case, as it stands: its rim
      // is round, as wide as tall (the crown sits in the gap).
      const [left, top, , bottom] = rig.update();
      if (!state.close) return;
      closeLines.style.setProperty("--case-left", `${left}px`);
      closeLines.style.setProperty("--case-right", `${left + bottom - top}px`);
      closeLines.style.setProperty("--case-y", `${(top + bottom) / 2}px`);
    },
  });

  // Movement's closing: its halves out to either side, the stats sink.
  const { exit, fly, travel, arrive, close } = BRACELET;
  timeline
    .fromTo(
      halves,
      { x: 0, opacity: 1 },
      {
        x: (i) => `${(i ? 1 : -1) * exit.shift}vw`,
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

  // The way down, and what changes along it (shares of it).
  const share = ([from, to]: readonly [number, number]) => ({
    at: fly.at + from * fly.length,
    duration: (to - from) * fly.length,
  });
  const along = (
    key: keyof BraceletState,
    range: readonly [number, number],
  ) => {
    const { at, duration } = share(range);
    timeline.to(state, { [key]: 1, duration, ease: "sine.inOut" }, at);
  };
  timeline.to(state, { fly: 1, duration: fly.length, ease: fly.ease }, fly.at);
  along("gold", fly.gold);
  along("flat", fly.flat);
  along("back", fly.backShadow);
  along("shadow", fly.shadow);
  along("land", fly.land);

  // Along the bracelet, then over the clasp.
  timeline
    .to(state, { travel: 1, duration: travel.length }, travel.at)
    .to(
      state,
      { arrive: 1, duration: arrive.length, ease: arrive.ease },
      arrive.at,
    )
    .to(state, { close: 1, duration: close.length, ease: "none" }, close.at);

  // The closing, and what changes along it (shares of it).
  const closeShare = ([from, to]: readonly [number, number]) => ({
    at: close.at + from * close.length,
    duration: (to - from) * close.length,
  });
  for (const [key, range, value] of [
    ["land", close.land, 0],
    ["shadow", close.shadow, 0],
    ["wrap", close.wrap, 1],
  ] as const) {
    const { at, duration } = closeShare(range);
    timeline.to(state, { [key]: value, duration, ease: "sine.inOut" }, at);
  }
  timeline.set({}, {}, BRACELET.length);

  // The label as the camera comes down; gone as it sets off along the
  // bracelet. The intro's halves once the title on the ground has been
  // read; gone `gap` before the first stop's caption.
  const start = share([BRACELET.intro.at, 1]).at;
  const lit = share([BRACELET.intro.lit, 1]).at;
  const splits = beat(timeline, intro, start, lit, BRACELET.intro.out);
  const after = BRACELET.intro.halves;
  const firstCaption =
    travel.at + STOPS[0].dwell[0] * travel.length - BRACELET.stops.enter;
  splits.push(
    ...beat(timeline, sides, after.at, after.lit, firstCaption - after.gap),
  );

  // Each stop's caption as the camera slows there, its words lit through
  // the stop; gone as the camera moves on (the last stays). Its leader
  // with it, drawn each frame from the caption's inner edge to what it
  // names.
  const stage = section.firstElementChild as HTMLElement;
  const box = stage.getBoundingClientRect();
  const leaders = [...stage.querySelectorAll<SVGGElement>("[data-leader]")];
  const shown = STOPS.map(() => ({ value: 0 }));
  const from = STOPS.map((stop, k) => {
    const caption = stage.querySelector<HTMLElement>(
      `[data-stop="${stop.feature}"]`,
    )!;
    const [a, b] = stop.dwell.map((at) => travel.at + at * travel.length);
    const out = k < STOPS.length - 1 ? b : close.at;
    splits.push(
      ...beat(
        timeline,
        caption,
        a - BRACELET.stops.enter,
        a + (b - a) * 0.3,
        out,
      ),
    );
    timeline.to(
      shown[k],
      { value: 1, duration: screens(0.03) },
      a - BRACELET.stops.enter / 2,
    );
    timeline.to(shown[k], { value: 0, duration: screens(0.02) }, out);
    const rect = caption.getBoundingClientRect();
    const line = caption.querySelector("[data-words]")!.getBoundingClientRect();
    const gap = 24;
    return [
      (stop.side > 0 ? rect.left - gap : rect.right + gap) - box.left,
      line.top + line.height / 2 - box.top,
    ];
  });
  // The closing lines as the watch comes round to face the page; they
  // stay for the next section.
  splits.push(
    ...beat(
      timeline,
      closeLines,
      close.at + close.lines * close.length,
      close.at + close.lit * close.length,
    ),
  );

  const offFrame = rig.onFrame(() => {
    leaders.forEach((leader, k) => {
      const at = shown[k].value > 0 ? rig.stopPoint(k) : null;
      leader.style.opacity = at ? String(shown[k].value) : "0";
      if (!at) return;
      const [shade, line, dot] = leader.children;
      for (const stroke of [shade, line]) {
        stroke.setAttribute("x1", String(from[k][0]));
        stroke.setAttribute("y1", String(from[k][1]));
        stroke.setAttribute("x2", String(at[0]));
        stroke.setAttribute("y2", String(at[1]));
      }
      dot.setAttribute("cx", String(at[0]));
      dot.setAttribute("cy", String(at[1]));
    });
  });

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    end: "bottom bottom",
    scrub: true,
    animation: timeline,
  });
  // The long bracelet loads once Movement is on screen.
  const load = ScrollTrigger.create({
    trigger: movement,
    start: "top bottom",
    end: "max",
    once: true,
    onEnter: () => rig.road(),
  });

  return () => {
    offFrame();
    trigger.kill();
    load.kill();
    timeline.kill();
    for (const split of splits) split.revert();
    gsap.set([...halves, stats, intro, sides, closeLines, ...leaders], {
      clearProps: "transform,opacity",
    });
    gsap.set(stage.querySelectorAll("[data-stop]"), { clearProps: "opacity" });
  };
}
