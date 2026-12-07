"use client";

import "./tone-mapping";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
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
  PerspectiveCamera,
} from "three";
import {
  advanceStage,
  resolveAsset,
  setIntro,
  useIntro,
} from "@/lib/intro-store";
import { Roll, Shadow } from "./roll";
import { Watch } from "./watch";

// three's loaders read the bytes the intro already downloaded.
DefaultLoadingManager.setURLModifier(resolveAsset);

// Values from web/dist/hero_camera.json. The camera frame is 2576 × 1798; the
// background photo is its top part at the same width, so fit by width, top-aligned.
const IMAGE = { width: 2576, height: 1798 };
const CAMERA = {
  fov: 15.99303,
  near: 0.05,
  far: 100,
  position: [0.000231, 0.139954, 2.068042] as const,
  quaternion: [-0.0282655, 8.26e-5, -0.0029195, 0.9995962] as const,
};
// Enlarges roll and watch about the pedestal centre, so they stay seated and
// the watch keeps its fit on the pillow.
const SCALE = 1.25;

function createCamera() {
  const camera = new PerspectiveCamera(
    CAMERA.fov,
    IMAGE.width / IMAGE.height,
    CAMERA.near,
    CAMERA.far,
  );
  camera.position.fromArray(CAMERA.position);
  camera.quaternion.fromArray(CAMERA.quaternion);
  // Keeps R3F from resetting the aspect; FrameFit owns the projection.
  return Object.assign(camera, { manual: true });
}

function FrameFit() {
  const camera = useThree((s) => s.camera as PerspectiveCamera);
  const { width, height } = useThree((s) => s.size);

  useLayoutEffect(() => {
    const fullHeight = (IMAGE.height * width) / IMAGE.width;
    camera.setViewOffset(width, fullHeight, 0, 0, width, height);
  }, [camera, width, height]);

  return null;
}

// Holds rendering until every shader is compiled off the main thread (a first
// render would compile them synchronously and freeze the intro), then reports
// the first drawn frame so the intro may open.
function Ready() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const compiled = useRef(false);

  // A positive priority hands rendering to this callback.
  useFrame((state) => {
    if (compiled.current) state.gl.render(state.scene, state.camera);
  }, 1);

  useEffect(() => {
    let frame = 0;
    let live = true;
    gl.compileAsync(scene, camera).then(() => {
      if (!live) return;
      compiled.current = true;
      invalidate();
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setIntro({ sceneReady: true }));
      });
    });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [gl, scene, camera, invalidate]);

  return null;
}

export default function HeroScene() {
  const [camera] = useState(createCamera);
  const bytesDone = useIntro((s) => s.bytesDone);
  // Above the pedestal's front layer while the roll rises in front of it.
  const [seated, setSeated] = useState(false);
  const onSeated = useCallback(() => {
    setSeated(true);
    advanceStage("seated");
  }, []);

  return (
    <div className={`absolute inset-0 ${seated ? "" : "z-10"}`}>
      <Canvas
        camera={camera}
        dpr={2}
        frameloop="demand"
        gl={{ toneMapping: CustomToneMapping }}
      >
        <FrameFit />
        {bytesDone && (
          <Suspense fallback={null}>
            <group scale={SCALE}>
              <Shadow />
              <Roll onSeated={onSeated}>
                <Watch />
              </Roll>
            </group>
            <Ready />
          </Suspense>
        )}
      </Canvas>
    </div>
  );
}
