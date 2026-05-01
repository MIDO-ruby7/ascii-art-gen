import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { getAuthProvider } from "@/lib/auth/providers/index";
import { chromeEn as en } from "@/lib/chromeEn";

export default function AuthButton() {
  const { user, loading, loginWithCredential, signOut } = useAuth();
  const buttonContainerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user || loading || !buttonContainerRef.current) return;

    let provider;
    try {
      provider = getAuthProvider();
    } catch {
      return;
    }

    provider.renderButton(buttonContainerRef.current, async (credential) => {
      setBusy(true);
      setError(null);
      try {
        await loginWithCredential(provider.name, credential);
      } catch (e) {
        setError(e instanceof Error ? e.message : en.auth.signInFailed);
      } finally {
        setBusy(false);
      }
    });
  }, [user, loading, loginWithCredential]);

  const handleSignOut = async () => {
    setBusy(true);
    try {
      const provider = getAuthProvider();
      await provider.signOut?.();
    } catch { /* ignore */ }
    await signOut();
    setBusy(false);
  };

  if (loading) return null;

  if (user) {
    return (
      <div className="flex items-center gap-2 sm:gap-3 font-mono text-xs sm:text-sm">
        {user.picture && (
          <img
            src={user.picture}
            alt=""
            className="h-8 w-8 shrink-0 rounded-full border border-neon-cyan/30 shadow-neon-sm"
          />
        )}
        <span className="hidden max-w-[10rem] truncate text-gray-300 sm:inline">{user.name}</span>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={busy}
          className="rounded-lg border border-red-500/35 bg-red-950/30 px-2.5 py-1.5 text-red-300 transition-all hover:border-red-400 hover:bg-red-950/60 disabled:opacity-50"
        >
          {en.auth.signOut}
        </button>
      </div>
    );
  }

  return (
    <div data-auth-slot className="flex flex-col items-end gap-1">
      <div ref={buttonContainerRef} />
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
