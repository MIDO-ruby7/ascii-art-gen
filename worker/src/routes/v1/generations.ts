import { Hono } from "hono";
import { z } from "zod";
import type { CloudflareEnv, ImageInput } from "../../lib/providers/index";
import { getProvider } from "../../lib/providers/index";
import { SYSTEM_PROMPT, buildUserPrompt } from "../../lib/prompt";
import { parseArtResponse, binaryMaskToArtData } from "../../lib/artParser";
import type { AIConfig } from "../../lib/providers/types";

const app = new Hono<{ Bindings: CloudflareEnv }>();

const VALID_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

const GenerateSchema = z.object({
  subject: z.string().min(1).max(100),
  fillWord: z.string().min(2).max(12),
  styleHint: z.string().max(500).default(""),
  width: z.number().int().min(40).max(100).default(60),
  height: z.number().int().min(20).max(50).default(30),
  imageBase64: z.string().optional(),
  imageMediaType: z.enum(VALID_MEDIA_TYPES).optional(),
});

app.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const result = GenerateSchema.safeParse(body);
  if (!result.success) {
    return c.json({ error: result.error.message }, 400);
  }

  const { subject, fillWord, styleHint, width, height, imageBase64, imageMediaType } = result.data;
  const upperFill = fillWord.toUpperCase();
  const slug = subject.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const image: ImageInput | undefined =
    imageBase64 && imageMediaType
      ? { base64: imageBase64, mediaType: imageMediaType }
      : undefined;

  if (!image) {
    const cached = await c.env.DB.prepare(
      "SELECT art_data FROM arts WHERE slug = ?"
    ).bind(slug).first<{ art_data: string }>();
    if (cached) {
      return c.json({ artData: JSON.parse(cached.art_data) });
    }
  }

  const rows = await c.env.DB.prepare("SELECT key, value FROM config").all<{ key: string; value: string }>();
  const configMap: Record<string, string> = {};
  for (const row of rows.results) configMap[row.key] = row.value;

  const aiConfig: AIConfig = {
    provider: (configMap["provider"] ?? "openai") as AIConfig["provider"],
    model: configMap["model"] ?? "gpt-4o",
  };

  const provider = getProvider(aiConfig, c.env);
  const userPrompt = buildUserPrompt(subject, upperFill, styleHint, width, height, !!image);

  let artData;
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const retryHint = attempt > 0
        ? `\n\nPrevious attempt failed: ${lastError}. Return ONLY valid JSON, nothing else.`
        : "";
      const raw = await provider.generate(SYSTEM_PROMPT, userPrompt + retryHint, image);
      const parsed = parseArtResponse(raw, width, height);
      artData = binaryMaskToArtData(parsed);
      break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt === 1) {
        return c.json({ error: `Generation failed: ${lastError}` }, 500);
      }
    }
  }

  if (!artData) {
    return c.json({ error: "Generation failed" }, 500);
  }

  await c.env.DB.prepare(
    `INSERT OR REPLACE INTO arts (slug, name, art_data, owner_id, is_public)
     VALUES (?, ?, ?, NULL, 1)`
  ).bind(artData.slug, artData.name, JSON.stringify(artData)).run();

  return c.json({ artData });
});

export default app;
