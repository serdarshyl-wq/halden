import gsap from "gsap";
import type Lenis from "lenis";
import { FINISHES } from "@/config/finishes";
import { SPECS } from "@/config/specs";
import { getFinish, setFinish } from "./finish-store";
import { useScrollLink } from "./scroll-link";

// The reservation's place in the page: the Specs section's end while its
// scene is up (its timeline sets it), else the block's, centred.
let stop: (() => number) | null = null;

export function setReserveStop(at: (() => number) | null) {
  stop = at;
}

const { duration, ease } = SPECS.reserve.scroll;
const easing = gsap.parseEase(ease);

// To the reservation, in the default finish if none is chosen; there,
// focus to the email field.
function toReserve(lenis: Lenis | undefined) {
  const block = document.getElementById("reserve");
  if (!block) return;
  if (!getFinish()) setFinish(FINISHES.choice.default);
  const email = block.querySelector("input");
  const arrive = () =>
    requestAnimationFrame(() => email?.focus({ preventScroll: true }));
  if (lenis) {
    const box = block.getBoundingClientRect();
    const centred = box.top + scrollY - (innerHeight - box.height) / 2;
    lenis.scrollTo(stop?.() ?? centred, {
      duration,
      easing,
      onComplete: arrive,
    });
  } else {
    block.scrollIntoView({ block: "center" });
    arrive();
  }
}

// A Reserve button's click.
export const useReserveLink = () => useScrollLink(toReserve);
