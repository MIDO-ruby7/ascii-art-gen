import type { AuthProvider } from "../types";
import { GoogleAuthProvider } from "./google";

const providers: Record<string, AuthProvider> = {
  google: new GoogleAuthProvider(),
};

export function getAuthProvider(name: string): AuthProvider {
  const p = providers[name];
  if (!p) throw new Error(`Unknown auth provider: "${name}". Available: ${Object.keys(providers).join(", ")}`);
  return p;
}

export { GoogleAuthProvider };
