export const SYSTEM_PROMPT = `You are an ASCII silhouette artist.
You draw character shapes as grids using ONLY '#' (filled) and ' ' (space/background).
Respond ONLY with valid JSON matching the schema provided. No markdown fences, no explanations.`;

export function buildUserPrompt(
  subject: string,
  fillWord: string,
  styleHint: string,
  width: number,
  height: number,
  hasImage = false
): string {
  const slug = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const frameMatch = styleHint.match(/(\d+)\s*frame/i);
  const frameCount = frameMatch ? Math.min(parseInt(frameMatch[1]), 4) : 2;
  const animHint = styleHint || "slight body sway or arm/ear movement";

  const imageInstruction = hasImage
    ? `An image of "${subject}" is attached. Trace its exact silhouette — reproduce the shape and proportions precisely. Frame 1 = match the image pose. Frame 2+ = animate from that pose.`
    : `Draw a large, recognizable silhouette of "${subject}". Make it iconic and centered.`;

  // Small concrete example to show format
  const exampleCols = 14;
  const exampleRows = [
    "     ####     ",
    "   ########   ",
    "  ##########  ",
    "  ##########  ",
    "   ########   ",
    "     ####     ",
  ];

  return `${imageInstruction}

Draw the silhouette using ONLY '#' and ' ' (space).
  '#' = every cell INSIDE or ON the character's outline
  ' ' = every background / outside cell

Canvas: ${width} columns × ${height} rows
Animation: ${animHint} — generate ${frameCount} frames
  Frame 1 = base pose
  Frame 2+ = subtle variation (raise an arm, tilt head, slight lean) — keep overall shape consistent

CRITICAL RULES:
1. Every row MUST be EXACTLY ${width} characters. Count carefully.
2. Use '#' and ' ' ONLY — no letters, numbers, or other symbols.
3. The character must be LARGE — fill at least 55% of canvas height, centered horizontally.
4. Background (outside the character) must be pure spaces — this is essential for the shape to appear.
5. Keep consistent shape across frames; only small parts should differ.

Example of correct format for a ${exampleCols}-column × ${exampleRows.length}-row oval:
{ "rows": ${JSON.stringify(exampleRows)} }
(each string is exactly ${exampleCols} chars)

Return ONLY this JSON (no markdown, no explanation):
{
  "slug": "${slug}",
  "name": "${subject}",
  "width": ${width},
  "height": ${height},
  "fillWord": "${fillWord}",
  "frames": [
    { "rows": ["<row_0 exactly_${width}_chars>", ..., "<row_${height - 1}>"] },
    { "rows": ["<row_0>", ..., "<row_${height - 1}>"] }
  ]
}

"frames" must have exactly ${frameCount} entries. Each "rows" must have exactly ${height} strings of exactly ${width} characters.`;
}
