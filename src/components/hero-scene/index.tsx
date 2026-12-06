"use client";

import "./tone-mapping";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useState } from "react";
import { CustomToneMapping, PerspectiveCamera } from "three";
import { Roll, Shadow } from "./roll";
import { Watch } from "./watch";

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

export default function HeroScene() {
  const [camera] = useState(createCamera);

  return (
    <div className="absolute inset-0">
      <Canvas
        camera={camera}
        dpr={2}
        frameloop="demand"
        gl={{ toneMapping: CustomToneMapping }}
      >
        <FrameFit />
        <Suspense fallback={null}>
          <group scale={SCALE}>
            <Shadow />
            <Roll />
            <Watch />
          </group>
        </Suspense>
      </Canvas>
    </div>
  );
}
