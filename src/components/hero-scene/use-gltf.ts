import { useLoader, useThree } from "@react-three/fiber";
import type { WebGLRenderer } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

// One transcoder for every GLB; extra KTX2 loaders each start their own workers.
let ktx2: KTX2Loader | undefined;

function getKtx2(gl: WebGLRenderer) {
  ktx2 ??= new KTX2Loader().setTranscoderPath("/basis/").detectSupport(gl);
  return ktx2;
}

export function useGltf(url: string) {
  const gl = useThree((s) => s.gl);
  return useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.setKTX2Loader(getKtx2(gl));
  });
}
