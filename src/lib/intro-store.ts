import { useSyncExternalStore } from "react";

// loading → (bytes in, first frame drawn) → revealing → done; error stops it.
export type IntroPhase = "loading" | "revealing" | "done" | "error";

type State = {
  phase: IntroPhase;
  // Bytes received / bytes expected, 0–1.
  progress: number;
  bytesDone: boolean;
  sceneReady: boolean;
  webgl: boolean;
  stage: HeroStage;
  // Duration factor for the hero's motion: 1, longer with ?introSlow=1.
  pace: number;
};

// Hero cues, in order: the panels open fast, they are gone, the roll may
// rise, it is seated, it is open (the page may scroll).
const STAGES = [
  "intro",
  "open",
  "revealed",
  "entrance",
  "seated",
  "opened",
] as const;
export type HeroStage = (typeof STAGES)[number];

export const reached = (stage: HeroStage, cue: HeroStage) =>
  STAGES.indexOf(stage) >= STAGES.indexOf(cue);

// Cues only move forward, whichever side reports first.
export function advanceStage(stage: HeroStage) {
  if (!reached(state.stage, stage)) setIntro({ stage });
}

let state: State = {
  phase: "loading",
  progress: 0,
  bytesDone: false,
  sceneReady: false,
  webgl: false,
  stage: "intro",
  pace: 1,
};
const listeners = new Set<() => void>();

export function getIntro() {
  return state;
}

export function setIntro(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useIntro<T>(select: (s: State) => T) {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  );
}

// Preloaded files as blob URLs; three's loaders are pointed here.
const blobs = new Map<string, string>();

export function resolveAsset(url: string) {
  return blobs.get(url) ?? url;
}

export type Asset = { url: string; bytes: number };

const received = new Map<string, number>();
const sizes = new Map<string, number>();
const loadedImages = new Set<string>();
let expected = 0;
let lastBytesAt = 0;
// Every blob URL is in place (progress can read 1 a moment before that).
let filesReady = false;

function report() {
  let total = 0;
  for (const bytes of received.values()) total += bytes;
  lastBytesAt = performance.now();
  const progress = expected ? Math.min(1, total / expected) : 1;
  setIntro({ progress, bytesDone: filesReady && progress >= 1 });
}

function count(asset: Asset, bytes: number) {
  received.set(asset.url, Math.min(asset.bytes, bytes));
  report();
}

async function download(asset: Asset, signal: AbortSignal) {
  const response = await fetch(asset.url, { signal });
  if (!response.ok || !response.body) throw new Error(asset.url);
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    bytes += value.length;
    count(asset, bytes);
  }
  const type = response.headers.get("content-type") ?? "";
  blobs.set(asset.url, URL.createObjectURL(new Blob(chunks, { type })));
  count(asset, asset.bytes);
}

// Downloads the scene files and waits for the page images. Errors and a
// download that stops sending bytes for stallTimeout seconds end in "error".
export function preload(
  files: Asset[],
  images: Asset[],
  stallTimeout: number,
) {
  const controller = new AbortController();
  expected = [...files, ...images].reduce((sum, a) => sum + a.bytes, 0);
  for (const file of files) received.set(file.url, 0);
  for (const image of images) {
    sizes.set(image.url, image.bytes);
    received.set(image.url, loadedImages.has(image.url) ? image.bytes : 0);
  }
  report();

  const fail = () => {
    controller.abort();
    if (getIntro().phase === "loading") setIntro({ phase: "error" });
  };
  const watchdog = setInterval(() => {
    if (getIntro().bytesDone) clearInterval(watchdog);
    else if (performance.now() - lastBytesAt > stallTimeout * 1000) fail();
  }, 1000);

  filesReady = false;
  Promise.all(files.map((file) => download(file, controller.signal)))
    .then(() => {
      filesReady = true;
      report();
    })
    .catch(() => {
      if (!controller.signal.aborted) fail();
    });

  return () => {
    clearInterval(watchdog);
    controller.abort();
  };
}

// Images load through <img>; they count once they finish.
export function imageLoaded(url: string) {
  loadedImages.add(url);
  const bytes = sizes.get(url);
  if (bytes !== undefined) count({ url, bytes }, bytes);
}

// three r187 needs WebGL 2.
export function hasWebGL() {
  return !!document.createElement("canvas").getContext("webgl2");
}
