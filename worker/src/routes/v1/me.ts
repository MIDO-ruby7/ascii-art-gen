import { Hono } from "hono";
import type { CloudflareEnv } from "../../lib/providers/index";
import { buildGalleryPreview } from "../../lib/galleryPreview";
import { requireAuth, type AuthVariables } from "../../lib/auth/middleware";

const app = new Hono<{ Bindings: CloudflareEnv; Variables: AuthVariables }>();

app.get("/arts", requireAuth, async (c) => {
  const user = c.get("user");
  const { results } = await c.env.DB.prepare(
    `SELECT slug, name, created_at, is_public, art_data FROM arts
     WHERE owner_id = ?
     ORDER BY datetime(created_at) DESC`
  )
    .bind(user.id)
    .all<{
      slug: string;
      name: string;
      created_at: string;
      is_public: number;
      art_data: string;
    }>();

  const items = (results ?? []).map((r) => ({
    slug: r.slug,
    name: r.name,
    created_at: r.created_at,
    isPublic: r.is_public === 1,
    preview: buildGalleryPreview(r.art_data),
  }));

  return c.json({ items });
});

export default app;
