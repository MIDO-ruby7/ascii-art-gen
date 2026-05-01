import { GIFEncoder, quantize, applyPalette } from "gifenc";
import { expandFrames, colorizeRow } from "@/lib/animation";
import type { ArtData, ArtFrame, Palette } from "@/lib/types";

const FONT_SIZE = 7;
const FONT = `${FONT_SIZE}px 'Press Start 2P', 'Courier New', monospace`;
const DEFAULT_FRAME_MS = 125;

export interface ArtToGifOptions {
  palette: Palette;
  speed: number;
  maxFrames?: number;
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  frames: ArtFrame[],
  frameIdx: number,
  palette: Palette,
  charW: number,
  charH: number
) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  const frame = frames[frameIdx % frames.length];
  frame.rows.forEach((row, rowIdx) => {
    const colored = colorizeRow(row, rowIdx, frameIdx, palette);
    colored.forEach(({ char, r, g, b }, colIdx) => {
      if (char === " ") return;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillText(char, colIdx * charW, rowIdx * charH + charH - 1);
    });
  });
}

export async function artDataToGifBytes(
  artData: ArtData,
  opts: ArtToGifOptions
): Promise<Uint8Array> {
  const { palette, speed } = opts;
  const maxFrames = opts.maxFrames ?? 40;

  if (typeof document === "undefined") {
    throw new Error("artDataToGifBytes requires a browser environment");
  }

  if (document.fonts) {
    await document.fonts.load(FONT).catch(() => undefined);
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");

  ctx.font = FONT;
  const charW = ctx.measureText("M").width;
  const charH = charW + 1;
  const w = Math.ceil(artData.width * charW);
  const h = Math.ceil(artData.height * charH);
  canvas.width = w;
  canvas.height = h;
  ctx.font = FONT;

  const expanded = expandFrames(artData, 12);
  const n = Math.min(expanded.length, maxFrames);

  const gif = GIFEncoder();

  for (let i = 0; i < n; i++) {
    const src = expanded[i];
    const rawDelay = src.delay ?? DEFAULT_FRAME_MS;
    const delay = Math.max(20, Math.min(5000, Math.round(rawDelay / speed)));

    drawFrame(ctx, expanded, i, palette, charW, charH);
    const imageData = ctx.getImageData(0, 0, w, h);
    const q = quantize(imageData.data, 256);
    const index = applyPalette(imageData.data, q);
    gif.writeFrame(index, w, h, { palette: q, delay });
  }

  gif.finish();
  return gif.bytes();
}

export function downloadGif(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "image/gif" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
