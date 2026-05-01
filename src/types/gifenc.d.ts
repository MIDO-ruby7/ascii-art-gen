declare module "gifenc" {
  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: Record<string, unknown>
  ): Uint32Array;

  export function applyPalette(
    rgba: Uint8Array | Uint8ClampedArray,
    palette: Uint32Array
  ): Uint8Array;

  export interface GIFEncoder {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options: { palette: Uint32Array; delay?: number }
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }

  export function GIFEncoder(): GIFEncoder;
}
