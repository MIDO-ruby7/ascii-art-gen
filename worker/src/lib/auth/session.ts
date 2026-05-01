import { sign, verify } from "hono/jwt";
import type { JWTPayload } from "hono/utils/jwt/types";
import type { UserInfo } from "./types";

const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload extends UserInfo, JWTPayload {}

export async function createSessionToken(user: UserInfo, secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    ...user,
    iat: now,
    exp: now + SESSION_TTL_SEC,
  };
  return sign(payload as JWTPayload, secret, "HS256");
}

export async function verifySessionToken(
  token: string,
  secret: string
): Promise<SessionPayload> {
  const payload = await verify(token, secret, "HS256");
  return payload as unknown as SessionPayload;
}
