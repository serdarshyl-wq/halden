"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import type { CSSProperties } from "react";
import { HORIZON_ROW } from "@/config/hero";
import { INTRO } from "@/config/intro";
import { TIME } from "@/config/time";
import { imageLoaded, useIntro } from "@/lib/intro-store";
import { IMAGE } from "./hero-scene/frame";
import { HeroCorners } from "./hero-corners";
import { HeroTitle } from "./hero-title";
import bgBack from "../../public/images/halden_bg_back.webp";
import bgFore from "../../public/images/halden_bg_fore.webp";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

// Both photo layers fill the photo's box, so one origin (the horizon centre)
// keeps them aligned while the intro zooms them. Leaving the hero, the Time
// section sets --sink, --fade and --center: the photos sink with the roll
// (a share of the camera frame's height), fade to the page colour, and move
// up with the canvas as it centres on the camera.
const STYLE = {
  "--zoom-from": INTRO.zoomFrom,
  "--zoom-origin": `50% ${(HORIZON_ROW / bgBack.height) * 100}%`,
  "--photo-h": `calc(100vw * ${bgBack.height / bgBack.width})`,
  "--frame-h": `calc(100vw * ${IMAGE.height / IMAGE.width})`,
  "--drop": TIME.backdrop.drop,
  "--sink": 0,
  "--fade": 0,
  "--center": 0,
  "--shift":
    "calc(var(--sink) * var(--drop) * var(--frame-h) - var(--center) * (var(--frame-h) - 100svh) / 2)",
} as CSSProperties;
const PHOTO =
  "absolute inset-x-0 top-0 h-(--photo-h) translate-y-(--shift) opacity-[calc(1-var(--fade))]";
const ZOOM =
  "origin-(--zoom-origin) [transform:scale(var(--zoom-from))] motion-reduce:[transform:none]";

// One mask on the stack, so the layers never double up at the fore edge. The
// fade ends at 86% of the photo, before it turns darker than the page colour,
// and travels with it; once the photos are gone (data-clear) it lifts.
const MASK =
  "[mask-image:linear-gradient(to_bottom,black_calc(var(--photo-h)*0.7+var(--shift)),transparent_calc(var(--photo-h)*0.86+var(--shift)))] data-clear:[mask-image:none]";

// The stage: one screen, pinned (with the scene) under every section that
// follows in the page. Sticky only once the intro is gone: it makes a
// stacking context, which would sink the title under the intro.
export function Hero() {
  const webgl = useIntro((s) => s.webgl);
  const pinned = useIntro((s) => s.webgl && s.phase === "done");

  return (
    <section
      data-hero
      style={STYLE}
      className={`relative h-svh ${pinned ? "motion-safe:sticky motion-safe:top-0" : ""}`}
    >
      <div data-backdrop className={`absolute inset-0 overflow-hidden ${MASK}`}>
        <div data-hero-zoom className={`${PHOTO} ${ZOOM}`}>
          <Image
            src={bgBack}
            alt=""
            preload
            unoptimized
            onLoad={() => imageLoaded(bgBack.src)}
            className="h-auto w-full"
          />
        </div>
        {webgl && <HeroScene />}
        <div data-hero-zoom className={`${PHOTO} ${ZOOM}`}>
          <Image
            src={bgFore}
            alt=""
            loading="eager"
            unoptimized
            onLoad={() => imageLoaded(bgFore.src)}
            className="absolute bottom-0 left-0 h-auto w-full"
          />
        </div>
      </div>

      {/* Outside the masked layer (its own stacking context), so both sit
        above the intro. */}
      <HeroTitle />
      <HeroCorners />
    </section>
  );
}
