import {
  type Color,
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
import { compileInTurns } from "./compile";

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

// The finishes in order: the watch blends from one to the next (set's t,
// 0 Steel, 1 Graphite, 2 Gold), from the GLB's KHR_materials_variants.
const ORDER = ["Steel", "Graphite", "Gold"];
export const finishAt = (name: string) => ORDER.indexOf(name);

// Where a material's variants share a shader they are interpolated in
// place; where one does not (the hand's lacquer, the click's polish), its
// own copy is swapped in halfway, compiled ahead (`prepare` sets it up
// first, so it compiles once).
export async function createFinish(
  gltf: GLTF,
  gl: WebGLRenderer,
  camera: PerspectiveCamera,
  scene: Object3D,
  prepare: (material: Physical) => void,
) {
  const { parser } = gltf;
  const { variants } = parser.json.extensions
    .KHR_materials_variants as Variants;
  const order = ORDER.map((name) => variants.findIndex((v) => v.name === name));

  const meshes: Mesh[] = [];
  gltf.scene.traverse((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });

  // Per mesh, the material shown for each finish and its values.
  const tracks: { mesh: Mesh; shown: Physical[]; values: Values[] }[] = [];
  const swapped = new Set<Physical>();
  const compile = new Scene();

  await Promise.all(
    meshes.map(async (mesh) => {
      const ext = mesh.userData.gltfExtensions?.KHR_materials_variants as
        Mappings | undefined;
      if (!ext) return;
      const picks = order.map(
        (variant) =>
          ext.mappings.find((m) => m.variants.includes(variant))?.material,
      );
      if (picks.some((pick) => pick === undefined)) return;
      if (picks.every((pick) => pick === picks[0])) return;

      const current = mesh.material as Physical;
      const shown: Physical[] = [current];
      const values: Values[] = [read(current)];
      for (const pick of picks.slice(1)) {
        const target = (await parser.getDependency(
          "material",
          pick!,
        )) as Physical;
        // The variant copies use the same environment as the shown material.
        target.envMap = current.envMap;
        target.envMapRotation.copy(current.envMapRotation);
        target.envMapIntensity = current.envMapIntensity;
        values.push(read(target));
        const last = shown.at(-1)!;
        if (programKey(last) === programKey(target)) {
          shown.push(last);
          continue;
        }
        mesh.material = target;
        parser.assignFinalMaterial(mesh);
        const own = mesh.material as Physical;
        mesh.material = current;
        prepare(own);
        shown.push(own);
        swapped.add(own);
        compile.add(new ThreeMesh(mesh.geometry, own));
      }
      tracks.push({ mesh, shown, values });
    }),
  );
  await compileInTurns(gl, compile, camera, scene as Scene);

  const apply = (material: Physical, from: Values, to: Values, t: number) => {
    from.colors.forEach(([key, color], i) =>
      material[key].lerpColors(color, to.colors[i][1], t),
    );
    from.scalars.forEach(([key, value], i) => {
      material[key] = value + (to.scalars[i][1] - value) * t;
    });
  };

  // Two finishes (set's t of each, whole), `f` of the way from one to the
  // other; a swapped material shows its own values.
  let at = "";
  const done = new Set<Physical>();
  const blend = (from: number, to: number, f: number) => {
    const key = `${from} ${to} ${f}`;
    if (key === at) return;
    at = key;
    done.clear();
    for (const { mesh, shown, values } of tracks) {
      const [a, b] = [shown[from], shown[to]];
      const material = a === b || f < 0.5 ? a : b;
      mesh.material = material;
      if (done.has(material)) continue;
      done.add(material);
      if (a === b) apply(a, values[from], values[to], f);
      else {
        const own = values[material === a ? from : to];
        apply(material, own, own, 0);
      }
    }
  };
  return {
    // Finish materials swapped in: not in the scene until then.
    swapped: [...swapped],
    // Another mesh showing one of the watch's materials (as its Steel)
    // follows that material through the finishes.
    follow(mesh: Mesh) {
      const track = tracks.find((t) => t.shown[0] === mesh.material);
      if (!track) return;
      tracks.push({ ...track, mesh });
      at = "";
    },
    blend,
    set(t: number) {
      const i = Math.min(Math.floor(t), ORDER.length - 2);
      blend(i, i + 1, t - i);
    },
  };
}
