import { Hono } from "hono";
import { cors } from "hono/cors";
import type { CloudflareEnv } from "./lib/providers/index";
import v1 from "./routes/v1/index";

const ALLOWED_ORIGINS = [
  "https://ascii.kanzen-ni-rikaishita.com",
  "https://ascii-art-gen-aph.pages.dev",
  "http://localhost:5173",
  "http://localhost:4173",
];

const saveRateLimit = new Map<string, { count: number; windowStart: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 10;

const app = new Hono<{ Bindings: CloudflareEnv }>();

app.use("*", cors({
  origin: (origin) => ALLOWED_ORIGINS.includes(origin) ? origin : null,
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));

app.use("/api/v1/arts", async (c, next) => {
  if (c.req.method !== "POST") return next();

  const ip = c.req.header("CF-Connecting-IP") ?? c.req.header("X-Forwarded-For") ?? "unknown";
  const now = Date.now();
  const entry = saveRateLimit.get(ip);

  if (entry && now - entry.windowStart < RATE_LIMIT_WINDOW_MS) {
    if (entry.count >= RATE_LIMIT_MAX) {
      return c.json({ error: "Rate limit exceeded. Try again in a minute." }, 429);
    }
    entry.count++;
  } else {
    saveRateLimit.set(ip, { count: 1, windowStart: now });
  }

  if (saveRateLimit.size > 5000) {
    for (const [key, val] of saveRateLimit) {
      if (now - val.windowStart >= RATE_LIMIT_WINDOW_MS) saveRateLimit.delete(key);
    }
  }

  return next();
});

app.route("/api/v1", v1);

app.get("/", (c) => c.json({ service: "ascii-art-gen-worker", status: "ok" }));

export default app;
