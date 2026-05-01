/** Gallery / my-art list: first frame only (static thumbnails). */
const GALLERY_PREVIEW_MAX_ROWS = 400;
const GALLERY_PREVIEW_FRAME0_RAW_BUDGET = 48_000;

function padRow(row: string, w: number): string {
  if (row.length >= w) return row.slice(0, w);
  return row + " ".repeat(w - row.length);
}

type StoredPreview = {
  width?: number;
  frames?: { rows?: unknown[] }[];
};

export function buildGalleryPreview(artDataJson: string): { rows: string[] } {
  try {
    const raw = JSON.parse(artDataJson) as StoredPreview;
    const sourceFrames = raw.frames;
    if (!Array.isArray(sourceFrames) || sourceFrames.length === 0) {
      return { rows: [] };
    }
    const rows0 = sourceFrames[0]?.rows;
    if (!Array.isArray(rows0)) return { rows: [] };

    const templateRows: string[] = [];
    let rawUsed = 0;
    for (let i = 0; i < rows0.length && i < GALLERY_PREVIEW_MAX_ROWS; i++) {
      const r = rows0[i];
      if (typeof r !== "string") continue;
      if (rawUsed + r.length > GALLERY_PREVIEW_FRAME0_RAW_BUDGET) break;
      templateRows.push(r);
      rawUsed += r.length;
    }
    if (templateRows.length === 0) return { rows: [] };

    const W = Math.max(
      ...templateRows.map((r) => r.length),
      typeof raw.width === "number" ? raw.width : 0,
      1
    );
    const norm0 = templateRows.map((r) => padRow(r, W));
    return { rows: norm0 };
  } catch {
    return { rows: [] };
  }
}
