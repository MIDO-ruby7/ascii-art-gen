import type { ArtData, ArtFrame, ColoredChar, Palette } from "./types";

import { SHADE_MARKER_CHARS } from "./gridToArt";

// Glitch characters mixed into the fill
const GLITCH_CHARS = ["#", "x", "/", "\\", "-", "|", "+", "@", "%"];

// Seeded pseudo-random (deterministic per frame)
function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

// Shift row left/right by n chars, wrapping
function shiftRow(row: string, n: number): string {
  if (n === 0 || row.trim() === "") return row;
  const len = row.length;
  const offset = ((n % len) + len) % len;
  return row.slice(offset) + row.slice(0, offset);
}

// Shift all rows up or down, filling vacated rows with spaces.
// offset > 0 → shift down (body floats up visually)
// offset < 0 → shift up  (body sinks)
function vertShift(rows: string[], offset: number, width: number): string[] {
  if (offset === 0) return rows;
  const blank = " ".repeat(width);
  if (offset > 0) {
    return [...Array(offset).fill(blank), ...rows.slice(0, rows.length - offset)];
  } else {
    return [...rows.slice(-offset), ...Array(-offset).fill(blank)];
  }
}

// Re-tile a row using fill word starting at a phase offset.
function retileRow(
  row: string,
  fillWord: string,
  phaseOffset: number,
  frameIdx: number,
  rowIdx: number
): string {
  const result: string[] = [];
  let wordIdx = phaseOffset % fillWord.length;
  const glitchRand = seededRand(rowIdx * 999 + frameIdx * 137);

  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === " ") {
      result.push(" ");
    } else if (SHADE_MARKER_CHARS.has(ch)) {
      // Shade marker: keep as-is, small glitch chance
      if (glitchRand() < 0.06) {
        result.push(GLITCH_CHARS[Math.floor(glitchRand() * GLITCH_CHARS.length)]);
      } else {
        result.push(ch);
      }
    } else {
      // Fill word position: retile with phase shift + occasional glitch
      if (glitchRand() < 0.12) {
        result.push(GLITCH_CHARS[Math.floor(glitchRand() * GLITCH_CHARS.length)]);
      } else {
        result.push(fillWord[wordIdx % fillWord.length]);
      }
      wordIdx++;
    }
  }
  return result.join("");
}

export function expandFrames(base: ArtData, frameCount = 12): ArtFrame[] {
  const wordLen = base.fillWord.length;
  const baseFrameCount = base.frames.length;

  const totalFrames = Math.max(frameCount, baseFrameCount * 3);
  const frames: ArtFrame[] = [];

  // Vertical sway amplitude:
  // Single source frame → sway ±2 rows for a hovering/breathing effect.
  // Multi-frame source → smaller sway (the frames already carry real movement).
  const swayAmp = baseFrameCount === 1 ? 2 : 1;
  const width = base.frames[0]?.rows[0]?.length ?? base.width;

  for (let fi = 0; fi < totalFrames; fi++) {
    const srcFrame = base.frames[fi % baseFrameCount];
    const rand = seededRand(fi * 31337);
    const phaseOffset = Math.floor((fi * wordLen) / frameCount);

    const rows = srcFrame.rows.map((row, rowIdx) => {
      let r = retileRow(row, base.fillWord, phaseOffset, fi, rowIdx);
      if (rand() < 0.10) {
        const shift = Math.floor(rand() * 2) + 1;
        const dir = rand() < 0.5 ? 1 : -1;
        r = shiftRow(r, shift * dir);
      }
      if (rand() < 0.015) {
        r = " ".repeat(row.length);
      }
      return r;
    });

    // Sinusoidal vertical sway: one full oscillation per totalFrames cycle
    const swayOffset = Math.round(
      Math.sin((fi / totalFrames) * Math.PI * 2) * swayAmp
    );
    const expanded: ArtFrame = { rows: vertShift(rows, swayOffset, width) };
    if (srcFrame.delay !== undefined) expanded.delay = srcFrame.delay;
    frames.push(expanded);
  }

  return frames;
}

// HSL → RGB
function hslToRgb(
  h: number,
  s: number,
  l: number
): { r: number; g: number; b: number } {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return {
    r: Math.round(f(0) * 255),
    g: Math.round(f(8) * 255),
    b: Math.round(f(4) * 255),
  };
}


function getPaletteColor(
  charIdx: number,
  rowIdx: number,
  frameIdx: number,
  palette: Palette,
  shadeLevel: 0 | 1 | 2 | 3 | 4 = 2
): { r: number; g: number; b: number } {
  const base = charIdx + rowIdx * 2 + frameIdx * 15;

  // Brightness multiplier per shade level
  const bright = [0, 0.45, 0.78, 0.92, 1.0][shadeLevel];

  const applyBright = (c: { r: number; g: number; b: number }) => ({
    r: Math.round(c.r * bright),
    g: Math.round(c.g * bright),
    b: Math.round(c.b * bright),
  });

  switch (palette) {
    case "neon": {
      // Role-based coloring: each shade level has a distinct hue range so
      // dark features, outlines, and fill body are visually separable.
      //   level 4 (@ # — dark features & strong edges) → cyan   ~180°
      //   level 3 (| - / \ — directional edges)        → magenta ~300°
      //   level 2 (fill word — body interior)           → green  ~120°
      //   level 1 (. , — faint)                         → yellow  ~60°
      // The whole palette rotates slowly over time (animation effect).
      // A small per-character micro-jitter (±20°) adds texture.
      const slowShift = (frameIdx * 4) % 360;
      const microJitter = ((charIdx * 7 + rowIdx * 11) % 40) - 20;
      const baseHue: Record<number, number> = { 4: 180, 3: 300, 2: 120, 1: 60 };
      const hue = ((baseHue[shadeLevel] ?? 120) + slowShift + microJitter + 720) % 360;
      return applyBright(hslToRgb(hue, 100, 60));
    }
    case "rainbow": {
      // Smooth color bands (6 chars wide) flowing with animation
      const hue = (Math.floor(charIdx / 6) * 20 + frameIdx * 8) % 360;
      return applyBright(hslToRgb(hue, 100, 65));
    }
    case "fire": {
      const hue = 10 + (base % 50);
      return applyBright(hslToRgb(hue, 100, 50 + (base % 20)));
    }
    case "matrix": {
      const l = 40 + (base % 40);
      return applyBright(hslToRgb(120, 100, l));
    }
    case "synthwave": {
      const hue = (base * 3) % 180 + 180;
      return applyBright(hslToRgb(hue, 100, 65));
    }
  }
}

// Determine shade level from character (for coloring purposes)
function charShadeLevel(ch: string): 0 | 1 | 2 | 3 | 4 {
  if (ch === " ") return 0;
  if (".,`'·".includes(ch)) return 1;
  if ("@#%&§".includes(ch)) return 4;
  if ("/\\|-+~".includes(ch)) return 3;
  return 2; // fill word chars
}

// Feature chars assigned by imageToShadeGrid for semantic coloring:
//   '%' = dark feature (eyes, pupils, black ear tips)  → always bright white
//   '&' = colored feature (cheeks, warm tones)         → always bright pink
// These symbols are in SHADE_MARKER_CHARS so animation preserves them.
// Their colors are fixed regardless of palette so they always stand out.
const FEATURE_COLORS: Record<string, { r: number; g: number; b: number }> = {
  "%": { r: 240, g: 255, b: 255 }, // near-white cyan → iris center / darkest features
  "&": { r: 255, g: 100, b: 180 }, // medium pink → eye edge shadow + cheeks
};

export function colorizeRow(
  row: string,
  rowIdx: number,
  frameIdx: number,
  palette: Palette
): ColoredChar[] {
  return row.split("").map((char, charIdx) => {
    if (char === " ") {
      return { char, r: 0, g: 0, b: 0 };
    }
    // Feature chars: fixed color regardless of palette
    if (char in FEATURE_COLORS) {
      // Gentle pulse (±8%) so they feel alive without losing visibility
      const pulse = 1 - 0.08 * Math.abs(Math.sin(frameIdx * 0.5 + charIdx * 0.3));
      const fc = FEATURE_COLORS[char];
      return {
        char,
        r: Math.round(fc.r * pulse),
        g: Math.round(fc.g * pulse),
        b: Math.round(fc.b * pulse),
      };
    }
    const level = charShadeLevel(char);
    const { r, g, b } = getPaletteColor(charIdx, rowIdx, frameIdx, palette, level);
    return { char, r, g, b };
  });
}
