"use client";

import gsap from "gsap";
import { useLenis } from "lenis/react";
import { type CSSProperties, useEffect, useRef } from "react";
import { HORIZON_ROW } from "@/config/hero";
import { INTRO } from "@/config/intro";
import {
  advanceStage,
  type Asset,
  getIntro,
  hasWebGL,
  preload,
  reached,
  setIntro,
  useIntro,
} from "@/lib/intro-store";
import { penTo, stopPen } from "@/lib/mark-pen";
import bgBack from "../../public/images/halden_bg_back.webp";

const { labels, hours, counterStep, title, timing: t, ease } = INTRO;
const SEEN = "halden-intro-seen";

// The hero photo fills the width from the top, so its horizon sits here.
const STYLE = {
  "--horizon": `calc(100vw * ${HORIZON_ROW} / ${bgBack.width})`,
} as CSSProperties;

const pad = (n: number) => String(n).padStart(2, "0");

// Time scales: 1 normal, ?introSlow=1 slower, reduced motion 0. Replay and
// no-WebGL shorten only the outro; the line always fills at its own pace.
function timeScales(webgl: boolean, params: URLSearchParams) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return { fill: 0, outro: 0 };
  }
  const [navigation] = performance.getEntriesByType(
    "navigation",
  ) as PerformanceNavigationTiming[];
  const replay =
    sessionStorage.getItem(SEEN) !== null ||
    navigation?.type === "back_forward";
  const fill =
    process.env.NODE_ENV === "development" && params.get("introSlow") === "1"
      ? t.slowFactor
      : 1;
  return { fill, outro: fill * (replay || !webgl ? t.replayScale : 1) };
}

// Current width of the line, mid-transition included.
const lineScale = (line: HTMLElement) =>
  new DOMMatrixReadOnly(getComputedStyle(line).transform).a;

export function Intro({ files, images }: { files: Asset[]; images: Asset[] }) {
  const phase = useIntro((s) => s.phase);
  const opened = useIntro((s) => reached(s.stage, "opened"));
  const lenis = useLenis();
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const chrome = useRef<HTMLDivElement>(null);
  const digits = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLDivElement>(null);

  // No scrolling until the roll is open: scrolling lifts the watch out of it.
  useEffect(() => {
    if (phase === "done" && opened) lenis?.start();
    else lenis?.stop();
  }, [lenis, phase, opened]);

  useEffect(() => {
    history.scrollRestoration = "manual";
    scrollTo(0, 0);

    const params = new URLSearchParams(location.search);
    const hold =
      process.env.NODE_ENV === "development" && params.get("introHold") === "1";
    const webgl = hasWebGL();
    const scale = timeScales(webgl, params);
    setIntro({
      ...(webgl ? { webgl } : { sceneReady: true }),
      pace: scale.fill,
    });
    const stopLoading = preload(webgl ? files : [], images, t.stallTimeout);

    // The line moves by CSS transition, on the compositor, so it keeps
    // gliding while the main thread parses models and compiles shaders.
    // The glow grows and brightens with it; the header's pen draws the H with
    // the same moves, off the main thread.
    const fill = line.current!;
    const halo = glow.current!;
    let stroke = { duration: t.fillLag * scale.fill, ease: "linear" };
    const fillTo = (value: number) => {
      for (const el of [fill, halo]) {
        el.style.transitionDuration = `${stroke.duration}s`;
        el.style.transitionTimingFunction = stroke.ease;
        el.style.transform = `scaleX(${value})`;
      }
      halo.style.opacity = String(value * t.glowFill);
      penTo({ value, ...stroke });
    };

    // The old value leaves through the top of its window, the new one comes
    // in from below. A value cut short by the next one leaves from where it is.
    // New values come from a clean copy: a clone of a moving span would carry
    // its inline transform, which GSAP reads in as a pixel offset.
    let current = digits.current!;
    const template = current.cloneNode() as HTMLSpanElement;
    const roll = (text: string) => {
      const leaving = current;
      current = template.cloneNode() as HTMLSpanElement;
      current.textContent = text;
      leaving.after(current);
      const motion = { duration: t.roll * scale.fill, ease: ease.roll };
      gsap.killTweensOf(leaving);
      // Past the edge: expo.out crawls through its last few percent.
      gsap.to(leaving, {
        ...motion,
        yPercent: -120,
        onComplete: () => leaving.remove(),
      });
      gsap.fromTo(current, { yPercent: 100 }, { ...motion, yPercent: 0 });
    };

    // Each word slides in whole from the left of its window as the counter
    // passes its hour. x: 0 drops the CSS start offset GSAP would read as px.
    const words = document.querySelectorAll("[data-title-word]");
    const reveal = (word: Element) =>
      gsap.fromTo(
        word,
        { x: 0, xPercent: -105 },
        { xPercent: 0, duration: t.words * scale.fill, ease: ease.words },
      );

    let value = 0;
    let rolledAt = -Infinity;
    let opened = 0;
    const draw = (shown: number, now: number) => {
      const next = Math.floor((shown * hours) / counterStep) * counterStep;
      if (next === value || now - rolledAt < t.rollGap * scale.fill * 1000) {
        return;
      }
      rolledAt = now;
      value = next;
      roll(pad(next));
      meter.current!.setAttribute("aria-valuenow", String(next));
      while (opened < words.length && value >= title.restAt[opened]) {
        reveal(words[opened++]);
      }
    };

    // Ease-out to the end whose first step matches the line's current speed.
    const finish = (shown: number, speed: number) => {
      const duration = t.counterFinish * scale.outro;
      const slope = shown < 1 ? (speed * duration) / (1 - shown) : 0;
      const lift = Math.min(1, 0.3 * slope);
      stroke = { duration, ease: `cubic-bezier(0.3, ${lift}, 0.3, 1)` };
      fillTo(1);
    };

    const panels = [top.current, bottom.current];
    const zoom = document.querySelectorAll("[data-hero-zoom]");
    const opensAt = t.revealAt + t.openAt;
    const outro = gsap.timeline({
      paused: true,
      onComplete: () => {
        sessionStorage.setItem(SEEN, "1");
        setIntro({ phase: "done" });
      },
    });
    // GSAP takes the glow over from its CSS transition for the flare.
    outro
      .set(halo, { transition: "none" }, t.glowAt)
      .to(halo, { opacity: 1, duration: t.glow / 2, ease: ease.glow }, t.glowAt)
      .to(
        halo,
        { opacity: 0, duration: t.glow / 2, ease: ease.glow },
        t.glowAt + t.glow / 2,
      )
      // The drawn H fills as the line glows, and the pen's outline fades.
      .to(
        "[data-mark-fill]",
        { fillOpacity: 1, duration: t.glow, ease: ease.glow },
        t.glowAt,
      )
      .to(
        "[data-mark-pen]",
        { opacity: 0, duration: t.glow, ease: ease.glow, onComplete: stopPen },
        t.glowAt,
      )
      .call(() => setIntro({ phase: "revealing" }), [], t.revealAt)
      .to(
        panels,
        {
          y: (i) => (i ? 1 : -1) * INTRO.slit * innerHeight,
          duration: t.slit,
          ease: ease.slit,
        },
        t.revealAt,
      )
      .fromTo(
        zoom,
        { scale: INTRO.zoomFrom },
        { scale: INTRO.zoomPeak, duration: t.openAt, ease: ease.zoomIn },
        t.revealAt,
      )
      .to(
        chrome.current,
        { opacity: 0, duration: t.slit / 2, ease: ease.slit },
        t.revealAt,
      )
      .to(
        panels,
        {
          yPercent: (i) => (i ? 100 : -100),
          duration: t.reveal,
          ease: ease.reveal,
        },
        opensAt,
      )
      .to(zoom, { scale: 1, duration: t.zoom, ease: ease.zoom }, opensAt)
      .call(() => advanceStage("open"), [], opensAt)
      .call(() => advanceStage("revealed"), [], opensAt + t.reveal)
      // Without WebGL there is no roll to wait for.
      .call(
        () => advanceStage(webgl ? "entrance" : "opened"),
        [],
        opensAt + t.entrance,
      )
      .to(
        line.current,
        { opacity: 0, duration: t.reveal, ease: ease.reveal },
        opensAt,
      );

    // Real progress, never going back: held below the top until the first
    // frame is drawn, and no faster than minDuration.
    const start = performance.now();
    const minDuration = t.minDuration * scale.fill;
    let goal = 0;
    let goalAt = 0;
    let finishing = false;
    let last = { at: start, shown: 0 };
    let speed = 0;
    let frame = 0;
    const tick = (now: number) => {
      const { progress, bytesDone, sceneReady, phase } = getIntro();
      if (phase === "error" || phase === "done") return;
      const elapsed = (now - start) / 1000;
      const shown = lineScale(fill);
      const dt = Math.max(1e-3, (now - last.at) / 1000);
      const step = (shown - last.shown) / dt;
      speed += (step - speed) * 0.2;
      last = { at: now, shown };
      draw(shown, now);
      if (shown >= 1 && value === hours) return;

      if (!finishing) {
        const target = Math.min(
          progress * t.loadingCap,
          minDuration ? elapsed / minDuration : 1,
        );
        // Retarget a few times a second; each restart is a new compositor animation.
        if (target > goal && now - goalAt > 100) {
          goal = target;
          goalAt = now;
          fillTo(goal);
        }
        if (bytesDone && sceneReady && elapsed >= minDuration) {
          finishing = true;
          finish(shown, speed);
          // ?introHold=1 stays in the intro.
          if (!hold && scale.outro) outro.timeScale(1 / scale.outro).play();
          else if (!hold) outro.progress(1);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      outro.kill();
      stopLoading();
    };
  }, [files, images]);

  if (phase === "done") return null;

  return (
    <div
      data-intro
      style={STYLE}
      className="pointer-events-none fixed inset-0 z-40 font-mono text-[0.6875rem] font-[450] tracking-[0.24em] text-white/50 uppercase"
    >
      {/* Panels overlap by 1px under the line so no seam shows. */}
      <div
        ref={top}
        className="absolute inset-x-0 top-0 h-[calc(var(--horizon)+1px)] bg-ink"
      />
      <div
        ref={bottom}
        className="absolute inset-x-0 top-(--horizon) bottom-0 bg-ink"
      />
      <div
        ref={glow}
        className="absolute inset-x-0 top-(--horizon) h-px -translate-y-1/2 bg-accent opacity-0 shadow-[0_0_14px_2px_color-mix(in_oklab,var(--color-accent)_70%,transparent)] transition-[transform,opacity] ease-linear [transform:scaleX(0)]"
      />
      <div
        ref={line}
        className="absolute inset-x-0 top-(--horizon) h-px -translate-y-1/2 bg-accent transition-transform ease-linear [transform:scaleX(0)]"
      />

      <div ref={chrome}>
        <div className="absolute right-10 bottom-9 text-right max-md:inset-x-0 max-md:bottom-7 max-md:text-center">
          {phase === "error" ? (
            <p className="flex items-center gap-4 max-md:justify-center">
              {labels.error}
              <button
                type="button"
                onClick={() => location.reload()}
                className="pointer-events-auto text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                {labels.retry}
              </button>
            </p>
          ) : (
            <div
              ref={meter}
              role="progressbar"
              aria-label={labels.progress}
              aria-valuemin={0}
              aria-valuemax={hours}
              aria-valuenow={0}
              className="flex items-baseline gap-[0.9em] leading-none max-md:justify-center"
            >
              {/* The hidden copy sizes the window; the rolling values sit on it. */}
              <span
                aria-hidden
                className="relative inline-block overflow-hidden text-[clamp(3.5rem,5.2vw,6.5rem)] font-normal tracking-[-0.04em] text-white tabular-nums"
              >
                <span className="opacity-0">00</span>
                <span ref={digits} className="absolute inset-0">
                  00
                </span>
              </span>
              <span className="text-[0.8125rem] tracking-[0.2em]">
                / {hours} H
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
