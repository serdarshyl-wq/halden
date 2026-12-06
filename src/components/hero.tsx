"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import bgBack from "../../public/images/halden_bg_back.webp";
import bgFore from "../../public/images/halden_bg_fore.webp";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

// One mask on the stack, so the layers never double up at the fore edge. The
// fade ends at 86%, before the photo turns darker than the page colour.
export function Hero() {
  return (
    <section className="min-h-[120svh]">
      <div className="relative aspect-[2752/1536] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent_86%)]">
        <Image
          src={bgBack}
          alt=""
          preload
          unoptimized
          className="h-auto w-full"
        />
        <HeroScene />
        <Image
          src={bgFore}
          alt=""
          loading="eager"
          unoptimized
          className="absolute bottom-0 left-0 h-auto w-full"
        />
      </div>
    </section>
  );
}
