/**
 * Convert an image to a char grid for ASCII art.
 *
 * Pipeline:
 *   1. HR feature detection (4× scale, min-pooling)
 *      → black eyes: 1px in 4×4 block is enough to detect
 *      → red cheeks: red-dominance detection
 *   2. Pixelation (PIXEL_BLOCK×PIXEL_BLOCK blocks) for Sobel edges
 *   3. Background detection: median border color + flood-fill
 *   4. Color-space Sobel on pixelated image
 *   5. Char assignment priority:
 *        background → ' '
 *        dark feature (min-pool) → '@'
 *        colored feature (red dom) → '#'
 *        Sobel edge → '|' '-' '/' '\' '@' '#'
 *        interior → FILL_MARKER
 */

export const FILL_MARKER = "\x02";

const PIXEL_BLOCK = 2; // pixelation block size (chars per "pixel")
const HR = 4;          // high-res scale for feature detection

export async function imageToShadeGrid(
  file: File,
  width: number,
  height: number,
  invert = false
): Promise<string[][]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      // ── 1. HR feature detection (4× scale) ────────────────────────────────
      // Min-pooling preserves small dark features (eyes, pupils) that would
      // be averaged away at normal resolution.
      const hrW = width * HR, hrH = height * HR;
      const hrCanvas = document.createElement("canvas");
      hrCanvas.width = hrW; hrCanvas.height = hrH;
      const hrCtx = hrCanvas.getContext("2d")!;
      hrCtx.fillStyle = "#fff";
      hrCtx.fillRect(0, 0, hrW, hrH);
      hrCtx.imageSmoothingEnabled = true;
      hrCtx.imageSmoothingQuality = "high";
      hrCtx.drawImage(img, 0, 0, hrW, hrH);
      const hrData = hrCtx.getImageData(0, 0, hrW, hrH).data;

      // Per output-cell features via HR (4×) min-pooling + average.
      // minDarkness alone is too broad: a single dark HR pixel near the eye
      // would mark the whole cell as dark, bloating the "all white" area.
      // Combining min AND avg ensures only cells that are *predominantly* dark
      // get the feature char; white eye highlights stay as fill-word (green).
      const cellFeature: Array<Array<{
        minDarkness: number;
        avgDarkness: number;
        maxRedness:  number;
      }>> = [];

      for (let y = 0; y < height; y++) {
        const frow: Array<{ minDarkness: number; avgDarkness: number; maxRedness: number }> = [];
        for (let x = 0; x < width; x++) {
          let minBright = 255;
          let totalBright = 0;
          let validCount = 0;
          let maxRedDom = 0;

          for (let dy = 0; dy < HR; dy++) {
            for (let dx = 0; dx < HR; dx++) {
              const hx = x * HR + dx, hy = y * HR + dy;
              if (hx >= hrW || hy >= hrH) continue;
              const i = (hy * hrW + hx) * 4;
              const r = hrData[i], g = hrData[i + 1], b = hrData[i + 2];
              const bright = 0.299 * r + 0.587 * g + 0.114 * b;
              if (bright < 240) {           // skip composited white background
                if (bright < minBright) minBright = bright;
                totalBright += bright;
                validCount++;
              }
              const redDom = r - Math.max(g, b);
              if (redDom > maxRedDom) maxRedDom = redDom;
            }
          }

          const avgBright = validCount > 0 ? totalBright / validCount : 255;
          frow.push({
            minDarkness: minBright < 255 ? (255 - minBright) / 255 : 0,
            avgDarkness: validCount > 0   ? (255 - avgBright) / 255  : 0,
            maxRedness:  maxRedDom / 255,
          });
        }
        cellFeature.push(frow);
      }

      // ── 2. Pixelation ──────────────────────────────────────────────────────
      // Downsample → upscale with nearest-neighbor → flat color blocks for Sobel.
      const pixW = Math.max(1, Math.round(width / PIXEL_BLOCK));
      const pixH = Math.max(1, Math.round(height / PIXEL_BLOCK));
      const pixCanvas = document.createElement("canvas");
      pixCanvas.width = pixW; pixCanvas.height = pixH;
      const pixCtx = pixCanvas.getContext("2d")!;
      pixCtx.fillStyle = "#fff";
      pixCtx.fillRect(0, 0, pixW, pixH);
      pixCtx.imageSmoothingEnabled = true;
      pixCtx.imageSmoothingQuality = "high";
      pixCtx.drawImage(img, 0, 0, pixW, pixH);

      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pixCanvas, 0, 0, width, height);

      // Raw alpha (before compositing, for transparent images)
      const alphaCanvas = document.createElement("canvas");
      alphaCanvas.width = width; alphaCanvas.height = height;
      const alphaCtx = alphaCanvas.getContext("2d")!;
      alphaCtx.clearRect(0, 0, width, height);
      alphaCtx.drawImage(img, 0, 0, width, height);
      const rawData = alphaCtx.getImageData(0, 0, width, height);

      const { data } = ctx.getImageData(0, 0, width, height);

      // ── 3. Per-pixel arrays ─────────────────────────────────────────────────
      const brightness: number[][] = [];
      const alpha: number[][] = [];
      const rgb: Array<Array<{ r: number; g: number; b: number }>> = [];

      for (let y = 0; y < height; y++) {
        const brow: number[] = [], arow: number[] = [];
        const rgbrow: Array<{ r: number; g: number; b: number }> = [];
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          arow.push(rawData.data[i + 3]);
          const r = data[i], g = data[i + 1], b = data[i + 2];
          brow.push(0.299 * r + 0.587 * g + 0.114 * b);
          rgbrow.push({ r, g, b });
        }
        brightness.push(brow);
        alpha.push(arow);
        rgb.push(rgbrow);
      }

      // ── 4. Background detection ────────────────────────────────────────────
      const borderR: number[] = [], borderG: number[] = [], borderB: number[] = [];
      for (let x = 0; x < width; x++) {
        borderR.push(rgb[0][x].r);         borderG.push(rgb[0][x].g);         borderB.push(rgb[0][x].b);
        borderR.push(rgb[height-1][x].r);  borderG.push(rgb[height-1][x].g);  borderB.push(rgb[height-1][x].b);
      }
      for (let y = 1; y < height - 1; y++) {
        borderR.push(rgb[y][0].r);         borderG.push(rgb[y][0].g);         borderB.push(rgb[y][0].b);
        borderR.push(rgb[y][width-1].r);   borderG.push(rgb[y][width-1].g);   borderB.push(rgb[y][width-1].b);
      }
      borderR.sort((a, b) => a - b); borderG.sort((a, b) => a - b); borderB.sort((a, b) => a - b);
      const mid = Math.floor(borderR.length / 2);
      const bgR = borderR[mid], bgG = borderG[mid], bgB = borderB[mid];

      const isBgCandidate: boolean[][] = Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x) => {
          if (alpha[y][x] < 32) return true;
          const { r, g, b } = rgb[y][x];
          return Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2) < 40;
        })
      );
      const isBg = floodFillBackground(isBgCandidate, width, height);

      // ── 5. Color-space Sobel ───────────────────────────────────────────────
      const sobel = computeColorSobel(rgb, width, height);

      const magnitudes: number[] = [];
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
          if (!isBg[y][x]) magnitudes.push(sobel[y][x].magnitude);
      magnitudes.sort((a, b) => a - b);
      const n = magnitudes.length;
      const edgeThreshold   = Math.max(magnitudes[Math.floor(n * 0.78)] ?? 30, 10);
      const strongThreshold = Math.max(magnitudes[Math.floor(n * 0.93)] ?? 60, 30);

      // ── 6. Char assignment ─────────────────────────────────────────────────
      const result: string[][] = [];
      for (let y = 0; y < height; y++) {
        const row: string[] = [];
        for (let x = 0; x < width; x++) {
          if (isBg[y][x]) {
            row.push(" ");
            continue;
          }

          const feat = cellFeature[y][x];
          const { magnitude, Gx, Gy } = sobel[y][x];

          if (feat.minDarkness > 0.62 && feat.avgDarkness > 0.48) {
            // Cell is predominantly dark (iris center, pupil, black ear tip).
            // Both min AND avg must be dark so only truly-dark cells qualify,
            // not cells that merely border a dark feature.
            row.push("%");
          } else if (feat.avgDarkness > 0.30 && feat.avgDarkness <= 0.48
                     && feat.minDarkness > 0.50) {
            // Partially dark cell: eye edge, subtle shadow — use '&' for a
            // mid-tone so there's visible shading between iris and body.
            row.push("&");
          } else if (feat.maxRedness > 0.32 && brightness[y][x] < 210) {
            // Red-dominant feature (cheeks) — reuse '&' color (hot pink).
            row.push("&");
          } else if (magnitude > edgeThreshold) {
            row.push(getEdgeChar(Gx, Gy, magnitude, strongThreshold));
          } else {
            row.push(FILL_MARKER);
          }
        }
        result.push(row);
      }

      if (invert) {
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            if (result[y][x] === " ") result[y][x] = FILL_MARKER;
            else if (result[y][x] === FILL_MARKER) result[y][x] = " ";
          }
      }

      resolve(result);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };

    img.src = url;
  });
}

function getEdgeChar(Gx: number, Gy: number, magnitude: number, strongThreshold: number): string {
  const absGx = Math.abs(Gx), absGy = Math.abs(Gy);
  if (magnitude > strongThreshold * 1.4) return "@";
  if (magnitude > strongThreshold)       return "#";
  if (absGx > absGy * 1.5) return "|";
  if (absGy > absGx * 1.5) return "-";
  return Gx * Gy > 0 ? "/" : "\\";
}

function computeColorSobel(
  rgb: Array<Array<{ r: number; g: number; b: number }>>,
  width: number,
  height: number
): Array<Array<{ Gx: number; Gy: number; magnitude: number }>> {
  const result = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ Gx: 0, Gy: 0, magnitude: 0 }))
  );
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let sqGx = 0, sqGy = 0;
      for (const ch of ["r", "g", "b"] as const) {
        const tl = rgb[y-1][x-1][ch], tm = rgb[y-1][x][ch], tr = rgb[y-1][x+1][ch];
        const ml = rgb[y][x-1][ch],                          mr = rgb[y][x+1][ch];
        const bl = rgb[y+1][x-1][ch], bm = rgb[y+1][x][ch], br = rgb[y+1][x+1][ch];
        const Gx = -tl - 2*ml - bl + tr + 2*mr + br;
        const Gy = -tl - 2*tm - tr + bl + 2*bm + br;
        sqGx += Gx * Gx; sqGy += Gy * Gy;
      }
      // Direction from brightness channel
      const bAt = (dy: number, dx: number) => {
        const p = rgb[y+dy][x+dx];
        return 0.299*p.r + 0.587*p.g + 0.114*p.b;
      };
      const dGx = -bAt(-1,-1) - 2*bAt(0,-1) - bAt(1,-1) + bAt(-1,1) + 2*bAt(0,1) + bAt(1,1);
      const dGy = -bAt(-1,-1) - 2*bAt(-1,0) - bAt(-1,1) + bAt(1,-1) + 2*bAt(1,0) + bAt(1,1);
      result[y][x] = { Gx: dGx, Gy: dGy, magnitude: Math.sqrt(sqGx + sqGy) };
    }
  }
  return result;
}

function floodFillBackground(isBgCandidate: boolean[][], width: number, height: number): boolean[][] {
  const visited: boolean[][] = Array.from({ length: height }, () => new Array(width).fill(false));
  const queue: [number, number][] = [];
  for (let x = 0; x < width; x++) {
    if (isBgCandidate[0][x])        queue.push([0, x]);
    if (isBgCandidate[height-1][x]) queue.push([height-1, x]);
  }
  for (let y = 1; y < height - 1; y++) {
    if (isBgCandidate[y][0])        queue.push([y, 0]);
    if (isBgCandidate[y][width-1])  queue.push([y, width-1]);
  }
  while (queue.length > 0) {
    const [y, x] = queue.pop()!;
    if (y < 0 || y >= height || x < 0 || x >= width) continue;
    if (visited[y][x] || !isBgCandidate[y][x]) continue;
    visited[y][x] = true;
    queue.push([y+1, x], [y-1, x], [y, x+1], [y, x-1]);
  }
  return visited;
}
