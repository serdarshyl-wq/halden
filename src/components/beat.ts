import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { TIME } from "@/config/time";

gsap.registerPlugin(SplitText);

// Time's text timings, from shares of its pinned scroll to screens.
const { text } = TIME;
export const screens = (share: number) => share * TIME.length;

// A beat of text on a section's timeline (screens), as Time's: its lines
// rise out of their masks in turn, a line of words lights word by word to
// `lit`, then the meta rises in; all leave upwards at `out` (if any).
// Returns its splits, to revert.
export function beat(
  timeline: gsap.core.Timeline,
  el: HTMLElement,
  start: number,
  lit: number,
  out?: number,
) {
  const parts = [...el.querySelectorAll("[data-lines]")].map((line) =>
    SplitText.create(line, {
      type: line.hasAttribute("data-words") ? "lines,words" : "lines",
      mask: "lines",
    }),
  );
  const meta = el.querySelectorAll("[data-meta]");
  timeline.set(el, { opacity: 1 }, start);
  parts.forEach((part, i) => {
    const rise = start + i * screens(text.step);
    timeline.fromTo(
      part.lines,
      { yPercent: 110 },
      {
        yPercent: 0,
        duration: screens(text.in),
        stagger: screens(text.stagger),
        ease: text.ease,
      },
      rise,
    );
    if (part.words.length) {
      timeline.fromTo(
        part.words,
        { opacity: text.dim },
        {
          opacity: 1,
          duration: (lit - rise) * 0.3,
          stagger: { amount: (lit - rise) * 0.7 },
        },
        rise,
      );
    }
    if (out !== undefined) {
      timeline.to(
        part.lines,
        {
          yPercent: -110,
          duration: screens(text.out),
          stagger: screens(text.stagger) / 2,
          ease: "power2.in",
        },
        out,
      );
    }
  });
  if (meta.length) {
    timeline.fromTo(
      meta,
      { opacity: 0, yPercent: 100 },
      {
        opacity: 1,
        yPercent: 0,
        duration: screens(text.meta),
        stagger: screens(text.stagger),
        ease: text.ease,
      },
      lit,
    );
    if (out !== undefined) {
      timeline.to(
        meta,
        {
          opacity: 0,
          yPercent: -100,
          duration: screens(text.out),
          ease: "power2.in",
        },
        out,
      );
    }
  }
  if (out !== undefined) {
    timeline.set(el, { opacity: 0 }, out + screens(text.out));
  }
  return parts;
}
