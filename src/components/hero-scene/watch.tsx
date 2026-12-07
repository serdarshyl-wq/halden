import { useLoader, useThree } from "@react-three/fiber";
import { use, useLayoutEffect } from "react";
import {
  type DataTexture,
  HalfFloatType,
  type Mesh,
  type MeshPhysicalMaterial,
  AdditiveBlending,
  Mesh as ThreeMesh,
  OrthographicCamera,
  PMREMGenerator,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { HERO_ASSETS } from "@/config/hero";
import { useGltf } from "./use-gltf";

// Values from web/dist/hero_camera.json (watch, env) and site_settings.json.
const POSITION = [0, 0.0422, 0.021042] as const;
const QUATERNION = [0.7071068, 0, 0, 0.7071068] as const;
const STUDIO = Object.keys(HERO_ASSETS.envStudio) as Array<
  keyof typeof HERO_ASSETS.envStudio
>;
const STUDIO_WEIGHT = 0.12;
const DAWN_WEIGHT = 1;
const ENV_INTENSITY = 0.78;
const HDR_URLS = [
  HERO_ASSETS.envDawn,
  ...STUDIO.map((name) => HERO_ASSETS.envStudio[name]),
];

type EnvName = (typeof STUDIO)[number] | "glass";

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// Each studio layer becomes STUDIO_WEIGHT · studio + DAWN_WEIGHT · dawn, then
// PMREM. The sapphire gets dawn alone, so the dial never shows a studio panel.
// One layer per frame: all five at once hold the GPU long enough to stall the
// intro's line.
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

  const sum = (layer: DataTexture, weight: number) => {
    const target = new WebGLRenderTarget(layer.image.width, layer.image.height, {
      type: HalfFloatType,
      depthBuffer: false,
    });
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
    await nextFrame();
    layers.push([name, sum(studio[i], STUDIO_WEIGHT)]);
  }
  const envs = Object.fromEntries(layers) as Record<EnvName, Texture>;

  pmrem.dispose();
  material.dispose();
  quad.geometry.dispose();
  return envs;
}

// Built once and kept for the page's life; the scene suspends until ready.
const envCache = new WeakMap<DataTexture[], Promise<Record<EnvName, Texture>>>();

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
  const { scene } = useGltf(HERO_ASSETS.watch);
  const maps = useLoader(HDRLoader, HDR_URLS);
  const envs = use(loadEnvs(gl, maps));

  useLayoutEffect(() => {
    scene.traverse((object) => {
      if (!(object as Mesh).isMesh) return;
      const material = (object as Mesh).material as MeshPhysicalMaterial;
      const extras = material.userData as { env?: EnvName; env_gain?: number };
      const glass = material.name === "sapphire";

      material.envMap = envs[glass ? "glass" : (extras.env ?? "env_main")];
      material.envMapRotation.set(Math.PI / 2, 0, 0);
      material.envMapIntensity = ENV_INTENSITY * (extras.env_gain ?? 1);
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
  }, [scene, envs]);

  return (
    <group position={POSITION} quaternion={QUATERNION}>
      <primitive object={scene} />
    </group>
  );
}
