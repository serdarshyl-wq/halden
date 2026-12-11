import type { MeshPhysicalMaterial } from "three";

// What the watch reflects, patched into its materials (and their strip
// copies, which take the same patch). Its colour: the dawn's cast taken
// out by `neutral` (0–1), the light's shape kept, so a finish shows its
// own. A band of light passing over it: added to what its metals reflect,
// at a height of the view, the way a strip light passing over it would
// show; a surface facing up catches it a little early, a rough one
// spreads it, as dim. Each does nothing at 0.
export function createReflections(materials: MeshPhysicalMaterial[]) {
  const uniforms = {
    neutral: { value: 0 },
    sweepAt: { value: 0 },
    sweepWidth: { value: 1 },
    sweepFacing: { value: 0 },
    sweepStrength: { value: 0 },
  };
  for (const material of materials) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader =
        "uniform float neutral, sweepAt, sweepWidth, sweepFacing, sweepStrength;\n" +
        shader.fragmentShader.replace(
          "#include <lights_fragment_maps>",
          `#include <lights_fragment_maps>
#define GREY( c ) mix( c, vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), neutral )
#if defined( RE_IndirectDiffuse )
if ( neutral > 0.0 ) iblIrradiance = GREY( iblIrradiance );
#endif
#if defined( RE_IndirectSpecular )
if ( neutral > 0.0 ) {
  radiance = GREY( radiance );
  clearcoatRadiance = GREY( clearcoatRadiance );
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
    material.needsUpdate = true;
  }

  return {
    neutral(k: number) {
      uniforms.neutral.value = k;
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
