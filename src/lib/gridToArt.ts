import type { ArtData } from "./types";
import { FILL_MARKER } from "./imageToShadeGrid";

function toSlug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Characters used for each shade level
// Level 0: space (background)
// Level 1: very light presence
// Level 2: fill word chars (main body)
// Level 3: medium-dense symbols
// Level 4: darkest / outline
const LEVEL1_CHARS = [".", ",", "`", "'", "·"];
const LEVEL3_CHARS = ["/", "\\", "|", "-", "+", "~"];
const LEVEL4_CHARS = ["@", "#", "%", "&", "§"];

// Characters the animation treats as "shade markers" (not retiled with fill word)
export const SHADE_MARKER_CHARS = new Set([
  ".", ",", "`", "'",
  "/", "\\", "|", "-", "+", "~",
  "@", "#", "%", "&", "§",
]);

function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function shadeToChar(level: number, fillWord: string, fillIdx: number, x: number, y: number): string {
  const r = seededRand(x * 73 + y * 31);
  switch (level) {
    case 0: return " ";
    case 1: return LEVEL1_CHARS[Math.floor(r() * LEVEL1_CHARS.length)];
    case 2: return fillWord[fillIdx % fillWord.length];
    case 3: return LEVEL3_CHARS[Math.floor(r() * LEVEL3_CHARS.length)];
    case 4: return LEVEL4_CHARS[Math.floor(r() * LEVEL4_CHARS.length)];
    default: return " ";
  }
}

/**
 * Convert one or more shade grids (number[][]) to ArtData.
 * Each grid becomes one animation frame.
 */
export function shadeGridsToArtData(
  shadeGrids: number[][][],
  fillWord: string,
  subject: string
): ArtData {
  const height = shadeGrids[0].length;
  const width = shadeGrids[0][0]?.length ?? 0;
  const base = toSlug(subject) || toSlug(fillWord) || "art";
  const slug = `${base}-${Date.now()}`;

  const frames = shadeGrids.map((grid) => {
    let fillIdx = 0;
    const rows: string[] = [];
    for (let y = 0; y < height; y++) {
      let row = "";
      for (let x = 0; x < width; x++) {
        const level = grid[y][x];
        const ch = shadeToChar(level, fillWord, fillIdx, x, y);
        row += ch;
        if (level === 2) fillIdx++; // only count fill-word positions
      }
      rows.push(row);
    }
    return { rows };
  });

  return { slug, name: subject, width, height, fillWord, frames };
}

/**
 * Convert char grids produced by imageToShadeGrid (new edge-detection format) to ArtData.
 *
 * Each cell should be:
 *   ' '         = background (space) — kept as-is
 *   FILL_MARKER = fill-word position — replaced by tiled fillWord chars
 *   any other   = shade/edge char (|, /, \, -, @, #, …) — kept as-is
 */
export function charGridsToArtData(
  charGrids: string[][][],
  fillWord: string,
  subject: string,
  frameDelays?: number[]
): ArtData {
  const height = charGrids[0].length;
  const width = charGrids[0][0]?.length ?? 0;
  const base = toSlug(subject) || toSlug(fillWord) || "art";
  const slug = `${base}-${Date.now()}`;

  const frames = charGrids.map((grid, fi) => {
    let fillIdx = 0;
    const rows: string[] = [];
    for (let y = 0; y < height; y++) {
      let row = "";
      for (let x = 0; x < width; x++) {
        const ch = grid[y][x];
        if (ch === FILL_MARKER) {
          row += fillWord[fillIdx % fillWord.length];
          fillIdx++;
        } else {
          row += ch;
        }
      }
      rows.push(row);
    }
    const delay = frameDelays?.[fi];
    return delay !== undefined ? { rows, delay } : { rows };
  });

  return { slug, name: subject, width, height, fillWord, frames };
}
