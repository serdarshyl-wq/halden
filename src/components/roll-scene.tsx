"use client";

import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useState } from "react";
import { type Mesh, PerspectiveCamera, TextureLoader } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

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
const SHADOW_SIZE = 0.32;
// Enlarges the roll about the pedestal centre, so it stays seated. The watch
// goes in the same group to keep its fit on the pillow.
const ROLL_SCALE = 1.25;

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

function Roll() {
  const gl = useThree((s) => s.gl);
  const { scene } = useLoader(GLTFLoader, "/models/halden_roll.glb", (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.setKTX2Loader(
      new KTX2Loader().setTranscoderPath("/basis/").detectSupport(gl),
    );
  });

  // Light is baked into the lightmaps: unlit and already display-referred.
  useLayoutEffect(() => {
    scene.traverse((object) => {
      if ((object as Mesh).isMesh) {
        ((object as Mesh).material as { toneMapped: boolean }).toneMapped =
          false;
      }
    });
  }, [scene]);

  return <primitive object={scene} />;
}

function Shadow() {
  const gl = useThree((s) => s.gl);
  const texture = useLoader(TextureLoader, "/textures/shadow_roll.webp");

  return (
    <mesh rotation-x={-Math.PI / 2}>
      <planeGeometry args={[SHADOW_SIZE, SHADOW_SIZE]} />
      <meshBasicMaterial
        map={texture}
        // The pedestal is seen at a grazing angle; without this the shadow smears.
        map-anisotropy={gl.capabilities.getMaxAnisotropy()}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

export default function RollScene() {
  const [camera] = useState(createCamera);

  return (
    <div className="absolute inset-0">
      <Canvas camera={camera} dpr={2} frameloop="demand">
        <FrameFit />
        <Suspense fallback={null}>
          <group scale={ROLL_SCALE}>
            <Shadow />
            <Roll />
          </group>
        </Suspense>
      </Canvas>
    </div>
  );
}
