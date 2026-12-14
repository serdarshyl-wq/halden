"use client";

import "./tone-mapping";
import "./fog";
import { Canvas, type Dpr, useFrame, useThree } from "@react-three/fiber";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  CustomToneMapping,
  DefaultLoadingManager,
  type PerspectiveCamera,
} from "three";
import { CANVAS_DPR, HERO_ASSETS, TOUCH } from "@/config/hero";
import {
  advanceStage,
  prepared,
  resolveAsset,
  useIntro,
} from "@/lib/intro-store";
import { canvasBox, createCamera, frame, photo, smallViewport } from "./frame";
import { Roll, Shadow } from "./roll";
import { compileInTurns } from "./compile";
import { prepareRig, Rig } from "./scene-rig";
import { useGltf } from "./use-gltf";
import { decodeMaps, Watch } from "./watch";

// three's loaders read the bytes the intro already downloaded. A model's own
// URL ends once it is parsed (its file's ends under its blob URL).
DefaultLoadingManager.setURLModifier(resolveAsset);
DefaultLoadingManager.onProgress = (url) => {
  if (url === HERO_ASSETS.roll) prepared("roll");
  if (url === HERO_ASSETS.watch) prepared("watch");
};

// Enlarges roll and watch about the pedestal centre, so they stay seated and
// the watch keeps its fit on the pillow.
const SCALE = 1.25;

// The camera frame takes the photo's box, as the page lays it out.
function FrameFit() {
  const camera = useThree((s) => s.camera as PerspectiveCamera);
  const canvas = useThree((s) => s.gl.domElement);
  const { width, height } = useThree((s) => s.size);

  useLayoutEffect(() => {
    const hero = canvas.closest<HTMLElement>("[data-hero]")!;
    const box = hero.querySelector<HTMLElement>("[data-hero-zoom]")!;
    photo.left = box.offsetLeft;
    photo.top = box.offsetTop;
    photo.width = box.offsetWidth;
    canvasBox.width = width;
    smallViewport.height = hero.clientHeight;
    frame(camera, width, height);
  }, [camera, canvas, width, height]);

  return null;
}

// Holds rendering until every shader is compiled (a first render would
// compile them in one go and freeze the intro) and, on touch, the rig's
// heavy parts are made, then reports the first drawn frame so the intro may
// finish.
function Ready() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera as PerspectiveCamera);
  const invalidate = useThree((s) => s.invalidate);
  const gltf = useGltf(HERO_ASSETS.watch);
  const compiled = useRef(false);

  // A positive priority hands rendering to this callback.
  useFrame((state) => {
    if (compiled.current) state.gl.render(state.scene, state.camera);
  }, 1);

  useEffect(() => {
    let frame = 0;
    let live = true;
    compileInTurns(gl, scene, camera, scene, (done) =>
      prepared("shaders", done),
    )
      .then(() => {
        prepared("shaders");
        if (TOUCH) return prepareRig(gltf, gl, scene, camera, invalidate);
      })
      .then(() => {
        if (!live) return;
        compiled.current = true;
        invalidate();
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => prepared("frame"));
        });
      });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [gl, scene, camera, invalidate, gltf]);

  return null;
}

export default function HeroScene() {
  const [camera] = useState(createCamera);
  const bytesDone = useIntro((s) => s.bytesDone);
  useEffect(() => {
    if (bytesDone) decodeMaps();
  }, [bytesDone]);
  // Above the pedestal's front layer while the roll rises in front of it.
  const [seated, setSeated] = useState(false);
  const [dpr, setDpr] = useState<Dpr>(CANVAS_DPR);
  const onSeated = useCallback(() => {
    setSeated(true);
    advanceStage("seated");
  }, []);

  return (
    <div className={`absolute inset-0 ${seated ? "" : "z-10"}`}>
      <Canvas
        camera={camera}
        dpr={dpr}
        frameloop="demand"
        gl={{ toneMapping: CustomToneMapping }}
      >
        <FrameFit />
        {/* Off until the camera is down on the bracelet (its range set
          there); in the scene from the start, so no shader recompiles. */}
        <fog attach="fog" args={["#000000", 1e6, 2e6]} />
        {bytesDone && (
          <Suspense fallback={null}>
            <group scale={SCALE}>
              <Shadow />
              <Roll onSeated={onSeated}>
                <Watch />
              </Roll>
            </group>
            <Rig onDpr={setDpr} />
            <Ready />
          </Suspense>
        )}
      </Canvas>
    </div>
  );
}
