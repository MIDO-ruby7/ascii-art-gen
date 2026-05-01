import { Hono } from "hono";
import { setCookie, deleteCookie, getCookie } from "hono/cookie";
import { getAuthProvider } from "../lib/auth/providers/index";
import { createSessionToken, verifySessionToken } from "../lib/auth/session";
import type { CloudflareEnv } from "../lib/providers/index";

const app = new Hono<{ Bindings: CloudflareEnv }>();

/**
 * POST /api/auth/login
 * Body: { provider: "google", credential: "<ID token>" }
 */
app.post("/login", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  const { provider: providerName, credential } =
    body as { provider?: string; credential?: string };

  if (!providerName || !credential) {
    return c.json({ error: "provider and credential are required" }, 400);
  }

  let authProvider;
  try {
    authProvider = getAuthProvider(providerName);
  } catch (e) {
    return c.json({ error: (e as Error).message }, 400);
  }

  let userInfo;
  try {
    userInfo = await authProvider.verifyCredential(credential, {
      GOOGLE_CLIENT_ID: c.env.GOOGLE_CLIENT_ID,
    });
  } catch (e) {
    return c.json({ error: `Auth failed: ${(e as Error).message}` }, 401);
  }

  // Upsert user record
  await c.env.DB.prepare(
    `INSERT INTO users (id, email, name, picture, provider)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       email   = excluded.email,
       name    = excluded.name,
       picture = excluded.picture`
  ).bind(userInfo.id, userInfo.email, userInfo.name, userInfo.picture ?? null, userInfo.provider).run();

  const token = await createSessionToken(userInfo, c.env.JWT_SECRET);

  const isProd = !c.req.header("host")?.startsWith("localhost");
  setCookie(c, "session", token, {
    httpOnly: true,
    secure:   isProd,
    sameSite: "Lax",
    maxAge:   60 * 60 * 24 * 7,
    path:     "/",
  });

  return c.json({ user: userInfo });
});

/** GET /api/auth/me — return current session user */
app.get("/me", async (c) => {
  const token = getCookie(c, "session");
  if (!token) return c.json({ user: null });

  try {
    const user = await verifySessionToken(token, c.env.JWT_SECRET);
    return c.json({ user });
  } catch {
    return c.json({ user: null });
  }
});

/** POST /api/auth/logout */
app.post("/logout", (c) => {
  deleteCookie(c, "session", { path: "/" });
  return c.json({ ok: true });
});

export default app;
