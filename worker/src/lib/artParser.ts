import { z } from "zod";

const PaletteSchema = z.enum(["neon", "rainbow", "fire", "matrix", "synthwave"]);

const ArtFrameSchema = z.object({
  rows: z.array(z.string().max(300)).max(120),
  delay: z.number().int().min(0).max(10000).optional(),
});

const ArtDataSchema = z.object({
  slug:     z.string().min(1).max(120).regex(/^[a-z0-9-]+$/),
  name:     z.string().min(1).max(120),
  width:    z.number().int().min(20).max(220),
  height:   z.number().int().min(10).max(110),
  fillWord: z.string().min(1).max(20),
  frames:   z.array(ArtFrameSchema).min(1).max(16),
  palette:  PaletteSchema.optional(),
  playbackSpeed: z.number().min(0.25).max(4).optional(),
});

export type ArtData = z.infer<typeof ArtDataSchema>;
export type PaletteName = z.infer<typeof PaletteSchema>;

export function parseArtResponse(raw: string, expectedWidth: number, expectedHeight: number, skipNormalize = false): ArtData {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("AI response is not valid JSON");
  }

  const result = ArtDataSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(`Invalid art data structure: ${result.error.message}`);
  }

  const art = result.data;

  if (!skipNormalize && expectedWidth > 0 && expectedHeight > 0) {
    art.frames = art.frames.map((frame) => ({
      ...frame,
      rows: normalizeRows(frame.rows, expectedWidth, expectedHeight),
    }));
  }

  return art;
}

/** Parse POST body: strips isPublic before validating art JSON */
export function parseArtSaveBody(body: unknown): { artData: ArtData; isPublic: boolean } {
  if (typeof body !== "object" || body === null) {
    throw new Error("Invalid JSON body");
  }
  const o = { ...(body as Record<string, unknown>) };
  const rawPublic = o.isPublic;
  delete o.isPublic;
  const isPublic = rawPublic !== false;
  const artData = parseArtResponse(JSON.stringify(o), 0, 0, true);
  return { artData, isPublic };
}

export function binaryMaskToArtData(artData: ArtData): ArtData {
  const { width, height, fillWord } = artData;

  const newFrames = artData.frames.map((frame) => {
    const filled: boolean[][] = frame.rows.map((row) =>
      row.split("").map((ch) => ch !== " ")
    );
    while (filled.length < height) filled.push(new Array(width).fill(false));

    const get = (y: number, x: number): boolean =>
      filled[y]?.[x] ?? false;

    let fillIdx = 0;
    const rows: string[] = [];

    for (let y = 0; y < height; y++) {
      let row = "";
      for (let x = 0; x < width; x++) {
        if (!get(y, x)) {
          row += " ";
          continue;
        }

        const left   = get(y, x - 1);
        const right  = get(y, x + 1);
        const top    = get(y - 1, x);
        const bottom = get(y + 1, x);
        const isEdge = !left || !right || !top || !bottom;

        if (!isEdge) {
          row += fillWord[fillIdx % fillWord.length];
          fillIdx++;
          continue;
        }

        const tl = get(y - 1, x - 1);
        const tr = get(y - 1, x + 1);
        const bl = get(y + 1, x - 1);
        const br = get(y + 1, x + 1);

        const horizOpen = !top || !bottom;
        const vertOpen  = !left || !right;

        if (horizOpen && vertOpen) {
          row += "@";
        } else if (vertOpen) {
          row += "|";
        } else if (horizOpen) {
          row += "-";
        } else {
          const diagSlash    = !tr || !bl;
          const diagBackslash = !tl || !br;
          if (diagSlash && !diagBackslash) row += "/";
          else if (diagBackslash && !diagSlash) row += "\\";
          else row += "#";
        }
      }
      rows.push(row);
    }

    return { rows };
  });

  const { slug, name, width: w, height: h, fillWord: fw, palette, playbackSpeed } = artData;
  const base: ArtData = { slug, name, width: w, height: h, fillWord: fw, frames: newFrames };
  if (palette !== undefined) base.palette = palette;
  if (playbackSpeed !== undefined) base.playbackSpeed = playbackSpeed;
  return base;
}

function normalizeRows(rows: string[], width: number, height: number): string[] {
  const result: string[] = [];
  for (let i = 0; i < height; i++) {
    const row = rows[i] ?? "";
    if (row.length < width) {
      result.push(row + " ".repeat(width - row.length));
    } else {
      result.push(row.slice(0, width));
    }
  }
  return result;
}
