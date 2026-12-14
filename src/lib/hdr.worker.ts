import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

// Decodes RGBE maps to half floats off the main thread, so the intro's words
// never wait on them; rows bottom up, as a texture's flipY would upload
// them (flipping on upload costs the GPU a slow copy of each map).
const loader = new HDRLoader();

function flip(data: Uint16Array, width: number, height: number) {
  const row = width * 4;
  const swap = new Uint16Array(row);
  for (let top = 0, bottom = (height - 1) * row; top < bottom;) {
    swap.set(data.subarray(top, top + row));
    data.copyWithin(top, bottom, bottom + row);
    data.set(swap, bottom);
    top += row;
    bottom -= row;
  }
}

self.onmessage = async ({
  data: { index, url },
}: MessageEvent<{ index: number; url: string }>) => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url);
    const { width, height, data, type } = loader.parse(
      await response.arrayBuffer(),
    );
    if (!(data instanceof Uint16Array) || !width || !height) {
      throw new Error(url);
    }
    flip(data, width, height);
    self.postMessage(
      { index, width, height, data, type },
      { transfer: [data.buffer as ArrayBuffer] },
    );
  } catch (error) {
    self.postMessage({ index, error: String(error) });
  }
};
