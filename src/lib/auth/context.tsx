import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getAuthProvider } from "./providers/index";
import type { AuthUser } from "./types";

const API = "/api/v1";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  loginWithCredential: (providerName: string, credential: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/auth/me`, { credentials: "include" })
      .then((r) => r.json() as Promise<{ user: AuthUser | null }>)
      .then(({ user }) => setUser(user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const loginWithCredential = async (providerName: string, credential: string) => {
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ provider: providerName, credential }),
    });

    if (!res.ok) {
      const { error } = await res.json() as { error: string };
      throw new Error(error);
    }

    const { user } = await res.json() as { user: AuthUser };
    setUser(user);
  };

  const signOut = async () => {
    const provider = getAuthProvider();
    await provider.signOut?.();
    await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithCredential, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
