import { useLoader, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { type ReactNode, use, useLayoutEffect, useMemo, useRef } from "react";
import {
  AnimationClip,
  AnimationMixer,
  Color,
  type Group,
  LoopOnce,
  type Matrix4,
  type Mesh,
  type MeshBasicMaterial,
  ShaderMaterial,
  type Texture,
  TextureLoader,
  type WebGLProgramParametersWithUniforms,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { ENTRANCE, HERO_ASSETS } from "@/config/hero";
import { advanceStage, getIntro, reached, useIntro } from "@/lib/intro-store";
import { useGltf } from "./use-gltf";

// Values from web/dist/hero_camera.json (roll, shadow).
const SHADOW_SIZE = 0.32;
const K_MID = 0.72479;

// Opening progress (open_fix weight) shared by the lightmaps and the shadow.
const blend = { value: 0 };
// The shadow grows in as the roll settles onto the pedestal.
const shadowOpacity = { value: 0 };
// Leaving the hero, roll and shadow fade into the page colour (1 → 0).
export const rollFade = { value: 1 };
const INK = new Color("#0e0c0a");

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

// The lightmaps carry the watch's shadow on the pillow; the site takes it out.
// On the pillow's front (z in roll mm from `face[0]`, faded in over `fade`),
// across the shadow's width (|x| < `side`, centred on the case, faded out over
// `fade`), each point takes the suede beside the shadow on its left and right,
// blended across. Each side is a patch of taps (`reach` mm out, ±`spread` mm
// along the pillow), weighted to their brightness so the crown's shadow drops
// out and the suede grain does not streak. Their UVs come from the surface's
// UV / position gradients.
const IMPRINT = { face: [2, 25], side: 38, fade: 6, reach: 6, spread: 4 };

const glsl = (n: number) => n.toFixed(4);

// Tap offsets (mm) of one side's patch, outward from its edge.
const PATCH = [0, 0.5, 1].flatMap((u) =>
  [-1, -0.5, 0, 0.5, 1].map((v) => [u * IMPRINT.reach, v * IMPRINT.spread]),
);

const suedeSide = (sign: 1 | -1) =>
  `vec3 suede${sign > 0 ? "Right" : "Left"}( vec2 uv, mat2 toUv, float x, float wc, float wo ) {
  vec3 sum = vec3( 0.0 );
  float total = 0.0;
  for ( int i = 0; i < ${PATCH.length}; i ++ ) {
    vec3 c = lightmap( uv + toUv * ( vec2( ${glsl(sign * IMPRINT.side)} - x, 0.0 ) + vec2( ${glsl(sign)}, 1.0 ) * PATCH[ i ] ), wc, wo );
    float w = pow( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) + 1e-4, 4.0 );
    sum += w * c;
    total += w;
  }
  return sum / total;
}`;

// Puts suede in place of the watch's shadow on the pillow (IMPRINT).
function takeOutImprint(
  shader: WebGLProgramParametersWithUniforms,
  toRoll: Matrix4,
) {
  shader.uniforms.toRoll = { value: toRoll };
  shader.vertexShader =
    "uniform mat4 toRoll;\nvarying vec3 vRoll;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvRoll = ( toRoll * vec4( transformed, 1.0 ) ).xyz;",
    );
  shader.fragmentShader =
    "varying vec3 vRoll;\n" +
    shader.fragmentShader
      .replace(
        "void main() {",
        `vec3 lightmap( vec2 uv, float wc, float wo ) {
  return wc * textureLod( map, uv, 0.0 ).rgb + ( 1.0 - wc - wo ) * textureLod( mapMid, uv, 0.0 ).rgb + wo * textureLod( mapOpen, uv, 0.0 ).rgb;
}
const vec2 PATCH[ ${PATCH.length} ] = vec2[]( ${PATCH.map(([u, v]) => `vec2( ${glsl(u)}, ${glsl(v)} )`).join(", ")} );
${suedeSide(-1)}
${suedeSide(1)}
void main() {`,
      )
      .replace(
        "#include <opaque_fragment>",
        `// UV per roll mm, from screen gradients (outside the branch below).
mat2 toUv = mat2( dFdx( vMapUv ), dFdy( vMapUv ) ) * inverse( mat2( dFdx( vRoll.xy ), dFdy( vRoll.xy ) ) );
if ( abs( vRoll.x ) < ${glsl(IMPRINT.side)} && vRoll.z > ${glsl(IMPRINT.face[0])} && vRoll.z < ${glsl(IMPRINT.face[1])} ) {
  vec3 left = suedeLeft( vMapUv, toUv, vRoll.x, wc, wo );
  vec3 right = suedeRight( vMapUv, toUv, vRoll.x, wc, wo );
  vec3 suede = mix( left, right, ( vRoll.x + ${glsl(IMPRINT.side)} ) / ${glsl(2 * IMPRINT.side)} );
  float band = ( 1.0 - smoothstep( ${glsl(IMPRINT.side - IMPRINT.fade)}, ${glsl(IMPRINT.side)}, abs( vRoll.x ) ) )
  * smoothstep( ${glsl(IMPRINT.face[0])}, ${glsl(IMPRINT.face[0] + IMPRINT.fade)}, vRoll.z );
  outgoingLight = mix( outgoingLight, suede, band );
}
#include <opaque_fragment>`,
      );
}

// Closed → mid (smoothstep) → open, weighted by the lid's open_fix morph.
// With `toRoll` (mesh → roll mm), the watch's shadow is taken out too.
function blendLightmaps(
  material: MeshBasicMaterial,
  maps: { mid: Texture; open: Texture },
  toRoll?: Matrix4,
) {
  material.toneMapped = false;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      mapMid: { value: maps.mid },
      mapOpen: { value: maps.open },
      uBlend: blend,
      kMid: { value: K_MID },
      uFade: rollFade,
      ink: { value: INK },
    });
    shader.fragmentShader =
      "uniform sampler2D mapMid, mapOpen;\nuniform float uBlend, kMid, uFade;\nuniform vec3 ink;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `float wc = 1.0 - smoothstep( 0.0, kMid, uBlend ), wo = clamp( ( uBlend - kMid ) / ( 1.0 - kMid ), 0.0, 1.0 );
diffuseColor *= wc * texture2D( map, vMapUv ) + ( 1.0 - wc - wo ) * texture2D( mapMid, vMapUv ) + wo * texture2D( mapOpen, vMapUv );`,
      );
    if (toRoll) takeOutImprint(shader, toRoll);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight = mix( ink, outgoingLight, uFade );\n#include <opaque_fragment>",
    );
  };
  // Its own program: the shared lightmap material keeps the shadow.
  if (toRoll) material.customProgramCacheKey = () => "roll-pillow";
  material.needsUpdate = true;
}

// The pillow is in the static mesh; it gets its own material.
function withoutImprint(mesh: Mesh, maps: { mid: Texture; open: Texture }) {
  const material = (mesh.material as MeshBasicMaterial).clone();
  mesh.updateMatrix();
  blendLightmaps(material, maps, mesh.matrix.clone());
  mesh.material = material;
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
        f: rollFade,
      },
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader:
        "uniform sampler2D a, b; uniform float t, o, f; varying vec2 vUv;\n" +
        "void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, o * f * mix( texture2D( a, vUv ).a, texture2D( b, vUv ).a, t ) ); }",
      transparent: true,
      depthWrite: false,
    });
  }, [gl, textures]);

  return (
    <mesh name="roll_shadow" rotation-x={-Math.PI / 2} material={material}>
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
      if (mesh.name === "roll_static") withoutImprint(mesh, maps);
      else blendLightmaps(mesh.material as MeshBasicMaterial, maps);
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
    position.set(
      0,
      reduced ? 0 : -ENTRANCE.drop,
      reduced ? 0 : ENTRANCE.forward,
    );
    shadowOpacity.value = reduced ? 1 : 0;
    draw();
    if (reduced) {
      onSeated();
      advanceStage("opened");
    }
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
      .call(() => advanceStage("opened"))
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
