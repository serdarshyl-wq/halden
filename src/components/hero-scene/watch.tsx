import { useThree } from "@react-three/fiber";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { use, useLayoutEffect, useRef } from "react";
import {
  type Camera,
  type DataTexture,
  type Group,
  HalfFloatType,
  type Material,
  MathUtils,
  type Mesh,
  type MeshPhysicalMaterial,
  AdditiveBlending,
  Mesh as ThreeMesh,
  type Object3D,
  OrthographicCamera,
  PMREMGenerator,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { HERO_ASSETS, LIFT, TOUCH } from "@/config/hero";
import { loadHdr } from "@/lib/hdr";
import { prepared, reached, useIntro } from "@/lib/intro-store";
import { nextFrame } from "@/lib/turns";
import { reflectionsOf } from "./reflections";
import { useGltf } from "./use-gltf";

// Values from web/dist/hero_camera.json (watch, env) and site_settings.json.
const POSITION = [0, 0.0422, 0.021042] as const;
const QUATERNION = [0.7071068, 0, 0, 0.7071068] as const;
const STUDIO = Object.keys(HERO_ASSETS.envStudio) as Array<
  keyof typeof HERO_ASSETS.envStudio
>;
const STUDIO_WEIGHT = 0.12;
const DAWN_WEIGHT = 1;
// envIntensity per view (site_settings.json, this device's export): front
// 3/4 and back.
export const ENV_INTENSITY = TOUCH
  ? { front: 0.79, back: 0.91 }
  : { front: 0.78, back: 0.76 };
// The case's centre sits this far (m) in front of the group origin.
const CASE_Z = 0.0049;
const HDR_URLS = [
  HERO_ASSETS.envDawn,
  ...STUDIO.map((name) => HERO_ASSETS.envStudio[name]),
];

type EnvName = (typeof STUDIO)[number] | "glass";

// Round bracelet: every joint pivot on one circle (r 31.5 mm), solved from the
// GLB's joint extras. Angles (rad) at the lug link, each link after it, and
// the clasp; q(a) = pose_flat.r · Rx(a − joint_flat_rad) (export notes §7).
const ROUND = { first: -0.8502, link: -0.06909, clasp: -0.4951 };
const JOINT_AXIS = new Vector3(1, 0, 0);

type JointExtras = {
  pose_flat?: { r: number[] };
  joint_flat_rad: number;
  joint_wrist_rad: number;
};

function roundAngle(name: string) {
  if (name === "clasp_cover_a") return ROUND.clasp;
  if (/^bracelet_\d\d_link_00$/.test(name)) return ROUND.first;
  if (/^bracelet_\d\d_link_\d\d$/.test(name)) return ROUND.link;
}

// Moves the bracelet from the wrist pose (0) to the round loop (1), then
// opens the loop towards flat (`open` 0–1).
export function bracelet(scene: Object3D) {
  const joints: {
    object: Object3D;
    base: Quaternion;
    flat: number;
    wrist: number;
    round: number;
  }[] = [];
  scene.traverse((object) => {
    const round = roundAngle(object.name);
    const extras = object.userData as JointExtras;
    if (round === undefined || !extras.pose_flat) return;
    joints.push({
      object,
      base: new Quaternion().fromArray(extras.pose_flat.r),
      flat: extras.joint_flat_rad,
      wrist: extras.joint_wrist_rad,
      round,
    });
  });
  const bend = new Quaternion();
  return (t: number, open = 0) => {
    for (const { object, base, flat, wrist, round } of joints) {
      const angle = MathUtils.lerp(MathUtils.lerp(wrist, round, t), flat, open);
      bend.setFromAxisAngle(JOINT_AXIS, angle - flat);
      object.quaternion.copy(base).multiply(bend);
    }
  };
}

// PMREMGenerator's own parts (three is pinned).
type PmremParts = {
  _renderCube: (...args: unknown[]) => void;
  _equirectMaterial: Material;
  _ggxMaterial: Material;
  _integrationMaterial: Material;
  _boxMesh: Mesh;
  _cubeCamera: Object3D;
  _sourceTarget: WebGLRenderTarget;
};

// The blend's and PMREM's shaders compiled off the main thread before their
// first draw, which would stall it on the GPU's compile. PMREM makes its
// own in a dry run that draws nothing, for maps of `map`'s size.
async function compileEnvShaders(
  gl: WebGLRenderer,
  pmrem: PMREMGenerator,
  quad: Mesh,
  camera: Camera,
  map: DataTexture,
) {
  const parts = pmrem as unknown as PmremParts;
  const draw = parts._renderCube;
  parts._renderCube = () => {};
  pmrem.fromEquirectangular(map).dispose();
  parts._renderCube = draw;
  const box = new Scene();
  for (const material of [
    parts._equirectMaterial,
    parts._ggxMaterial,
    parts._integrationMaterial,
  ]) {
    box.add(new ThreeMesh(parts._boxMesh.geometry, material));
  }
  // As they are drawn: into a target.
  gl.setRenderTarget(parts._sourceTarget);
  const compiled = [
    gl.compileAsync(box, parts._cubeCamera.children[0] as Camera),
    gl.compileAsync(quad, camera),
  ];
  gl.setRenderTarget(null);
  await Promise.all(compiled);
}

// Each studio layer becomes STUDIO_WEIGHT · studio + DAWN_WEIGHT · dawn, then
// PMREM. The sapphire gets dawn alone, so the dial never shows a studio panel.
// One layer per frame: all five at once hold the GPU long enough to stall the
// intro's line. On touch each waits for the GPU to have drawn the one before:
// a phone's GPU puts its drawing off, and the layers would pile up into one
// long hold.
async function heroEnvs(gl: WebGLRenderer, [dawn, ...studio]: DataTexture[]) {
  const pmrem = new PMREMGenerator(gl);
  const material = new ShaderMaterial({
    uniforms: {
      a: { value: dawn },
      b: { value: dawn },
      ka: { value: 0 },
      kb: { value: DAWN_WEIGHT },
    },
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
    fragmentShader:
      "uniform sampler2D a, b; uniform float ka, kb; varying vec2 vUv;\n" +
      "void main() { gl_FragColor = vec4( ka * texture2D( a, vUv ).rgb + kb * texture2D( b, vUv ).rgb, 1.0 ); }",
    depthTest: false,
    depthWrite: false,
  });
  const quad = new ThreeMesh(new PlaneGeometry(2, 2), material);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  await compileEnvShaders(gl, pmrem, quad, camera, dawn);

  const sum = (layer: DataTexture, weight: number) => {
    const target = new WebGLRenderTarget(
      layer.image.width,
      layer.image.height,
      {
        type: HalfFloatType,
        depthBuffer: false,
      },
    );
    material.uniforms.a.value = layer;
    material.uniforms.ka.value = weight;
    gl.setRenderTarget(target);
    gl.render(quad, camera);
    gl.setRenderTarget(null);
    const env = pmrem.fromEquirectangular(target.texture).texture;
    target.dispose();
    return env;
  };

  const layers: [EnvName, Texture][] = [["glass", sum(dawn, 0)]];
  for (const [i, name] of STUDIO.entries()) {
    prepared("envs", layers.length / (STUDIO.length + 1));
    await nextFrame();
    if (TOUCH) await gpuDone(gl);
    layers.push([name, sum(studio[i], STUDIO_WEIGHT)]);
  }
  prepared("envs");
  const envs = Object.fromEntries(layers) as Record<EnvName, Texture>;

  pmrem.dispose();
  material.dispose();
  quad.geometry.dispose();
  return envs;
}

// Resolves, a frame at a time, once the GPU has done the work sent so far
// (never waiting on it).
async function gpuDone(gl: WebGLRenderer) {
  const context = gl.getContext() as WebGL2RenderingContext;
  const sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0)!;
  context.flush();
  while (context.clientWaitSync(sync, 0, 0) === context.TIMEOUT_EXPIRED) {
    await nextFrame();
  }
  context.deleteSync(sync);
}

// Decoded and built once, kept for the page's life; the scene suspends
// until ready. The maps start decoding as soon as the downloads are in,
// while the models parse (hero-scene).
let decoded: Promise<DataTexture[]> | undefined;

export function decodeMaps() {
  return (decoded ??= loadHdr(HDR_URLS).then((maps) => {
    prepared("maps");
    return maps;
  }));
}
const envCache = new WeakMap<
  DataTexture[],
  Promise<Record<EnvName, Texture>>
>();

function loadEnvs(gl: WebGLRenderer, maps: DataTexture[]) {
  let envs = envCache.get(maps);
  if (!envs) {
    envs = heroEnvs(gl, maps);
    envCache.set(maps, envs);
  }
  return envs;
}

export function Watch() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const { scene } = useGltf(HERO_ASSETS.watch);
  const maps = use(decodeMaps());
  const envs = use(loadEnvs(gl, maps));
  const anisotropy = gl.capabilities.getMaxAnisotropy();

  useLayoutEffect(() => {
    scene.traverse((object) => {
      if (!(object as Mesh).isMesh) return;
      const material = (object as Mesh).material as MeshPhysicalMaterial;
      const extras = material.userData as { env?: EnvName; env_gain?: number };
      const glass = material.name === "sapphire";

      material.envMap = envs[glass ? "glass" : (extras.env ?? "env_main")];
      material.envMapRotation.set(Math.PI / 2, 0, 0);
      material.envMapIntensity = ENV_INTENSITY.front * (extras.env_gain ?? 1);
      // Close-ups look at the dial at grazing angles.
      for (const value of Object.values(material)) {
        if ((value as Texture | null)?.isTexture) {
          (value as Texture).anisotropy = anisotropy;
        }
      }
      // Reflection-only crystal: keeps the dial sharp (hero decision, §16.6).
      if (glass) {
        material.transmission = 0;
        material.transparent = true;
        material.blending = AdditiveBlending;
        material.depthWrite = false;
        material.color.setRGB(0, 0, 0);
      }
      material.needsUpdate = true;
    });
    reflectionsOf(scene);
  }, [scene, envs, anisotropy]);

  // Once the roll is open, scrolling through the pinned hero lifts the watch.
  const opened = useIntro((s) => reached(s.stage, "opened"));
  const lift = useRef<Group>(null);

  useLayoutEffect(() => {
    if (!opened || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const { position, rotation, scale } = lift.current!;
    const bendTo = bracelet(scene);
    const bend = { value: 0 };
    const motion = gsap
      .timeline({ paused: true, onUpdate: invalidate })
      .to(position, { y: LIFT.rise, ease: LIFT.riseEase }, 0)
      .to(position, { z: LIFT.forward, ease: LIFT.ease }, 0)
      .to(
        scale,
        { x: LIFT.scale, y: LIFT.scale, z: LIFT.scale, ease: LIFT.ease },
        0,
      )
      .to(rotation, { y: MathUtils.degToRad(LIFT.turn), ease: LIFT.ease }, 0)
      .to(
        bend,
        { value: 1, ease: LIFT.ease, onUpdate: () => bendTo(bend.value) },
        0,
      );
    const trigger = ScrollTrigger.create({
      // From the page's top until the Time section reaches it: the hero's
      // svh, so a hidden address bar never starts it early.
      trigger: "#time",
      start: 0,
      end: "top top",
      scrub: true,
      animation: motion,
    });
    return () => {
      trigger.kill();
      motion.kill();
    };
  }, [opened, invalidate, scene]);

  return (
    <group position={POSITION}>
      <group ref={lift} name="watch_lift">
        {/* The Time section takes the watch from here: settle moves it to
          face the camera, spin turns it about the case's vertical axis. */}
        <group name="time_settle">
          <group name="time_spin" position-z={CASE_Z}>
            <group position-z={-CASE_Z} quaternion={QUATERNION}>
              <primitive object={scene} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
