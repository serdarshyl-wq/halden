import type {
  Material,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  WebGLProgramParametersWithUniforms,
} from "three";
import { FINISHES } from "@/config/finishes";

// One set per loaded watch, its lit materials (all but the crystal) patched
// as it loads, so the intro's compile already holds the patch.
const made = new WeakMap<Object3D, ReturnType<typeof createReflections>>();

export function reflectionsOf(watch: Object3D) {
  let reflections = made.get(watch);
  if (!reflections) {
    const materials: MeshPhysicalMaterial[] = [];
    watch.traverse((object) => {
      const material = (object as Mesh).material as Material;
      if ((object as Mesh).isMesh && material.name !== "sapphire") {
        materials.push(material as MeshPhysicalMaterial);
      }
    });
    reflections = createReflections(materials, FINISHES.light);
    made.set(watch, reflections);
  }
  return reflections;
}

// What the watch reflects, patched into its materials, a finish's own
// copies and the strip copies. In Finishes (`neutral`, 0–1) the dawn's colour goes, the light
// keeping its brightest channel, but for `warm` of it (each finish its
// own: Gold keeps the warmth that is its colour), and the light's
// contrast about `mid` rises to `contrast`: each finish in its own colour,
// lit as brightly. A band of light passing over it: added to what its
// metals reflect, at a height of the view, the way a strip light passing
// over it would show; a surface facing up catches it a little early, a
// rough one spreads it, as dim. Each does nothing at 0.
function createReflections(
  materials: MeshPhysicalMaterial[],
  { contrast, mid }: { contrast: number; mid: number },
) {
  const uniforms = {
    lightNeutral: { value: 0 },
    lightContrast: { value: contrast },
    lightMid: { value: mid },
    sweepAt: { value: 0 },
    sweepWidth: { value: 1 },
    sweepFacing: { value: 0 },
    sweepStrength: { value: 0 },
  };
  const warm = { value: 0 };

  const patch = (
    shader: WebGLProgramParametersWithUniforms,
    lightWarm: { value: number },
  ) => {
    Object.assign(shader.uniforms, uniforms, { lightWarm });
    shader.fragmentShader =
      `uniform float lightNeutral, lightWarm, lightContrast, lightMid;
uniform float sweepAt, sweepWidth, sweepFacing, sweepStrength;
vec3 finishLight( vec3 c ) {
  vec3 lit = mix( vec3( max( c.r, max( c.g, c.b ) ) ), c, lightWarm );
  lit = lightMid * pow( max( lit, vec3( 1e-6 ) ) / lightMid, vec3( lightContrast ) );
  return mix( c, lit, lightNeutral );
}
` +
      shader.fragmentShader.replace(
        "#include <lights_fragment_maps>",
        `#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse )
if ( lightNeutral > 0.0 ) iblIrradiance = finishLight( iblIrradiance );
#endif
#if defined( RE_IndirectSpecular )
if ( lightNeutral > 0.0 ) {
  radiance = finishLight( radiance );
  clearcoatRadiance = finishLight( clearcoatRadiance );
}
if ( sweepStrength > 0.0 ) {
  float spread = 1.0 + 2.0 * material.roughness;
  float facing = reflect( - geometryViewDir, geometryNormal ).y;
  float d = ( geometryPosition.y + sweepFacing * facing - sweepAt ) / ( sweepWidth * spread );
  radiance += sweepStrength / spread * exp( - d * d );
}
#endif`,
      );
  };
  // One shader for all: the same patch, each material its own warmth.
  const light = (material: MeshPhysicalMaterial, own = warm) => {
    material.onBeforeCompile = (shader) => patch(shader, own);
    material.needsUpdate = true;
  };
  for (const material of materials) light(material);

  return {
    // Into Finishes (0–1), the watch keeping `share` of the dawn's warmth.
    neutral(k: number, share: number) {
      uniforms.lightNeutral.value = k;
      warm.value = share;
    },
    // A finish's own copy of a material, sharing the watch's warmth.
    add(material: MeshPhysicalMaterial) {
      light(material);
    },
    // A strip's copy of one of the materials, keeping `share` of it.
    copy(material: MeshPhysicalMaterial, share: number) {
      light(material, { value: share });
    },
    // The band's middle at `at`, `width` high, catching surfaces facing
    // up `facing` early (view units), at `strength`.
    sweep(at: number, width: number, facing: number, strength: number) {
      uniforms.sweepAt.value = at;
      uniforms.sweepWidth.value = width;
      uniforms.sweepFacing.value = facing;
      uniforms.sweepStrength.value = strength;
    },
  };
}
