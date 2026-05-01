export interface ArtFrame {
  rows: string[];
  delay?: number;
}

export interface ArtData {
  slug: string;
  name: string;
  width: number;
  height: number;
  fillWord: string;
  frames: ArtFrame[];
  /** Default display palette when viewing */
  palette?: Palette;
  /** Playback speed multiplier (matches AsciiCanvas speed buttons) */
  playbackSpeed?: number;
}

export type Palette = "neon" | "rainbow" | "fire" | "matrix" | "synthwave";

export interface ColoredChar {
  char: string;
  r: number;
  g: number;
  b: number;
}

export interface AIConfig {
  provider: "anthropic" | "openai";
  model: string;
}

export const PROVIDER_MODELS: Record<AIConfig["provider"], string[]> = {
  anthropic: ["claude-sonnet-4-6", "claude-haiku-4-5-20251001"],
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4.1"],
};

/** Gallery tile: first-frame lines from list API (static thumbnail). */
export interface ArtGalleryPreview {
  rows: string[];
}

export interface ArtListItem {
  slug: string;
  name: string;
  created_at: string;
  isPublic?: boolean;
  /** GET /arts and GET /me/arts (first-frame thumbnail) */
  preview?: ArtGalleryPreview;
}
