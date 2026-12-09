// What the scene uses of troika's Text (its own declarations lose the Mesh).
declare module "troika-three-text" {
  import type { Mesh } from "three";

  export class Text extends Mesh {
    text: string;
    font: string;
    fontSize: number;
    letterSpacing: number;
    anchorX: number | string;
    anchorY: number | string;
    color: string | number;
    fillOpacity: number;
    sync(callback?: () => void): void;
    dispose(): void;
  }
}
