import type { AuthProvider, AuthEnv, UserInfo } from "../types";

interface GoogleTokenInfo {
  sub: string;
  email: string;
  name: string;
  picture?: string;
  aud: string;
  exp: string;
  iss: string;
}

export class GoogleAuthProvider implements AuthProvider {
  readonly name = "google";

  async verifyCredential(idToken: string, env: AuthEnv): Promise<UserInfo> {
    const clientId = env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not configured");

    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!res.ok) throw new Error("Invalid Google ID token");

    const info = await res.json() as GoogleTokenInfo;

    // Verify the token was issued for our app
    if (info.aud !== clientId) throw new Error("Token audience mismatch");

    // Verify issuer
    if (!["accounts.google.com", "https://accounts.google.com"].includes(info.iss)) {
      throw new Error("Invalid token issuer");
    }

    // Verify not expired (Google's tokeninfo already checks this, but be explicit)
    if (Date.now() / 1000 > Number(info.exp)) {
      throw new Error("Token expired");
    }

    return {
      id:       `google:${info.sub}`,
      email:    info.email,
      name:     info.name,
      picture:  info.picture,
      provider: "google",
    };
  }
}
