import type { FrontendAuthProvider } from "../types";
import { GoogleFrontendProvider } from "./google";

export function getAuthProvider(): FrontendAuthProvider {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  if (!clientId) {
    throw new Error("VITE_GOOGLE_CLIENT_ID is not set");
  }
  // Switch provider here when adding GitHub, etc.
  return new GoogleFrontendProvider(clientId);
}
