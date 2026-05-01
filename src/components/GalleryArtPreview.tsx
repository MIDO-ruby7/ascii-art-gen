import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { colorizeRow } from "@/lib/animation";
import type { ArtGalleryPreview, Palette } from "@/lib/types";

const PREVIEW_BASE_FONT_PX = 8;
const TILE_FONT = `'Press Start 2P', 'Courier New', monospace`;
/** List APIs do not send per-art palette; static tiles use one palette. */
const TILE_PALETTE: Palette = "rainbow";

export default function GalleryArtPreview({ slug, preview }: { slug: string; preview: ArtGalleryPreview }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [paintReady, setPaintReady] = useState(false);
  const rows = preview.rows;

  const rowsKey = useMemo(() => (rows.length === 0 ? "" : rows.join("\n")), [rows]);

  useLayoutEffect(() => {
    if (rows.length === 0) return;

    const outer = outerRef.current;
    const measure = measureRef.current;
    if (!outer || !measure) return;

    let cancelled = false;
    setPaintReady(false);

    let raf = 0;
    const bumpRaf = (fn: FrameRequestCallback) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fn);
    };

    const measureAndSet = (): boolean => {
      const ow = outer.clientWidth;
      const oh = outer.clientHeight;
      const iw = measure.scrollWidth;
      const ih = measure.scrollHeight;
      if (iw < 1 || ih < 1 || ow < 1 || oh < 1) return false;
      setScale(Math.min(ow / iw, oh / ih, 1));
      setPaintReady(true);
      return true;
    };

    if (!measureAndSet()) {
      let attempts = 0;
      const retry = () => {
        if (cancelled) return;
        if (measureAndSet()) return;
        attempts++;
        if (attempts >= 16) {
          setPaintReady(true);
          return;
        }
        bumpRaf(retry);
      };
      bumpRaf(retry);
    }

    const ro = new ResizeObserver(() => {
      if (!cancelled) bumpRaf(() => void measureAndSet());
    });
    ro.observe(outer);

    void document.fonts.ready.then(() => {
      if (!cancelled) {
        measureAndSet() || bumpRaf(() => void measureAndSet());
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [slug, rowsKey, rows.length]);

  if (rows.length === 0) {
    return (
      <div className="flex aspect-[5/4] items-center justify-center border-b border-neon-cyan/10 bg-gray-950/50">
        <span className="font-mono text-[10px] text-gray-600">—</span>
      </div>
    );
  }

  return (
    <div
      ref={outerRef}
      className="relative aspect-[5/4] overflow-hidden border-b border-neon-cyan/10 bg-black p-2"
    >
      <div
        className="absolute left-1/2 top-1/2"
        style={{
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: "center center",
          opacity: paintReady ? 1 : 0,
        }}
      >
        <div
          ref={measureRef}
          className="m-0 inline-block select-none leading-[1.1]"
          style={{
            fontFamily: TILE_FONT,
            fontSize: PREVIEW_BASE_FONT_PX,
          }}
        >
          {rows.map((row, rowIdx) => (
            <div key={rowIdx} className="block whitespace-pre">
              {colorizeRow(row, rowIdx, 0, TILE_PALETTE).map((c, i) => (
                <span
                  key={i}
                  style={{
                    color: c.char === " " ? "rgba(0,0,0,0)" : `rgb(${c.r},${c.g},${c.b})`,
                  }}
                >
                  {c.char}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
