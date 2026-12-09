import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BRACELET } from "@/config/bracelet";
import type { BraceletState, SceneRig } from "@/lib/scene-rig";
import { beat } from "./beat";

// Builds the section's scrubbed timeline, in screens of its pinned scroll:
// Movement's closing leaves; the watch rolls over on to its dial, gold now,
// its bracelet laid flat, and the camera comes down on to the bracelet
// as the intro stands either side; then along the bracelet to the clasp.
export function buildBracelet(rig: SceneRig, section: HTMLElement) {
  const movement = document.querySelector<HTMLElement>("#movement")!;
  const closing = movement.querySelector<HTMLElement>("[data-closing]")!;
  const halves = [...closing.children] as HTMLElement[];
  const stats = movement.querySelector<HTMLElement>(
    "[data-beat='close'] [data-stats]",
  )!;
  const intro = section.querySelector<HTMLElement>("[data-beat='intro']")!;

  const state: BraceletState = {
    fly: 0,
    gold: 0,
    flat: 0,
    back: 0,
    shadow: 0,
    land: 0,
    travel: 0,
    arrive: 0,
  };
  rig.bracelet = state;

  const timeline = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate: () => rig.update(),
  });

  // Movement's closing: its halves out to either side, the stats sink.
  const { exit, fly, travel, arrive } = BRACELET;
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
    .to(
      state,
      { travel: 1, duration: travel.length, ease: travel.ease },
      travel.at,
    )
    .to(
      state,
      { arrive: 1, duration: arrive.length, ease: arrive.ease },
      arrive.at,
    )
    .set({}, {}, BRACELET.length);

  // The label and intro halves as the camera comes down; gone as it sets
  // off along the bracelet.
  const start = share([BRACELET.intro.at, 1]).at;
  const lit = share([BRACELET.intro.lit, 1]).at;
  const splits = beat(timeline, intro, start, lit, BRACELET.intro.out);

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
    trigger.kill();
    load.kill();
    timeline.kill();
    for (const split of splits) split.revert();
    gsap.set([...halves, stats, intro], { clearProps: "transform,opacity" });
  };
}
