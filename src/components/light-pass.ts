import gsap from "gsap";
import { BRACELET } from "@/config/bracelet";
import type { SceneRig } from "@/lib/scene-rig";

// A light passing over the watch once, on its own clock (paused): the band
// from over the dial to under it in `length` s, coming up and going at
// either end, as the Bracelet's closing sets it.
export function lightPass(rig: SceneRig, length: number) {
  const { from, strength } = BRACELET.close.sweep;
  const band = { at: from, strength: 0 };
  return gsap
    .timeline({
      paused: true,
      onUpdate: () => rig.sweep(band.at, band.strength),
    })
    .fromTo(
      band,
      { at: from },
      { at: -from, duration: length, ease: "sine.inOut" },
      0,
    )
    .fromTo(
      band,
      { strength: 0 },
      { strength, duration: length / 4, ease: "sine.out" },
      0,
    )
    .to(
      band,
      { strength: 0, duration: length / 4, ease: "sine.in" },
      (length * 3) / 4,
    );
}
