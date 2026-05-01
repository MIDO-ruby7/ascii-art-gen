import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { expandFrames, colorizeRow } from "@/lib/animation";
import type { ArtData, Palette } from "@/lib/types";
import { chromeEn as en } from "@/lib/chromeEn";

interface Props {
  artData: ArtData;
  palette?: Palette;
  /** Controlled playback speed (e.g. sync GIF export) */
  speed?: number;
  onSpeedChange?: (speed: number) => void;
}

const FONT_SIZE = 7;
const FONT = `${FONT_SIZE}px 'Press Start 2P', 'Courier New', monospace`;
const DEFAULT_FRAME_MS = 125;

const SPEED_OPTIONS = [
  { label: "0.25×", value: 0.25 },
  { label: "0.5×",  value: 0.5  },
  { label: "1×",    value: 1    },
  { label: "2×",    value: 2    },
  { label: "4×",    value: 4    },
];

export default function AsciiCanvas({ artData, palette: paletteProp, speed: speedProp, onSpeedChange }: Props) {
  const { t } = useTranslation();
  const palette: Palette = paletteProp ?? artData.palette ?? "rainbow";
  const [internalSpeed, setInternalSpeed] = useState(() => artData.playbackSpeed ?? 1);
  const speed = speedProp ?? internalSpeed;
  const setSpeed = onSpeedChange ?? setInternalSpeed;

  useEffect(() => {
    if (speedProp === undefined) {
      setInternalSpeed(artData.playbackSpeed ?? 1);
    }
  }, [artData.slug, artData.playbackSpeed, speedProp]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });

  const hasGifDelays = artData.frames.some((f) => f.delay !== undefined);

  useEffect(() => {
    const measure = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d")!;
      ctx.font = FONT;
      const charW = ctx.measureText("M").width;
      const charH = charW + 1;
      const w = Math.ceil(artData.width * charW);
      const h = Math.ceil(artData.height * charH);
      setDimensions({ w, h });
      canvas.width = w;
      canvas.height = h;
    };

    if (document.fonts?.check(FONT)) {
      measure();
    } else {
      document.fonts?.load(FONT).then(measure).catch(measure);
    }
  }, [artData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || dimensions.w === 0) return;
    const ctx = canvas.getContext("2d")!;
    ctx.font = FONT;

    const charW = dimensions.w / artData.width;
    const charH = dimensions.h / artData.height;

    const frames = expandFrames(artData, 12);
    let frameIdx = 0;
    let lastTime = 0;
    let rafId = 0;

    function draw(timestamp: number) {
      const frame = frames[frameIdx % frames.length];
      const rawDelay = frame.delay ?? DEFAULT_FRAME_MS;
      const effectiveDelay = rawDelay / speed;

      if (timestamp - lastTime >= effectiveDelay) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, dimensions.w, dimensions.h);

        frame.rows.forEach((row, rowIdx) => {
          const colored = colorizeRow(row, rowIdx, frameIdx, palette);
          colored.forEach(({ char, r, g, b }, colIdx) => {
            if (char === " ") return;
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillText(char, colIdx * charW, rowIdx * charH + charH - 1);
          });
        });

        frameIdx++;
        lastTime = timestamp;
      }
      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [artData, palette, dimensions, speed]);

  return (
    <div>
      <canvas
        ref={canvasRef}
        style={{
          background: "#000",
          display: "block",
          maxWidth: "100%",
          imageRendering: "pixelated",
        }}
      />

      <div className="flex flex-wrap items-center gap-2 border-t border-neon-cyan/10 p-3">
        <span className="font-mono text-xs text-gray-500">{en.ascii.speed}</span>
        {SPEED_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setSpeed(opt.value)}
            className={`rounded-md border px-2 py-0.5 font-mono text-xs transition-all duration-200 ${
              speed === opt.value
                ? "border-neon-cyan bg-neon-cyan/15 text-neon-cyan shadow-neon-sm"
                : "border-gray-600 bg-black text-gray-400 hover:border-neon-cyan/35"
            }`}
          >
            {opt.label}
          </button>
        ))}
        {hasGifDelays && (
          <span className="ml-1 font-mono text-xs text-gray-600">
            {t("asciiCanvas.gifTiming")}
          </span>
        )}
      </div>
    </div>
  );
}
