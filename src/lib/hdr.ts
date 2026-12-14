import {
  DataTexture,
  LinearFilter,
  LinearSRGBColorSpace,
  RGBAFormat,
  type TextureDataType,
} from "three";
import { resolveAsset } from "./intro-store";

type Decoded =
  | {
      index: number;
      width: number;
      height: number;
      data: Uint16Array;
      type: TextureDataType;
    }
  | { index: number; error: string };

// RGBE maps as textures, in the order given, decoded in a worker; set up as
// three's HDRLoader sets them, their rows already flipped.
export function loadHdr(urls: readonly string[]) {
  return new Promise<DataTexture[]>((resolve, reject) => {
    const worker = new Worker(new URL("./hdr.worker.ts", import.meta.url));
    const maps: DataTexture[] = [];
    let left = urls.length;
    worker.onmessage = ({ data }: MessageEvent<Decoded>) => {
      if ("error" in data) {
        worker.terminate();
        reject(new Error(data.error));
        return;
      }
      const { index, width, height, type } = data;
      const map = new DataTexture(data.data, width, height, RGBAFormat, type);
      map.colorSpace = LinearSRGBColorSpace;
      map.minFilter = LinearFilter;
      map.magFilter = LinearFilter;
      map.flipY = false;
      map.needsUpdate = true;
      maps[index] = map;
      if (--left === 0) {
        worker.terminate();
        resolve(maps);
      }
    };
    urls.forEach((url, index) =>
      worker.postMessage({
        index,
        url: new URL(resolveAsset(url), location.href).href,
      }),
    );
  });
}
