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
    <section aria-label="Halden One" className="relative h-screen overflow-hidden bg-black">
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
