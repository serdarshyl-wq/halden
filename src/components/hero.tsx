"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { type CSSProperties, Fragment } from "react";
import { HORIZON_ROW } from "@/config/hero";
import { INTRO } from "@/config/intro";
import { imageLoaded, useIntro } from "@/lib/intro-store";
import bgBack from "../../public/images/halden_bg_back.webp";
import bgFore from "../../public/images/halden_bg_fore.webp";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

const { title } = INTRO;
const TITLE_STYLE = {
  "--title-top": `calc(100vw * ${(bgBack.height / bgBack.width) * title.top})`,
  "--title-size": title.size,
  "--title-tracking": title.tracking,
  "--title-weight": title.weight,
  "--reveal-duration": `${INTRO.timing.leadEnter}s`,
  "--reveal-ease": INTRO.ease.leadEnter,
} as CSSProperties;

// Both photo layers fill the stage box, so one origin (the horizon centre)
// keeps them aligned while the intro pulls them back from zoomFrom.
const ZOOM_STYLE = {
  "--zoom-from": INTRO.zoomFrom,
  "--zoom-origin": `50% ${(HORIZON_ROW / bgBack.height) * 100}%`,
} as CSSProperties;
const ZOOM =
  "origin-(--zoom-origin) [transform:scale(var(--zoom-from))] motion-reduce:[transform:none]";

// A clipping window each word slides into from the left. Padding keeps the
// comma and the cap tops inside the clip; the negative margin keeps the line box.
const WINDOW = "inline-block overflow-hidden py-[0.2em] -my-[0.2em] align-bottom";

// One mask on the stack, so the layers never double up at the fore edge. The
// fade ends at 86%, before the photo turns darker than the page colour.
export function Hero() {
  const webgl = useIntro((s) => s.webgl);

  return (
    <section className="relative min-h-[120svh]">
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

      {/* Outside the masked layer (its own stacking context) so it sits above
          the intro. "Time," holds its place; the full line is laid out. The
          rest open as the intro counter passes their hour. */}
      <h1
        style={TITLE_STYLE}
        className={`absolute inset-x-0 top-(--title-top) z-50 -translate-y-1/2 text-center text-(length:--title-size) leading-none font-(--title-weight) tracking-(--title-tracking) ${title.uppercase ? "uppercase" : ""}`}
      >
        <span className={WINDOW}>
          <span className="inline-block animate-slide-in motion-reduce:animate-none">
            {title.lead}
          </span>
        </span>
        {title.rest.map((word) => (
          <Fragment key={word}>
            {" "}
            <span className={WINDOW}>
              <span
                data-title-word
                className="inline-block [transform:translateX(-100%)] motion-reduce:[transform:none]"
              >
                {word}
              </span>
            </span>
          </Fragment>
        ))}
      </h1>
    </section>
  );
}
