import { PerspectiveCamera } from "three";

// Values from web/dist/hero_camera.json. The camera frame is 2576 × 1798; the
// background photo is its top part at the same width, so the frame takes the
// photo's box.
export const IMAGE = { width: 2576, height: 1798 };
export const CAMERA = {
  fov: 15.99303,
  near: 0.05,
  far: 100,
  position: [0.000231, 0.139954, 2.068042] as const,
  quaternion: [-0.0282655, 8.26e-5, -0.0029195, 0.9995962] as const,
};

// The photo's box in the canvas, in px (the page lays it out).
export const photo = { left: 0, top: 0, width: 0 };

// The small viewport's height (px): the scenes are composed in it. The canvas
// runs on below, under a phone's address bar once it hides.
export const smallViewport = { height: 0 };

export const frameHeight = () => (IMAGE.height * photo.width) / IMAGE.width;

// Where the camera's frame sits in the canvas: on the photo, centred in the
// small viewport at `center` 1. The camera's aim lands `x` of the canvas
// right, `y` of the small viewport down, of where it would be.
export const framing = { center: 0, x: 0, y: 0 };

export function createCamera() {
  const camera = new PerspectiveCamera(
    CAMERA.fov,
    IMAGE.width / IMAGE.height,
    CAMERA.near,
    CAMERA.far,
  );
  camera.position.fromArray(CAMERA.position);
  camera.quaternion.fromArray(CAMERA.quaternion);
  // Keeps R3F from resetting the aspect; frame() owns the projection.
  return Object.assign(camera, { manual: true });
}

export function frame(
  camera: PerspectiveCamera,
  width: number,
  height: number,
) {
  const full = frameHeight();
  const small = smallViewport.height;
  camera.setViewOffset(
    photo.width,
    full,
    -photo.left - framing.x * width,
    ((full - small) / 2) * framing.center - framing.y * small - photo.top,
    width,
    height,
  );
}
