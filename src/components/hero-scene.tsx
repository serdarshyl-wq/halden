"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// Material and light values from docs/web-export-notes.md.
const MODEL_URL = "/models/halden_one.glb";
const ENV_NAMES = ["env_main", "env_mirror", "env_front", "env_full"] as const;
type EnvName = (typeof ENV_NAMES)[number];
const ENV_URLS = ENV_NAMES.map((name) => `/env/${name}_2k.hdr`);
const FINISH = "Gold";
const ENV_INTENSITY = 0.78;
// Env maps were shot in the S8 3/4 studio; this turns them to the H01 studio (yaw -35°).
const ENV_ROTATION = new THREE.Euler(0.204815, -0.609294, 0.018656);

const TARGET = new THREE.Vector3(0, 0.005, 0); // case centre, metres
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const HAND_MAIN = THREE.MathUtils.degToRad(-120); // 4:00
const HAND_RESERVE = THREE.MathUtils.degToRad(45); // 48 h of 72

// Straight top-down from far away: the dial faces the viewer and the bracelet reads flat.
const DISTANCE = 0.3;
const FILL = 0.52; // bracelet length ÷ frame height
const SIDE_MARGIN = 1.15; // narrow screens: room around the case and crown
// Cursor tilt: the dial turns slightly toward the pointer and eases back when it leaves the window.
const TILT = THREE.MathUtils.degToRad(6);
const TILT_DAMPING = 4;

// three AgX → Blender AgX "Medium High Contrast" (web/dist/site_settings.json).
const LUT_IN = [0, 0.1439, 0.2748, 0.3932, 0.4669, 0.5199, 0.5609, 0.5941, 0.6218, 0.6453, 0.6837, 0.714, 0.7386, 0.7592, 0.7919, 0.8272, 0.8527, 0.8773, 1];
const LUT_OUT = [0, 0.0902, 0.1922, 0.3176, 0.4157, 0.4902, 0.5451, 0.5882, 0.6275, 0.6549, 0.698, 0.7333, 0.7608, 0.7804, 0.8157, 0.8471, 0.8745, 0.898, 1];
const glslArray = (values: number[]) => `float[${values.length}](${values.map((v) => v.toFixed(4)).join(", ")})`;

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  `float mhcCurve( float x ) {
  const float I[${LUT_IN.length}] = ${glslArray(LUT_IN)};
  const float O[${LUT_OUT.length}] = ${glslArray(LUT_OUT)};
  for ( int i = 1; i < ${LUT_IN.length}; i ++ ) if ( x <= I[ i ] ) return mix( O[ i - 1 ], O[ i ], ( x - I[ i - 1 ] ) / ( I[ i ] - I[ i - 1 ] ) );
  return 1.0;
}
vec3 mhcEnc( vec3 c ) { return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( vec3( 0.0031308 ), c ) ); }
vec3 mhcDec( vec3 c ) { return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), c ) ); }
vec3 CustomToneMapping( vec3 color ) {
  vec3 d = mhcEnc( AgXToneMapping( color ) );
  return mhcDec( vec3( mhcCurve( d.r ), mhcCurve( d.g ), mhcCurve( d.b ) ) );
}`,
);

async function prepareMaterials(gltf: GLTF, envs: Record<EnvName, THREE.Texture>) {
  const { parser } = gltf;
  const variants: { name: string }[] = parser.json.extensions?.KHR_materials_variants?.variants ?? [];
  const variant = variants.findIndex((v) => v.name === FINISH);
  const meshes: THREE.Mesh[] = [];
  gltf.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });

  await Promise.all(
    meshes.map(async (mesh) => {
      const mappings: { material: number; variants: number[] }[] =
        mesh.userData.gltfExtensions?.KHR_materials_variants?.mappings ?? [];
      const mapping = mappings.find((m) => m.variants.includes(variant));
      if (mapping) {
        mesh.material = await parser.getDependency("material", mapping.material);
        parser.assignFinalMaterial(mesh);
      }
      const material = mesh.material as THREE.MeshPhysicalMaterial;
      material.envMap = envs[(material.userData.env as EnvName) ?? "env_main"];
      material.envMapRotation.copy(ENV_ROTATION);
      material.envMapIntensity = ENV_INTENSITY * (material.userData.env_gain ?? 1);
      // Transmission resamples the dial through a soft render target; reflection-only glass keeps it sharp.
      // No iridescence: three.js overstates the AR coating as blue streaks.
      if (material.transmission > 0) {
        material.transmission = 0;
        material.iridescence = 0;
        material.color.setRGB(0, 0, 0);
        material.blending = THREE.AdditiveBlending;
        material.transparent = true;
        material.depthWrite = false;
      }
      // Blended decals stay smooth when minified; alpha test breaks thin print lines.
      if (material.alphaTest > 0) {
        material.alphaTest = 0;
        material.transparent = true;
        material.depthWrite = false;
      }
      material.needsUpdate = true;
    }),
  );
}

type SceneProps = {
  onReady: (ready: boolean) => void;
  tilt: boolean; // off for reduced motion
};

function Watch({ onReady, tilt }: SceneProps) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.setKTX2Loader(new KTX2Loader().setTranscoderPath("/basis/").detectSupport(gl));
  });
  const hdrs = useLoader(HDRLoader, ENV_URLS);
  const pivot = useRef<THREE.Group>(null!);
  const pointer = useRef(new THREE.Vector2()); // -1…1, y up

  const envs = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const maps = Object.fromEntries(
      ENV_NAMES.map((name, i) => [name, pmrem.fromEquirectangular(hdrs[i]).texture]),
    ) as Record<EnvName, THREE.CubeTexture>;
    pmrem.dispose();
    return maps;
  }, [gl, hdrs]);

  // Half extents (m) of the watch seen from above, around the case centre.
  const extent = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gltf.scene);
    return { x: Math.max(-box.min.x, box.max.x), z: Math.max(-box.min.z, box.max.z) };
  }, [gltf]);

  useEffect(() => {
    let active = true;
    gltf.scene.getObjectByName("hand_main")!.quaternion.setFromAxisAngle(Y_AXIS, HAND_MAIN);
    gltf.scene.getObjectByName("hand_reserve")!.quaternion.setFromAxisAngle(Y_AXIS, HAND_RESERVE);
    prepareMaterials(gltf, envs).then(() => {
      if (!active) return;
      invalidate();
      requestAnimationFrame(() => onReady(true));
    });
    return () => {
      active = false;
    };
  }, [gltf, envs, invalidate, onReady]);

  useEffect(() => {
    if (!tilt) return;
    const move = (e: PointerEvent) => {
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
      invalidate();
    };
    const leave = () => {
      pointer.current.set(0, 0);
      invalidate();
    };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [tilt, invalidate]);

  useFrame(({ camera, size }, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.set(TARGET.x, TARGET.y + DISTANCE, TARGET.z);
    cam.up.set(0, 0, -1); // 12 o'clock at the top
    cam.lookAt(TARGET);
    cam.aspect = size.width / size.height;
    const halfHeight = Math.max(extent.z / FILL, (extent.x * SIDE_MARGIN) / cam.aspect);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfHeight / DISTANCE));
    cam.updateProjectionMatrix();

    // Long idle gaps (demand frameloop) would otherwise snap the first step.
    const dt = Math.min(delta, 0.1);
    const rotation = pivot.current.rotation;
    const x = -TILT * pointer.current.y;
    const z = -TILT * pointer.current.x;
    rotation.x = THREE.MathUtils.damp(rotation.x, x, TILT_DAMPING, dt);
    rotation.z = THREE.MathUtils.damp(rotation.z, z, TILT_DAMPING, dt);
    if (Math.abs(rotation.x - x) + Math.abs(rotation.z - z) > 1e-4) invalidate();
  });

  // Pivot on the case centre.
  return (
    <group ref={pivot} position={[TARGET.x, TARGET.y, TARGET.z]}>
      <primitive object={gltf.scene} position={[-TARGET.x, -TARGET.y, -TARGET.z]} />
    </group>
  );
}

export default function HeroScene(props: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      camera={{ near: DISTANCE / 2, far: DISTANCE * 2 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.CustomToneMapping;
      }}
    >
      <Suspense fallback={null}>
        <Watch {...props} />
      </Suspense>
    </Canvas>
  );
}
