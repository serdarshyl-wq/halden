"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useReducedMotion } from "motion/react";

// three.js stays out of the first load.
const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false });

// The gold watch face-on over black, tilting gently toward the cursor.
export function Hero() {
  const [loadScene, setLoadScene] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const start = () => setLoadScene(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  return (
    <section aria-label="Halden One" className="@container relative flex h-screen items-center overflow-hidden bg-black">
      {/* Chillax 400: the ink of HALDEN is 3.845 em wide and starts 0.109 em in; it spans the row minus 3% on each side. */}
      <h1 className="ml-[calc(3cqw-0.1094em)] text-[calc(94cqw/3.845)] leading-none font-normal whitespace-nowrap text-white uppercase select-none [text-box:trim-both_cap_alphabetic]">
        Halden
      </h1>
      {/* Same 3% inset as the title; negative margins cancel the side bearings of M and O. */}
      <p className="absolute bottom-[3cqw] left-[3cqw] leading-[1.15] font-normal text-white uppercase [text-box:trim-both_cap_alphabetic]">
        <span className="-ml-[0.0625em] block text-[2cqw] text-accent">Model</span>
        <span className="-ml-[0.03125em] block text-[3.4cqw]">
          One-<span className="text-accent">Golden</span>
        </span>
      </p>
      {loadScene && (
        <div
          className={`absolute inset-0 transition-opacity duration-1000 ease-out motion-reduce:transition-none ${sceneReady ? "opacity-100" : "opacity-0"}`}
        >
          <HeroScene onReady={setSceneReady} tilt={!reducedMotion} />
        </div>
      )}
    </section>
  );
}
