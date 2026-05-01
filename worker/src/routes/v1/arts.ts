import { Hono } from "hono";
import { z } from "zod";
import type { CloudflareEnv } from "../../lib/providers/index";
import { parseArtResponse, parseArtSaveBody, type ArtData } from "../../lib/artParser";
import { requireAuth, optionalAuth, type AuthVariables } from "../../lib/auth/middleware";
import { buildCliScript } from "../../lib/scriptGen";
import { buildGalleryPreview } from "../../lib/galleryPreview";
import type { SessionPayload } from "../../lib/auth/session";

type Env = { Bindings: CloudflareEnv; Variables: Partial<AuthVariables> };

const PatchSchema = z.object({
  isPublic: z.boolean().optional(),
  name: z.string().min(1).max(120).optional(),
  palette: z.enum(["neon", "rainbow", "fire", "matrix", "synthwave"]).optional(),
  playbackSpeed: z.number().min(0.25).max(4).optional(),
  frameDelayScale: z.number().min(0.25).max(4).optional(),
}).strict();

const app = new Hono<Env>();

function rowMeta(row: { is_public: number; owner_id: string | null }, user: SessionPayload | undefined) {
  const isPublic = row.is_public === 1;
  const isOwner = !!(user && row.owner_id && user.id === row.owner_id);
  return { isPublic, isOwner };
}

app.get("/", async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 30, 1), 100);
  const offset = Math.max(Number(c.req.query("offset")) || 0, 0);

  const { results } = await c.env.DB.prepare(
    `SELECT slug, name, created_at, art_data FROM arts
     WHERE is_public = 1
     ORDER BY datetime(created_at) DESC
     LIMIT ? OFFSET ?`
  ).bind(limit, offset).all<{ slug: string; name: string; created_at: string; art_data: string }>();

  const items = (results ?? []).map((row) => {
    const preview = buildGalleryPreview(row.art_data);
    return {
      slug: row.slug,
      name: row.name,
      created_at: row.created_at,
      preview,
    };
  });

  return c.json({ items, limit, offset });
});

app.post("/", optionalAuth, async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  let artData: ArtData;
  let wantsPublic: boolean;
  try {
    ({ artData, isPublic: wantsPublic } = parseArtSaveBody(body));
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Invalid art data" }, 400);
  }

  const user = c.get("user");
  if (!wantsPublic && !user) {
    return c.json({ error: "Sign in required for private art" }, 400);
  }

  const ownerId = user?.id ?? null;
  const isPublic = wantsPublic ? 1 : 0;

  await c.env.DB.prepare(
    `INSERT OR REPLACE INTO arts (slug, name, art_data, owner_id, is_public)
     VALUES (?, ?, ?, ?, ?)`
  ).bind(artData.slug, artData.name, JSON.stringify(artData), ownerId, isPublic).run();

  return c.json(
    { artData, isPublic: isPublic === 1, isOwner: !!ownerId },
    201,
    { Location: `/api/v1/arts/${artData.slug}` }
  );
});

app.get("/:slug/script", requireAuth, async (c) => {
  const slug = c.req.param("slug");
  const user = c.get("user");

  const row = await c.env.DB.prepare(
    "SELECT art_data, is_public, owner_id FROM arts WHERE slug = ?"
  ).bind(slug).first<{ art_data: string; is_public: number; owner_id: string | null }>();

  if (!row) {
    return c.json({ error: "Art not found" }, 404);
  }

  if (row.is_public !== 1) {
    if (!row.owner_id || row.owner_id !== user.id) {
      return c.json({ error: "Art not found" }, 404);
    }
  }

  const artData = JSON.parse(row.art_data) as ArtData;
  const script = buildCliScript(artData);

  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript",
      "Content-Disposition": `attachment; filename="${slug}.js"`,
      "Cache-Control": "public, max-age=86400",
    },
  });
});

app.get("/:slug", optionalAuth, async (c) => {
  const slug = c.req.param("slug");
  const user = c.get("user");

  const row = await c.env.DB.prepare(
    "SELECT art_data, is_public, owner_id FROM arts WHERE slug = ?"
  ).bind(slug).first<{ art_data: string; is_public: number; owner_id: string | null }>();

  if (!row) {
    return c.json({ error: "Art not found" }, 404);
  }

  if (row.is_public !== 1) {
    if (!user || !row.owner_id || row.owner_id !== user.id) {
      return c.json({ error: "Art not found" }, 404);
    }
  }

  const artData = JSON.parse(row.art_data) as ArtData;
  const { isPublic, isOwner } = rowMeta(row, user);
  return c.json({ artData, isPublic, isOwner });
});

app.patch("/:slug", requireAuth, async (c) => {
  const slug = c.req.param("slug");
  const user = c.get("user");

  const row = await c.env.DB.prepare(
    "SELECT art_data, owner_id, is_public FROM arts WHERE slug = ?"
  ).bind(slug).first<{ art_data: string; owner_id: string | null; is_public: number }>();

  if (!row || !row.owner_id || row.owner_id !== user.id) {
    return c.json({ error: "Not found" }, 404);
  }

  let patch: z.infer<typeof PatchSchema>;
  try {
    patch = PatchSchema.parse(await c.req.json());
  } catch (e) {
    return c.json({ error: e instanceof z.ZodError ? e.message : "Invalid JSON" }, 400);
  }

  let art: ArtData;
  try {
    art = parseArtResponse(row.art_data, 0, 0, true);
  } catch {
    return c.json({ error: "Corrupt art data" }, 500);
  }

  if (patch.name !== undefined) art.name = patch.name;
  if (patch.palette !== undefined) art.palette = patch.palette;
  if (patch.playbackSpeed !== undefined) art.playbackSpeed = patch.playbackSpeed;
  if (patch.frameDelayScale !== undefined) {
    const s = patch.frameDelayScale;
    art.frames = art.frames.map((f) => ({
      ...f,
      delay: f.delay !== undefined ? Math.max(1, Math.min(10000, Math.round(f.delay * s))) : undefined,
    }));
  }

  try {
    art = parseArtResponse(JSON.stringify(art), 0, 0, true);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : "Invalid result" }, 400);
  }

  let isPublic = row.is_public;
  if (patch.isPublic !== undefined) {
    isPublic = patch.isPublic ? 1 : 0;
  }

  await c.env.DB.prepare(
    "UPDATE arts SET art_data = ?, is_public = ? WHERE slug = ? AND owner_id = ?"
  ).bind(JSON.stringify(art), isPublic, slug, user.id).run();

  return c.json({
    artData: art,
    isPublic: isPublic === 1,
    isOwner: true,
  });
});

app.delete("/:slug", requireAuth, async (c) => {
  const slug = c.req.param("slug");
  const user = c.get("user");

  const res = await c.env.DB.prepare(
    "DELETE FROM arts WHERE slug = ? AND owner_id = ?"
  ).bind(slug, user.id).run();

  if (!res.success || (res.meta?.changes ?? 0) === 0) {
    return c.json({ error: "Not found" }, 404);
  }

  return c.json({ ok: true });
});

export default app;
