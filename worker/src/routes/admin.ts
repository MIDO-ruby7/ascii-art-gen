import { Hono } from "hono";
import { z } from "zod";
import type { CloudflareEnv } from "../lib/providers/index";

const app = new Hono<{ Bindings: CloudflareEnv }>();

function checkAuth(c: { req: { header: (k: string) => string | undefined }; env: CloudflareEnv }): boolean {
  const auth = c.req.header("Authorization") ?? "";
  if (!auth.startsWith("Basic ")) return false;
  try {
    const decoded = atob(auth.slice(6));
    const password = decoded.split(":").slice(1).join(":");
    return password === c.env.ADMIN_PASSWORD;
  } catch {
    return false;
  }
}

const ConfigSchema = z.object({
  provider: z.enum(["anthropic", "openai"]),
  model: z.string().min(1),
});

app.get("/config", async (c) => {
  if (!checkAuth(c)) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Admin"' },
    });
  }

  const rows = await c.env.DB.prepare(
    "SELECT key, value FROM config"
  ).all<{ key: string; value: string }>();

  const configMap: Record<string, string> = {};
  for (const row of rows.results) {
    configMap[row.key] = row.value;
  }

  return c.json({
    provider: configMap["provider"] ?? "anthropic",
    model: configMap["model"] ?? "claude-sonnet-4-6",
  });
});

app.put("/config", async (c) => {
  if (!checkAuth(c)) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Admin"' },
    });
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  const result = ConfigSchema.safeParse(body);
  if (!result.success) {
    return c.json({ error: result.error.message }, 400);
  }

  const { provider, model } = result.data;

  await c.env.DB.prepare(
    "INSERT OR REPLACE INTO config (key, value) VALUES ('provider', ?)"
  ).bind(provider).run();

  await c.env.DB.prepare(
    "INSERT OR REPLACE INTO config (key, value) VALUES ('model', ?)"
  ).bind(model).run();

  return c.json({ ok: true, provider, model });
});

export default app;
