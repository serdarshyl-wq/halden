"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import bgBack from "../../public/images/halden_bg_back.webp";
import bgFore from "../../public/images/halden_bg_fore.webp";

const RollScene = dynamic(() => import("./roll-scene"), { ssr: false });

export function Hero() {
  return (
    <section className="relative h-[120svh] overflow-hidden">
      <Image
        src={bgBack}
        alt=""
        fill
        preload
        unoptimized
        className="object-cover"
      />
      <RollScene />
      <Image
        src={bgFore}
        alt=""
        fill
        preload
        unoptimized
        className="object-cover"
      />
    </section>
  );
}
