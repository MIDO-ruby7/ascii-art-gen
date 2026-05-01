import { parseGIF, decompressFrames } from "gifuct-js";

const MAX_FRAMES = 8;

export interface GifFrameResult {
  frames: File[];
  delays: number[]; // ms per frame, aligned with frames[]
}

/**
 * Extract frames from an animated GIF file.
 * Returns PNG File objects + per-frame delays (ms).
 * If the file is not an animated GIF (0 or 1 frame), returns the original file with delay 0.
 */
export async function gifToFrames(file: File): Promise<GifFrameResult> {
  const buffer = await file.arrayBuffer();
  const parsed = parseGIF(buffer);
  const frames = decompressFrames(parsed, true);

  if (frames.length <= 1) return { frames: [file], delays: [0] };

  const { width, height } = parsed.lsd;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, width, height);

  // Evenly sample frames when there are more than MAX_FRAMES
  const indices =
    frames.length <= MAX_FRAMES
      ? Array.from({ length: frames.length }, (_, i) => i)
      : Array.from({ length: MAX_FRAMES }, (_, i) =>
          Math.round((i / (MAX_FRAMES - 1)) * (frames.length - 1))
        );

  const captureSet = new Set(indices);
  const resultFiles: File[] = [];
  const resultDelays: number[] = [];
  let previousImageData: ImageData | null = null;

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];

    if (frame.disposalType === 3) {
      previousImageData = ctx.getImageData(0, 0, width, height);
    }

    const imageData = new ImageData(
      new Uint8ClampedArray(frame.patch),
      frame.dims.width,
      frame.dims.height
    );
    ctx.putImageData(imageData, frame.dims.left, frame.dims.top);

    if (captureSet.has(i)) {
      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!), "image/png")
      );
      resultFiles.push(
        new File([blob], `frame-${i}.png`, { type: "image/png" })
      );
      // GIF delay is in centiseconds → convert to ms (minimum 50ms to avoid 0)
      resultDelays.push(Math.max(frame.delay * 10, 50));
    }

    switch (frame.disposalType) {
      case 2:
        ctx.clearRect(frame.dims.left, frame.dims.top, frame.dims.width, frame.dims.height);
        break;
      case 3:
        if (previousImageData) ctx.putImageData(previousImageData, 0, 0);
        break;
    }
  }

  return { frames: resultFiles, delays: resultDelays };
}
