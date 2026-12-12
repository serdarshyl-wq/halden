import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

// Decodes RGBE maps to half floats off the main thread, so the intro's words
// never wait on them.
const loader = new HDRLoader();

self.onmessage = async ({
  data: { index, url },
}: MessageEvent<{ index: number; url: string }>) => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url);
    const { width, height, data, type } = loader.parse(
      await response.arrayBuffer(),
    );
    if (!data) throw new Error(url);
    self.postMessage(
      { index, width, height, data, type },
      { transfer: [data.buffer as ArrayBuffer] },
    );
  } catch (error) {
    self.postMessage({ index, error: String(error) });
  }
};
