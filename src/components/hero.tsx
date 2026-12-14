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

// Both photo layers fill the photo's box (the page sets it), so one origin
// (the horizon centre) keeps them aligned while the intro zooms them. The
// camera frame has the photo's width.
const STYLE = {
  "--zoom-from": INTRO.zoomFrom,
  "--zoom-origin": `50% ${(HORIZON_ROW / bgBack.height) * 100}%`,
  "--frame-ratio": IMAGE.height / IMAGE.width,
  "--drop": TIME.backdrop.drop,
} as CSSProperties;
// Leaving the hero, the Time section sets --sink, --fade and --center on the
// backdrop (only what reads them restyles): the photos sink with the roll (a
// share of the camera frame's height), fade to the page colour, and move up
// with the canvas as it centres on the camera.
const BACKDROP = {
  "--sink": 0,
  "--fade": 0,
  "--center": 0,
  "--shift":
    "calc(var(--sink) * var(--drop) * var(--frame-h) - var(--center) * (var(--frame-h) - 100svh) / 2)",
} as CSSProperties;
const PHOTO =
  "absolute inset-x-[calc((100vw-var(--photo-w))/2)] top-(--photo-top) h-(--photo-h) translate-y-(--shift) group-data-clear:opacity-0";
// The photos stay opaque and darken under their own veils: the fore strip is
// an opaque copy of the back's foot, and fading both would show its edge.
const VEIL = "absolute inset-0 bg-ink opacity-(--fade)";
// The scene's frame, as it leaves the watch in the hero (taken from it): the
// photo's width and box, so it sits on the photos as the scene does.
const STILL = { src: "/images/parts/hero.webp", width: 3840, height: 2680 };
// Where the photo starts below the page's top its sky fades in from the
// page colour over --photo-fade (0 by default).
const FADE_IN =
  "[mask-image:linear-gradient(to_bottom,transparent,black_var(--photo-fade))]";
const ZOOM =
  "origin-(--zoom-origin) [transform:scale(var(--zoom-from))] motion-reduce:[transform:none]";

// One mask on the stack, so the layers never double up at the fore edge. The
// fade ends at 86% of the photo, before it turns darker than the page colour,
// and travels with it. Once the photos are gone (data-clear) the watch is
// whole; the header takes the colour that reads over it.
const MASK =
  "[mask-image:linear-gradient(to_bottom,black_calc(var(--photo-top)+var(--photo-h)*0.7+var(--shift)),transparent_calc(var(--photo-top)+var(--photo-h)*0.86+var(--shift)))] data-clear:[mask-image:none]";

// The stage: one screen, pinned (with the scene) under every section that
// follows in the page. Sticky only once the intro is gone: it makes a
// stacking context, which would sink the title under the intro. The backdrop
// runs on to the large viewport's foot: once a phone's address bar hides,
// the scene goes on under it (the frame is composed in the small one).
export function Hero() {
  const webgl = useIntro((s) => s.webgl);
  // No scene (reduced motion, no WebGL): the watch in a still.
  const still = useIntro((s) => s.sceneReady && !s.webgl);
  const pinned = useIntro((s) => s.webgl && s.phase === "done");

  return (
    <section
      data-hero
      style={STYLE}
      className={`relative h-svh [--frame-h:calc(var(--photo-w)*var(--frame-ratio))] ${pinned ? "motion-safe:sticky motion-safe:top-0" : ""}`}
    >
      <div
        data-backdrop
        style={BACKDROP}
        className={`group absolute inset-0 overflow-hidden motion-safe:bottom-auto motion-safe:h-lvh ${MASK}`}
      >
        <div data-hero-zoom className={`${PHOTO} ${ZOOM}`}>
          <Image
            src={bgBack}
            alt=""
            preload
            fetchPriority="high"
            unoptimized
            onLoad={() => imageLoaded(bgBack.src)}
            className={`h-auto w-full ${FADE_IN}`}
          />
          <div className={VEIL} />
        </div>
        {webgl ? (
          <HeroScene />
        ) : (
          still && (
            <Image
              {...STILL}
              alt="Halden One, open on its roll"
              sizes="(orientation: portrait) 400vw, 100vw"
              fetchPriority="high"
              className="absolute top-(--photo-top) left-[calc((100vw-var(--photo-w))/2)] h-auto w-(--photo-w) max-w-none"
            />
          )
        )}
        <div data-hero-zoom className={`${PHOTO} ${ZOOM}`}>
          <div className="absolute inset-x-0 bottom-0">
            <Image
              src={bgFore}
              alt=""
              loading="eager"
              unoptimized
              onLoad={() => imageLoaded(bgFore.src)}
              className="block h-auto w-full"
            />
            <div className={VEIL} />
          </div>
        </div>
      </div>

      {/* Outside the masked layer (its own stacking context), so both sit
        above the intro. */}
      <HeroTitle />
      <HeroCorners />
    </section>
  );
}
