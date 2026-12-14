import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PHONE } from "@/config/layout";
import { BRACELET } from "@/config/bracelet";
import { TIME } from "@/config/time";
import { STOPS } from "@/lib/bracelet-plan";
import type { BraceletState, SceneRig } from "@/lib/scene-rig";
import { beat } from "./beat";
import { lightPass } from "./light-pass";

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
  const pageVeil = movement.querySelector<HTMLElement>("[data-page-veil]")!;
  const intro = section.querySelector<HTMLElement>("[data-beat='intro']")!;
  const name = section.querySelector<HTMLElement>("[data-beat='name']")!;
  const sides = section.querySelector<HTMLElement>("[data-beat='halves']")!;
  const closeLines = section.querySelector<HTMLElement>("[data-closing]")!;
  const choose = closeLines.querySelector<HTMLElement>("[data-beat='choose']")!;
  const light = closeLines.querySelector<HTMLElement>("[data-beat='light']")!;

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

  // The light's pass over the watch facing the page, on its own clock: the
  // band from over the dial to under it; each word full as it passes.
  const pass = BRACELET.close.sweep;
  const { text } = TIME;
  const words = [...light.querySelectorAll<HTMLElement>("[data-lines]")];
  const sweep = lightPass(rig, pass.length);
  words.forEach((word, i) => {
    const full = pass.words[i] * pass.length;
    const rise = Math.min(full, 0.3);
    sweep.fromTo(
      word,
      { opacity: text.dim },
      { opacity: 1, duration: rise, ease: "sine.out" },
      full - rise,
    );
  });
  let swept = false;

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: () => {
      // The closing lines either side of the case, as it stands: its rim
      // is round, as wide as tall (the crown sits in the gap).
      const [left, top, , bottom] = rig.update();
      // The light's pass, once over its threshold; again after the way
      // back over it.
      if (state.close >= pass.at !== swept) {
        swept = !swept;
        if (swept) sweep.restart();
        else sweep.pause(0);
      }
      if (!state.close) return;
      closeLines.style.setProperty("--case-left", `${left}px`);
      closeLines.style.setProperty("--case-right", `${left + bottom - top}px`);
      closeLines.style.setProperty("--case-y", `${(top + bottom) / 2}px`);
    },
  });

  // Movement's closing: its halves out to either side, the stats sink;
  // on phones the page behind it goes too.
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
    )
    .to(
      pageVeil,
      { opacity: 0, duration: exit.length, ease: exit.ease },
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
  // bracelet (on phones the title with it, on to the intro). The intro's halves once the title on the ground has been
  // read; gone `gap` before the first stop's caption.
  // Phones read the title with the label, from the landing.
  const phone = matchMedia(PHONE).matches;
  const heading = intro.querySelector("h2")!;
  heading.toggleAttribute("data-lines", phone);
  // Phones set the name under the title, its lines as many as the width
  // makes.
  if (phone) {
    const foot = intro.offsetTop + heading.offsetTop + heading.offsetHeight;
    name.style.setProperty("--title-foot", `${foot}px`);
  }
  const opening = phone ? BRACELET.phone.intro : BRACELET.intro;
  const start = share([opening.at, 1]).at;
  const lit = share([opening.lit, 1]).at;
  const splits = [
    ...beat(timeline, intro, start, lit, opening.out),
    ...beat(timeline, name, start, lit, opening.out),
  ];
  const after = BRACELET.intro.halves;
  const firstCaption =
    travel.at + STOPS[0].dwell[0] * travel.length - BRACELET.stops.enter;
  splits.push(
    ...beat(timeline, sides, after.at, after.lit, firstCaption - after.gap),
  );

  // Each stop's caption as the camera slows there, its words lit through
  // the stop; gone as the camera moves on (the last stays, but on phones,
  // where the clasp rises into it, it goes before).
  const stage = section.firstElementChild as HTMLElement;
  STOPS.forEach((stop, k) => {
    const caption = stage.querySelector<HTMLElement>(
      `[data-stop="${stop.feature}"]`,
    )!;
    const [a, b] = stop.dwell.map((at) => travel.at + at * travel.length);
    const last = phone ? b - BRACELET.phone.leave : close.at;
    splits.push(
      ...beat(
        timeline,
        caption,
        a - BRACELET.stops.enter,
        a + (b - a) * 0.3,
        k < STOPS.length - 1 ? b : last,
      ),
    );
  });
  // The closing's lead as the bracelet closes, gone as the camera turns to
  // the front; the rest either side as the watch comes round to face the
  // page, dim until the light passes, staying for the next section.
  const closeAt = (share: number) => close.at + share * close.length;
  const [lead, leadOut] = close.lead.map(closeAt);
  const lines = closeAt(close.lines);
  splits.push(
    ...beat(timeline, choose, lead, lead, leadOut),
    ...beat(timeline, light, lines, lines),
  );

  const trigger = ScrollTrigger.create({
    trigger: section,
    start: "top top",
    // The beats; the stage stays pinned on through the hold.
    end: () => `+=${BRACELET.length * stage.offsetHeight}`,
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
    trigger.kill();
    load.kill();
    timeline.kill();
    sweep.kill();
    rig.sweep(0, 0);
    for (const split of splits) split.revert();
    gsap.set(pageVeil, { clearProps: "opacity" });
    name.style.removeProperty("--title-foot");
    gsap.set([...halves, stats, intro, name, sides, choose, light, ...words], {
      clearProps: "transform,opacity",
    });
    gsap.set(stage.querySelectorAll("[data-stop]"), { clearProps: "opacity" });
  };
}
