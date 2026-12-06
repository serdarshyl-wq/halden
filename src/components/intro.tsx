"use client";

import gsap from "gsap";
import { useLenis } from "lenis/react";
import { type CSSProperties, useEffect, useRef } from "react";
import { HORIZON_ROW } from "@/config/hero";
import { INTRO } from "@/config/intro";
import {
  type Asset,
  getIntro,
  hasWebGL,
  preload,
  setIntro,
  useIntro,
} from "@/lib/intro-store";
import bgBack from "../../public/images/halden_bg_back.webp";

const { labels, hours, timing: t, ease } = INTRO;
const SEEN = "halden-intro-seen";

// The hero photo fills the width from the top, so its horizon sits here.
const STYLE = {
  "--horizon": `calc(100vw * ${HORIZON_ROW} / ${bgBack.width})`,
} as CSSProperties;

const pad = (n: number) => String(n).padStart(2, "0");

// 1 normal; replay and no-WebGL run shorter, ?introSlow=1 slower, reduced motion 0.
function timeScale(webgl: boolean, params: URLSearchParams) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const [navigation] = performance.getEntriesByType(
    "navigation",
  ) as PerformanceNavigationTiming[];
  const replay =
    sessionStorage.getItem(SEEN) !== null ||
    navigation?.type === "back_forward";
  const slow =
    process.env.NODE_ENV === "development" && params.get("introSlow") === "1";
  return (
    (replay || !webgl ? t.replayScale : 1) * (slow ? t.slowFactor : 1)
  );
}

export function Intro({ files, images }: { files: Asset[]; images: Asset[] }) {
  const phase = useIntro((s) => s.phase);
  const lenis = useLenis();
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const chrome = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const meter = useRef<HTMLDivElement>(null);

  // No scrolling until the scene is shown.
  useEffect(() => {
    if (phase === "done") lenis?.start();
    else lenis?.stop();
  }, [lenis, phase]);

  useEffect(() => {
    history.scrollRestoration = "manual";
    scrollTo(0, 0);

    const params = new URLSearchParams(location.search);
    const hold =
      process.env.NODE_ENV === "development" && params.get("introHold") === "1";
    const webgl = hasWebGL();
    const scale = timeScale(webgl, params);
    setIntro(webgl ? { webgl } : { sceneReady: true });
    const stopLoading = preload(webgl ? files : [], images, t.stallTimeout);

    const shown = { value: 0 };
    let hour = -1;
    const draw = () => {
      line.current!.style.scale = `${shown.value} 1`;
      const next = Math.floor(shown.value * hours);
      if (next === hour) return;
      hour = next;
      counter.current!.textContent = pad(next);
      meter.current!.setAttribute("aria-valuenow", String(next));
    };

    const outro = gsap.timeline({
      paused: true,
      onComplete: () => {
        sessionStorage.setItem(SEEN, "1");
        setIntro({ phase: "done" });
      },
    });
    outro
      .fromTo(
        "[data-title-word]",
        { opacity: 0, y: "0.45em" },
        {
          opacity: 1,
          y: 0,
          duration: t.words,
          ease: ease.words,
          stagger: t.wordStagger,
          immediateRender: false,
        },
        0,
      )
      .to(
        shown,
        {
          value: 1,
          duration: t.counterFinish,
          ease: ease.counter,
          onUpdate: draw,
        },
        0,
      )
      .to(
        glow.current,
        {
          opacity: 1,
          duration: t.glow / 2,
          ease: ease.glow,
          yoyo: true,
          repeat: 1,
        },
        t.glowAt,
      )
      .call(() => setIntro({ phase: "revealing" }), [], t.revealAt)
      .to(
        [top.current, bottom.current],
        {
          yPercent: (i) => (i ? 1 : -1) * INTRO.revealShift * 100,
          opacity: 0,
          duration: t.reveal,
          ease: ease.reveal,
        },
        t.revealAt,
      )
      .to(
        chrome.current,
        { opacity: 0, duration: t.reveal / 2, ease: ease.reveal },
        t.revealAt,
      )
      .to(
        line.current,
        {
          opacity: 0,
          duration: t.reveal - t.lineFadeDelay,
          ease: ease.reveal,
        },
        t.revealAt + t.lineFadeDelay,
      )
      .to({}, { duration: t.pause });

    // Real progress, eased and never going back. It holds below the top until
    // the first frame is drawn and cannot finish before minDuration.
    const start = performance.now();
    let last = start;
    let frame = 0;
    const tick = (now: number) => {
      const { progress, bytesDone, sceneReady, phase } = getIntro();
      if (phase === "error") return;
      const elapsed = (now - start) / 1000;
      const minDuration = t.minDuration * scale;
      const ready = bytesDone && sceneReady;
      const target = Math.min(
        progress * (ready ? 1 : t.loadingCap),
        minDuration ? elapsed / minDuration : 1,
      );
      const step = scale
        ? 1 - Math.exp((-(now - last) / 1000) * (t.smoothing / scale))
        : 1;
      last = now;
      shown.value = Math.max(shown.value, shown.value + (target - shown.value) * step);
      draw();

      if (ready && elapsed >= minDuration && !hold) {
        if (scale) outro.timeScale(1 / scale).play();
        else outro.progress(1);
        return;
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
        className="absolute inset-x-0 top-(--horizon) h-px -translate-y-1/2 bg-accent opacity-0 shadow-[0_0_14px_2px_rgb(200_169_106/0.7)]"
      />
      <div
        ref={line}
        className="absolute inset-x-0 top-(--horizon) h-px -translate-y-1/2 scale-x-0 bg-accent"
      />

      <div ref={chrome}>
        <p className="absolute top-9 right-10 leading-7 max-md:top-7 max-md:right-6 max-md:text-[0.5625rem]">
          {labels.launch}
        </p>
        <p className="absolute bottom-9 left-10 max-md:hidden">
          {labels.reserve}
        </p>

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
            <>
              <p className="mb-2 max-md:text-[0.5625rem]">{labels.winding}</p>
              <div
                ref={meter}
                role="progressbar"
                aria-label={labels.winding}
                aria-valuemin={0}
                aria-valuemax={hours}
                aria-valuenow={0}
                className="text-[0.8125rem] tracking-[0.16em] tabular-nums"
              >
                <span ref={counter} className="text-white">
                  00
                </span>{" "}
                / {hours} H
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
