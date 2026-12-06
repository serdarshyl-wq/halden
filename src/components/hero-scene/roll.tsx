import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { use, useLayoutEffect, useMemo, useRef } from "react";
import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  type Mesh,
  type MeshBasicMaterial,
  ShaderMaterial,
  type Texture,
  TextureLoader,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { HERO_ASSETS } from "@/config/hero";
import { getIntro, useIntro } from "@/lib/intro-store";
import { useGltf } from "./use-gltf";

// Values from web/dist/hero_camera.json (roll, shadow).
const SHADOW_SIZE = 0.32;
const K_MID = 0.72479;

// Opening progress (open_fix weight) shared by the lightmaps and the shadow.
const blend = { value: 0 };

type VariantMaps = Map<Mesh, { mid: Texture; open: Texture }>;

const variantCache = new WeakMap<GLTF, Promise<VariantMaps>>();

async function variantMap(gltf: GLTF, mesh: Mesh, name: string) {
  const { variants } = gltf.parser.json.extensions.KHR_materials_variants;
  const index = variants.findIndex((v: { name: string }) => v.name === name);
  const { mappings } = mesh.userData.gltfExtensions.KHR_materials_variants;
  const { material } = mappings.find((m: { variants: number[] }) =>
    m.variants.includes(index),
  );
  const resolved = await gltf.parser.getDependency("material", material);
  return (resolved as MeshBasicMaterial).map!;
}

// Mid and open lightmaps live in KHR_materials_variants; read them once per GLB.
function loadVariantMaps(gltf: GLTF) {
  let maps = variantCache.get(gltf);
  if (!maps) {
    const meshes: Mesh[] = [];
    gltf.scene.traverse((o) => (o as Mesh).isMesh && meshes.push(o as Mesh));
    maps = Promise.all(
      meshes.map(async (mesh) => {
        const [mid, open] = await Promise.all([
          variantMap(gltf, mesh, "mid"),
          variantMap(gltf, mesh, "open"),
        ]);
        return [mesh, { mid, open }] as const;
      }),
    ).then((entries) => new Map(entries));
    variantCache.set(gltf, maps);
  }
  return maps;
}

// Closed → mid (smoothstep) → open, weighted by the lid's open_fix morph.
function blendLightmaps(
  material: MeshBasicMaterial,
  maps: { mid: Texture; open: Texture },
) {
  material.toneMapped = false;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      mapMid: { value: maps.mid },
      mapOpen: { value: maps.open },
      uBlend: blend,
      kMid: { value: K_MID },
    });
    shader.fragmentShader =
      "uniform sampler2D mapMid, mapOpen;\nuniform float uBlend, kMid;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `float wc = 1.0 - smoothstep( 0.0, kMid, uBlend ), wo = clamp( ( uBlend - kMid ) / ( 1.0 - kMid ), 0.0, 1.0 );
diffuseColor *= wc * texture2D( map, vMapUv ) + ( 1.0 - wc - wo ) * texture2D( mapMid, vMapUv ) + wo * texture2D( mapOpen, vMapUv );`,
      );
  };
  material.needsUpdate = true;
}

function withAnisotropy(textures: Texture[], anisotropy: number) {
  for (const texture of textures) texture.anisotropy = anisotropy;
  return textures;
}

export function Shadow() {
  const gl = useThree((s) => s.gl);
  const textures = useLoader(TextureLoader, [
    HERO_ASSETS.shadowClosed,
    HERO_ASSETS.shadowOpen,
  ]);

  // The pedestal is seen at a grazing angle; without anisotropy the shadow smears.
  const material = useMemo(() => {
    const [closed, open] = withAnisotropy(
      textures,
      gl.capabilities.getMaxAnisotropy(),
    );
    return new ShaderMaterial({
      uniforms: { a: { value: closed }, b: { value: open }, t: blend },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader:
        "uniform sampler2D a, b; uniform float t; varying vec2 vUv;\n" +
        "void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, mix( texture2D( a, vUv ).a, texture2D( b, vUv ).a, t ) ); }",
      transparent: true,
      depthWrite: false,
    });
  }, [gl, textures]);

  return (
    <mesh rotation-x={-Math.PI / 2} material={material}>
      <planeGeometry args={[SHADOW_SIZE, SHADOW_SIZE]} />
    </mesh>
  );
}

export function Roll() {
  const gltf = useGltf(HERO_ASSETS.roll);
  const variantMaps = use(loadVariantMaps(gltf));
  const invalidate = useThree((s) => s.invalidate);

  const opening = useMemo(() => {
    const mixer = new AnimationMixer(gltf.scene);
    const clip = AnimationClip.findByName(gltf.animations, "roll_opening")!;
    const action = mixer.clipAction(clip).setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play().paused = true;

    let lid: Mesh | undefined;
    gltf.scene.traverse((o) => {
      if ((o as Mesh).morphTargetInfluences) lid = o as Mesh;
    });

    // progress 0 → 1 over the clip; the clip carries its own easing.
    const apply = (progress: number) => {
      action.time = progress * clip.duration;
      mixer.update(0);
      blend.value = lid!.morphTargetInfluences![0];
    };
    return { apply, duration: clip.duration };
  }, [gltf]);

  useLayoutEffect(() => {
    for (const [mesh, maps] of variantMaps) {
      blendLightmaps(mesh.material as MeshBasicMaterial, maps);
    }
  }, [variantMaps]);

  // Reduced motion shows the open state; otherwise play once when the intro ends.
  const introDone = useIntro((s) => s.phase === "done");
  const startedAt = useRef<number | null>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    opening.apply(reduced ? 1 : 0);
    done.current = reduced;
    invalidate();
  }, [opening, invalidate]);

  useLayoutEffect(() => {
    if (introDone) invalidate();
  }, [introDone, invalidate]);

  useFrame(() => {
    if (done.current || getIntro().phase !== "done") return;
    const now = performance.now() / 1000;
    startedAt.current ??= now;
    const elapsed = now - startedAt.current;
    const progress = Math.min(1, elapsed / opening.duration);
    opening.apply(progress);
    done.current = progress === 1;
    invalidate();
  });

  return <primitive object={gltf.scene} />;
}
