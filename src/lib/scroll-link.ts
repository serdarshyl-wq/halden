import gsap from "gsap";
import type Lenis from "lenis";
import { useLenis } from "lenis/react";
import { type MouseEvent, useEffect, useRef } from "react";
import { SCROLL } from "@/config/scroll";
import { reached, useIntro } from "./intro-store";
import { builtTo } from "./turns";

const easing = gsap.parseEase(SCROLL.ease);

// To `target()` (px) at the links' pace: as many seconds as screens on the
// way over the pace. The scenes on the way are built first; the target is
// read again then, as a scene can set it.
export function glide(
  lenis: Lenis,
  target: () => number,
  onComplete?: () => void,
) {
  builtTo(target()).then(() => {
    const to = target();
    const screens = Math.abs(to - lenis.scroll) / innerHeight;
    lenis.scrollTo(to, { duration: screens / SCROLL.pace, easing, onComplete });
  });
}

// A link's click that moves the page. Before the roll is open the page does
// not scroll: the move waits for it.
export function useScrollLink(
  go: (lenis: Lenis | undefined, link: HTMLAnchorElement) => void,
) {
  const lenis = useLenis();
  const opened = useIntro((s) => reached(s.stage, "opened"));
  const asked = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const link = asked.current;
    if (!opened || !link) return;
    asked.current = null;
    go(lenis, link);
  }, [opened, lenis, go]);

  return (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (lenis && !opened) asked.current = event.currentTarget;
    else go(lenis, event.currentTarget);
  };
}
