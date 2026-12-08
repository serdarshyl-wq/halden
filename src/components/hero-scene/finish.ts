import {
  type Color,
  type Material,
  type Mesh,
  type MeshPhysicalMaterial,
  type Object3D,
  type PerspectiveCamera,
  Mesh as ThreeMesh,
  Scene,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

type Physical = MeshPhysicalMaterial;
type Variants = {
  variants: { name: string }[];
};
type Mappings = { mappings: { material: number; variants: number[] }[] };

const COLORS = ["color", "emissive", "specularColor"] as const;
const SCALARS = [
  "roughness",
  "metalness",
  "anisotropy",
  "clearcoat",
  "clearcoatRoughness",
  "specularIntensity",
] as const;
// Above zero, each of these turns on its own shader code.
const FEATURES = [
  "clearcoat",
  "anisotropy",
  "iridescence",
  "sheen",
  "transmission",
  "dispersion",
] as const;

// What decides a material's shader: its type, textures and the features it
// uses. Two materials with the same key can be blended without a recompile.
function programKey(material: Physical) {
  const maps = Object.entries(material)
    .filter(([, value]) => (value as Texture | null)?.isTexture)
    .map(([key]) => key);
  const features = FEATURES.filter((key) => material[key] > 0);
  return [material.type, ...maps.sort(), ...features].join();
}

// The blended values a material has (a standard one lacks the physical ones).
type Values = {
  colors: [(typeof COLORS)[number], Color][];
  scalars: [(typeof SCALARS)[number], number][];
};

const read = (material: Physical): Values => ({
  colors: COLORS.filter((key) => material[key]).map((key) => [
    key,
    material[key].clone(),
  ]),
  scalars: SCALARS.filter((key) => material[key] !== undefined).map((key) => [
    key,
    material[key],
  ]),
});

// Blends the watch from its Steel finish (0) to Graphite (1), from the
// GLB's KHR_materials_variants. Materials whose two variants share a shader
// are interpolated in place; the rest (the hand's lacquer, the click's
// polish) swap halfway, their Graphite shaders compiled ahead.
export async function createFinish(
  gltf: GLTF,
  gl: WebGLRenderer,
  camera: PerspectiveCamera,
  scene: Object3D,
) {
  const { parser } = gltf;
  const { variants } = parser.json.extensions
    .KHR_materials_variants as Variants;
  const index = (name: string) => variants.findIndex((v) => v.name === name);
  const steel = index("Steel");
  const graphite = index("Graphite");

  const meshes: Mesh[] = [];
  gltf.scene.traverse((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });

  const blends = new Map<Physical, { from: Values; to: Values }>();
  const swaps: { mesh: Mesh; from: Material; to: Material }[] = [];
  const compile = new Scene();

  await Promise.all(
    meshes.map(async (mesh) => {
      const ext = mesh.userData.gltfExtensions?.KHR_materials_variants as
        Mappings | undefined;
      if (!ext) return;
      const pick = (variant: number) =>
        ext.mappings.find((m) => m.variants.includes(variant))?.material;
      const [a, b] = [pick(steel), pick(graphite)];
      if (a === undefined || b === undefined || a === b) return;

      const current = mesh.material as Physical;
      const target = (await parser.getDependency("material", b)) as Physical;
      // The variant copies use the same environment as the shown material.
      target.envMap = current.envMap;
      target.envMapRotation.copy(current.envMapRotation);
      target.envMapIntensity = current.envMapIntensity;

      if (programKey(current) === programKey(target)) {
        if (!blends.has(current)) {
          blends.set(current, { from: read(current), to: read(target) });
        }
        return;
      }
      mesh.material = target;
      parser.assignFinalMaterial(mesh);
      const to = mesh.material as Material;
      mesh.material = current;
      swaps.push({ mesh, from: current, to });
      compile.add(new ThreeMesh(mesh.geometry, to));
    }),
  );
  await gl.compileAsync(compile, camera, scene as Scene);

  let shown = -1;
  return {
    // Graphite materials swapped in: not in the scene until then.
    swapped: swaps.map((swap) => swap.to as Physical),
    set(t: number) {
      if (t === shown) return;
      shown = t;
      for (const [material, { from, to }] of blends) {
        from.colors.forEach(([key, color], i) =>
          material[key].lerpColors(color, to.colors[i][1], t),
        );
        from.scalars.forEach(([key, value], i) => {
          material[key] = value + (to.scalars[i][1] - value) * t;
        });
      }
      for (const { mesh, from, to } of swaps) {
        mesh.material = t < 0.5 ? from : to;
      }
    },
  };
}

export type Finish = Awaited<ReturnType<typeof createFinish>>;
