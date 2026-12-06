"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { type CSSProperties, Fragment } from "react";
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
  "--rise-duration": `${INTRO.timing.leadEnter}s`,
  "--rise-ease": INTRO.ease.leadEnter,
} as CSSProperties;

// One mask on the stack, so the layers never double up at the fore edge. The
// fade ends at 86%, before the photo turns darker than the page colour.
export function Hero() {
  const webgl = useIntro((s) => s.webgl);

  return (
    <section className="relative min-h-[120svh]">
      <div className="relative aspect-[2752/1536] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent_86%)]">
        <Image
          src={bgBack}
          alt=""
          preload
          unoptimized
          onLoad={() => imageLoaded(bgBack.src)}
          className="h-auto w-full"
        />
        {webgl && <HeroScene />}
        <Image
          src={bgFore}
          alt=""
          loading="eager"
          unoptimized
          onLoad={() => imageLoaded(bgFore.src)}
          className="absolute bottom-0 left-0 h-auto w-full"
        />
      </div>

      {/* Outside the masked layer (its own stacking context) so it sits above
          the intro. "Time," holds its place; the full line is laid out. */}
      <h1
        style={TITLE_STYLE}
        className={`absolute inset-x-0 top-(--title-top) z-50 -translate-y-1/2 text-center text-(length:--title-size) leading-none font-(--title-weight) tracking-(--title-tracking) ${title.uppercase ? "uppercase" : ""}`}
      >
        <span className="inline-block animate-rise-in motion-reduce:animate-none">
          {title.lead}
        </span>
        {title.rest.map((word) => (
          <Fragment key={word}>
            {" "}
            <span
              data-title-word
              className="inline-block opacity-0 motion-reduce:opacity-100"
            >
              {word}
            </span>
          </Fragment>
        ))}
      </h1>
    </section>
  );
}
