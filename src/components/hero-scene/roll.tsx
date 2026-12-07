import { useLoader, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { type ReactNode, use, useLayoutEffect, useMemo, useRef } from "react";
import {
  AnimationClip,
  AnimationMixer,
  type Group,
  LoopOnce,
  type Mesh,
  type MeshBasicMaterial,
  ShaderMaterial,
  type Texture,
  TextureLoader,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { ENTRANCE, HERO_ASSETS } from "@/config/hero";
import { getIntro, reached, useIntro } from "@/lib/intro-store";
import { useGltf } from "./use-gltf";

// Values from web/dist/hero_camera.json (roll, shadow).
const SHADOW_SIZE = 0.32;
const K_MID = 0.72479;

// Opening progress (open_fix weight) shared by the lightmaps and the shadow.
const blend = { value: 0 };
// The shadow grows in as the roll settles onto the pedestal.
const shadowOpacity = { value: 0 };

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
      uniforms: {
        a: { value: closed },
        b: { value: open },
        t: blend,
        o: shadowOpacity,
      },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader:
        "uniform sampler2D a, b; uniform float t, o; varying vec2 vUv;\n" +
        "void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, o * mix( texture2D( a, vUv ).a, texture2D( b, vUv ).a, t ) ); }",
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

export function Roll({
  children,
  onSeated,
}: {
  children: ReactNode;
  onSeated: () => void;
}) {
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

  // Reduced motion shows it seated and open; otherwise it waits below the
  // frame in front of the pedestal, then rises and slides back onto it with
  // its shadow, and opens once the intro cues it.
  const entering = useIntro((s) => reached(s.stage, "entrance"));
  const lift = useRef<Group>(null);

  useLayoutEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = { opened: reduced ? 1 : 0 };
    const draw = () => {
      opening.apply(state.opened);
      invalidate();
    };
    const position = lift.current!.position;
    position.set(0, reduced ? 0 : -ENTRANCE.drop, reduced ? 0 : ENTRANCE.forward);
    shadowOpacity.value = reduced ? 1 : 0;
    draw();
    if (reduced) onSeated();
    if (reduced || !entering) return;

    const slide = { duration: ENTRANCE.slide, ease: ENTRANCE.slideEase };
    const entrance = gsap
      .timeline({ onUpdate: draw })
      .to(position, { y: 0, duration: ENTRANCE.rise, ease: ENTRANCE.riseEase })
      .to(position, { z: 0, ...slide }, ENTRANCE.rise - slide.duration)
      .to(shadowOpacity, { value: 1, ...slide }, "<")
      .call(onSeated)
      .to(
        state,
        { opened: 1, duration: opening.duration, ease: "none" },
        `+=${ENTRANCE.hold}`,
      )
      .timeScale(1 / getIntro().pace);
    return () => {
      entrance.kill();
    };
  }, [opening, invalidate, entering, onSeated]);

  // The watch sits inside the roll and travels with it.
  return (
    <group ref={lift}>
      <primitive object={gltf.scene} />
      {children}
    </group>
  );
}
