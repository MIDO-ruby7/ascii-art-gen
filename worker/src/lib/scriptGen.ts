import type { ArtData } from "./artParser";

/** Strip everything except printable ASCII (0x20–0x7E) — no newlines, no injection */
function safeComment(s: string): string {
  return s.replace(/[^\x20-\x7e]/g, "").replace(/[\r\n]/g, "").slice(0, 80);
}

/**
 * Node CLI script: matches web expandFrames + colorizeRow (palette, playbackSpeed, delays).
 * Kept as a string template with no ${} inside the runtime block to avoid accidental interpolation.
 */
function cliRuntimeBlock(): string {
  return `
const ESC = '\\x1b';
const RESET = ESC + '[0m';
const CLEAR_SCREEN = ESC + '[2J';
const CURSOR_HOME = ESC + '[H';
const HIDE_CURSOR = ESC + '[?25l';
const SHOW_CURSOR = ESC + '[?25h';
/** Alternate screen: animation stays in a fixed full-screen buffer (no scroll-into-history). */
const ALT_SCREEN_ON = ESC + '[?1049h';
const ALT_SCREEN_OFF = ESC + '[?1049l';

const GLITCH_CHARS = ['#', 'x', '/', '\\\\', '-', '|', '+', '@', '%'];
const SHADE_MARKER_CHARS = new Set([
  '.', ',', '\\u0060', "'",
  '/', '\\\\', '|', '-', '+', '~',
  '@', '#', '%', '&', '§',
]);

function seededRand(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function shiftRow(row, n) {
  if (n === 0 || row.trim() === '') return row;
  const len = row.length;
  const offset = ((n % len) + len) % len;
  return row.slice(offset) + row.slice(0, offset);
}

function vertShift(rows, offset, width) {
  if (offset === 0) return rows;
  const blank = ' '.repeat(width);
  if (offset > 0) {
    return [].concat(Array(offset).fill(blank), rows.slice(0, rows.length - offset));
  }
  return [].concat(rows.slice(-offset), Array(-offset).fill(blank));
}

function retileRow(row, fillWord, phaseOffset, frameIdx, rowIdx) {
  const result = [];
  let wordIdx = phaseOffset % fillWord.length;
  const glitchRand = seededRand(rowIdx * 999 + frameIdx * 137);
  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === ' ') {
      result.push(' ');
    } else if (SHADE_MARKER_CHARS.has(ch)) {
      if (glitchRand() < 0.06) {
        result.push(GLITCH_CHARS[Math.floor(glitchRand() * GLITCH_CHARS.length)]);
      } else {
        result.push(ch);
      }
    } else {
      if (glitchRand() < 0.12) {
        result.push(GLITCH_CHARS[Math.floor(glitchRand() * GLITCH_CHARS.length)]);
      } else {
        result.push(fillWord[wordIdx % fillWord.length]);
      }
      wordIdx++;
    }
  }
  return result.join('');
}

function expandFrames(base, frameCount) {
  frameCount = frameCount || 12;
  const wordLen = base.fillWord.length;
  const baseFrameCount = base.frames.length;
  const totalFrames = Math.max(frameCount, baseFrameCount * 3);
  const frames = [];
  const swayAmp = baseFrameCount === 1 ? 2 : 1;
  const width =
    (base.frames[0] && base.frames[0].rows[0] && base.frames[0].rows[0].length) || base.width;

  for (let fi = 0; fi < totalFrames; fi++) {
    const srcFrame = base.frames[fi % baseFrameCount];
    const rand = seededRand(fi * 31337);
    const phaseOffset = Math.floor((fi * wordLen) / frameCount);
    const rows = srcFrame.rows.map(function (row, rowIdx) {
      let r = retileRow(row, base.fillWord, phaseOffset, fi, rowIdx);
      if (rand() < 0.1) {
        const shift = Math.floor(rand() * 2) + 1;
        const dir = rand() < 0.5 ? 1 : -1;
        r = shiftRow(r, shift * dir);
      }
      if (rand() < 0.015) {
        r = ' '.repeat(row.length);
      }
      return r;
    });
    const swayOffset = Math.round(Math.sin((fi / totalFrames) * Math.PI * 2) * swayAmp);
    const expanded = { rows: vertShift(rows, swayOffset, width) };
    if (srcFrame.delay !== undefined) expanded.delay = srcFrame.delay;
    frames.push(expanded);
  }
  return frames;
}

function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = function (n) {
    return (n + h / 30) % 12;
  };
  const a = s * Math.min(l, 1 - l);
  const f = function (n) {
    return l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  };
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

function applyBright(c, bright) {
  return {
    r: Math.round(c.r * bright),
    g: Math.round(c.g * bright),
    b: Math.round(c.b * bright),
  };
}

function getPaletteColor(charIdx, rowIdx, frameIdx, palette, shadeLevel) {
  const base = charIdx + rowIdx * 2 + frameIdx * 15;
  const bright = [0, 0.45, 0.78, 0.92, 1.0][shadeLevel];

  switch (palette) {
    case 'neon': {
      const slowShift = (frameIdx * 4) % 360;
      const microJitter = ((charIdx * 7 + rowIdx * 11) % 40) - 20;
      const baseHue = { 4: 180, 3: 300, 2: 120, 1: 60 };
      const hue = (((baseHue[shadeLevel] != null ? baseHue[shadeLevel] : 120) + slowShift + microJitter + 720) % 360);
      return applyBright(hslToRgb(hue, 100, 60), bright);
    }
    case 'rainbow': {
      const hue = (Math.floor(charIdx / 6) * 20 + frameIdx * 8) % 360;
      return applyBright(hslToRgb(hue, 100, 65), bright);
    }
    case 'fire': {
      const hue = 10 + (base % 50);
      return applyBright(hslToRgb(hue, 100, 50 + (base % 20)), bright);
    }
    case 'matrix': {
      const l = 40 + (base % 40);
      return applyBright(hslToRgb(120, 100, l), bright);
    }
    case 'synthwave': {
      const hue = (base * 3) % 180 + 180;
      return applyBright(hslToRgb(hue, 100, 65), bright);
    }
    default: {
      const hue = (Math.floor(charIdx / 6) * 20 + frameIdx * 8) % 360;
      return applyBright(hslToRgb(hue, 100, 65), bright);
    }
  }
}

function charShadeLevel(ch) {
  if (ch === ' ') return 0;
  if (ch === '.' || ch === ',' || ch === '\\u0060' || ch === "'" || ch === '\\u00b7') return 1;
  if (ch === '@' || ch === '#' || ch === '%' || ch === '&' || ch === '§') return 4;
  if (ch === '/' || ch === '\\\\' || ch === '|' || ch === '-' || ch === '+' || ch === '~') return 3;
  return 2;
}

var FEATURE_COLORS = {
  '%': { r: 240, g: 255, b: 255 },
  '&': { r: 255, g: 100, b: 180 },
};

function colorizeRow(row, rowIdx, frameIdx, palette) {
  const out = [];
  for (let charIdx = 0; charIdx < row.length; charIdx++) {
    const char = row[charIdx];
    if (char === ' ') {
      out.push({ char: ' ', r: 0, g: 0, b: 0 });
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(FEATURE_COLORS, char)) {
      var pulse = 1 - 0.08 * Math.abs(Math.sin(frameIdx * 0.5 + charIdx * 0.3));
      var fc = FEATURE_COLORS[char];
      out.push({
        char: char,
        r: Math.round(fc.r * pulse),
        g: Math.round(fc.g * pulse),
        b: Math.round(fc.b * pulse),
      });
      continue;
    }
    var level = charShadeLevel(char);
    var _ref = getPaletteColor(charIdx, rowIdx, frameIdx, palette, level);
    out.push({ char: char, r: _ref.r, g: _ref.g, b: _ref.b });
  }
  return out;
}

function rgb(r, g, b) {
  return ESC + '[38;2;' + r + ';' + g + ';' + b + 'm';
}

function run() {
  var palette = ART.palette || 'rainbow';
  if (['neon', 'rainbow', 'fire', 'matrix', 'synthwave'].indexOf(palette) < 0) {
    palette = 'rainbow';
  }
  var speed = ART.playbackSpeed != null ? ART.playbackSpeed : 1;
  var DEFAULT_MS = 125;
  var FRAME_COUNT = 12;
  var frames = expandFrames(ART, FRAME_COUNT);
  var frameIdx = 0;
  var tty = process.stdout.isTTY === true;

  function cleanupAndExit(code) {
    if (tty) {
      process.stdout.write(SHOW_CURSOR + ALT_SCREEN_OFF);
    }
    process.stdout.write(RESET + '\\n');
    process.exit(code);
  }

  if (tty) {
    process.stdout.write(ALT_SCREEN_ON);
    process.stdout.write(HIDE_CURSOR);
  }

  process.on('SIGINT', function () {
    cleanupAndExit(0);
  });

  function tick() {
    var frame = frames[frameIdx % frames.length];
    var out = tty ? CLEAR_SCREEN + CURSOR_HOME : '';
    for (var rowIdx = 0; rowIdx < frame.rows.length; rowIdx++) {
      var colored = colorizeRow(frame.rows[rowIdx], rowIdx, frameIdx, palette);
      for (var ci = 0; ci < colored.length; ci++) {
        var cell = colored[ci];
        if (cell.char === ' ') out += ' ';
        else out += rgb(cell.r, cell.g, cell.b) + cell.char + RESET;
      }
      out += '\\n';
    }
    process.stdout.write(out);
    var rawDelay = frame.delay !== undefined ? frame.delay : DEFAULT_MS;
    var delay = rawDelay / speed;
    frameIdx++;
    setTimeout(tick, delay);
  }

  tick();
}

run();
`;
}

export function buildCliScript(artData: ArtData): string {
  const artJson = JSON.stringify(artData);
  const safeName = safeComment(artData.name);

  return `#!/usr/bin/env node
// ascii-art: ${safeName}
// Generated by ascii-art-gen (palette & timing match web viewer when saved from server)
'use strict';

const ART = ${artJson};
${cliRuntimeBlock()}`;
}
