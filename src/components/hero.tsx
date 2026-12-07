"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import type { CSSProperties } from "react";
import { HORIZON_ROW } from "@/config/hero";
import { INTRO } from "@/config/intro";
import { imageLoaded, useIntro } from "@/lib/intro-store";
import { HeroCorners } from "./hero-corners";
import { HeroTitle } from "./hero-title";
import bgBack from "../../public/images/halden_bg_back.webp";
import bgFore from "../../public/images/halden_bg_fore.webp";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

// Both photo layers fill the stage box, so one origin (the horizon centre)
// keeps them aligned while the intro zooms them.
const ZOOM_STYLE = {
  "--zoom-from": INTRO.zoomFrom,
  "--zoom-origin": `50% ${(HORIZON_ROW / bgBack.height) * 100}%`,
} as CSSProperties;
const ZOOM =
  "origin-(--zoom-origin) [transform:scale(var(--zoom-from))] motion-reduce:[transform:none]";

// One mask on the stack, so the layers never double up at the fore edge. The
// fade ends at 86%, before the photo turns darker than the page colour.
// With the scene, the hero holds for one screen of scroll (the watch's lift).
// Sticky only once the intro is gone: it makes a stacking context, which
// would sink the title under the intro.
export function Hero() {
  const webgl = useIntro((s) => s.webgl);
  const pinned = useIntro((s) => s.webgl && s.phase === "done");

  return (
    <div data-hero>
      <section
        className={`relative min-h-[120svh] ${pinned ? "motion-safe:sticky motion-safe:top-0" : ""}`}
      >
        <div
          style={ZOOM_STYLE}
          className="relative aspect-[2752/1536] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent_86%)]"
        >
          <div data-hero-zoom className={`absolute inset-0 ${ZOOM}`}>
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
          <div data-hero-zoom className={`absolute inset-0 ${ZOOM}`}>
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
      {webgl && (
        <div
          data-hero-lift
          aria-hidden
          className="h-svh motion-reduce:hidden"
        />
      )}
    </div>
  );
}
