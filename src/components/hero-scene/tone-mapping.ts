import { ShaderChunk } from "three";

// three AgX → Blender AgX Medium High Contrast, per channel (web/dist/site_settings.json).
const LUT_IN = [
  0, 0.1439, 0.2748, 0.3932, 0.4669, 0.5199, 0.5609, 0.5941, 0.6218, 0.6453,
  0.6837, 0.714, 0.7386, 0.7592, 0.7919, 0.8272, 0.8527, 0.8773, 1,
];
const LUT_OUT = [
  0, 0.0902, 0.1922, 0.3176, 0.4157, 0.4902, 0.5451, 0.5882, 0.6275, 0.6549,
  0.698, 0.7333, 0.7608, 0.7804, 0.8157, 0.8471, 0.8745, 0.898, 1,
];

// The curve as one comparison per segment: no array constants, so it also
// compiles in GLSL ES 1.0 shaders (three's OutputPass, behind the depth of
// field).
const f = (v: number) => v.toFixed(4);
const segments = LUT_IN.slice(1)
  .map(
    (x, i) =>
      `  if ( x <= ${f(x)} ) return mix( ${f(LUT_OUT[i])}, ${f(LUT_OUT[i + 1])}, ( x - ${f(LUT_IN[i])} ) / ${f(x - LUT_IN[i])} );`,
  )
  .join("\n");

// Must run before the first shader compiles; used with CustomToneMapping.
ShaderChunk.tonemapping_pars_fragment =
  ShaderChunk.tonemapping_pars_fragment.replace(
    "vec3 CustomToneMapping( vec3 color ) { return color; }",
    `float mhcCurve( float x ) {
${segments}
  return 1.0;
}
vec3 mhcEnc( vec3 c ) { return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( vec3( 0.0031308 ), c ) ); }
vec3 mhcDec( vec3 c ) { return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), c ) ); }
vec3 CustomToneMapping( vec3 color ) {
  vec3 d = mhcEnc( AgXToneMapping( color ) );
  return mhcDec( vec3( mhcCurve( d.r ), mhcCurve( d.g ), mhcCurve( d.b ) ) );
}`,
  );
