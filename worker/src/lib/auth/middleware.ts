import { createMiddleware } from "hono/factory";
import { getCookie } from "hono/cookie";
import { verifySessionToken } from "./session";
import type { SessionPayload } from "./session";
import type { CloudflareEnv } from "../providers/index";

export type AuthVariables = {
  user: SessionPayload;
};

/** Require a valid session cookie — returns 401 if missing or invalid */
export const requireAuth = createMiddleware<{
  Bindings: CloudflareEnv;
  Variables: AuthVariables;
}>(async (c, next) => {
  const token = getCookie(c, "session");
  if (!token) return c.json({ error: "Unauthorized" }, 401);

  try {
    const user = await verifySessionToken(token, c.env.JWT_SECRET);
    c.set("user", user);
  } catch {
    return c.json({ error: "Unauthorized" }, 401);
  }

  return next();
});

/** Attach user to context if logged in, but don't block the request */
export const optionalAuth = createMiddleware<{
  Bindings: CloudflareEnv;
  Variables: Partial<AuthVariables>;
}>(async (c, next) => {
  const token = getCookie(c, "session");
  if (token) {
    try {
      const user = await verifySessionToken(token, c.env.JWT_SECRET);
      c.set("user", user);
    } catch {
      // ignore invalid token
    }
  }
  return next();
});
