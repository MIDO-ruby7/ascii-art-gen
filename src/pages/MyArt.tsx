import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AuthButton from "@/components/AuthButton";
import GalleryArtPreview from "@/components/GalleryArtPreview";
import type { ArtListItem } from "@/lib/types";
import { useAuth } from "@/lib/auth/context";
import { chromeEn as en } from "@/lib/chromeEn";

const API = "/api/v1";

export default function MyArt() {
  const { t, i18n } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<ArtListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) {
      setLoading(false);
      return;
    }
    fetch(`${API}/me/arts`, { credentials: "include" })
      .then((r) => {
        if (r.status === 401) throw new Error("401");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ items: ArtListItem[] }>;
      })
      .then(({ items: list }) => setItems(list))
      .catch((e) =>
        setError(e.message === "401" ? i18n.t("myArt.signInRequired") : e.message),
      )
      .finally(() => setLoading(false));
  }, [user, authLoading, i18n]);

  if (authLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center font-mono text-neon-cyan">
        <span className="animate-pulse">{en.status.ellipsis}</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 px-4 font-mono text-center">
        <p className="text-gray-400">{t("myArt.promptSignIn")}</p>
        <AuthButton />
        <Link to="/" className="btn-neon-ghost text-sm">
          {en.link.backToCreate}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="mb-8">
        <h1 className="font-display text-lg text-neon-cyan text-glow-cyan sm:text-xl">{en.page.myArt}</h1>
        <p className="mt-2 font-mono text-sm text-gray-500">{t("myArt.subtitle")}</p>
      </div>

      {loading && (
        <p className="animate-pulse font-mono text-sm text-neon-cyan">{en.status.loading}</p>
      )}
      {error && (
        <p className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 font-mono text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((it) => (
          <div
            key={it.slug}
            className="panel-neon flex flex-col overflow-hidden transition-all duration-200 hover:border-neon-cyan/45 hover:shadow-neon"
          >
            <Link to={`/art/${it.slug}`} className="group block min-w-0">
              <GalleryArtPreview slug={it.slug} preview={it.preview ?? { rows: [] }} />
              <div className="p-3">
                <span className="block truncate font-mono text-sm text-neon-lime transition-colors group-hover:text-neon-cyan">
                  {it.name}
                </span>
                <span className="mt-1 block font-mono text-[10px] text-gray-500 sm:text-xs">
                  {it.created_at ? new Date(it.created_at).toLocaleString() : ""}
                </span>
              </div>
            </Link>
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-neon-cyan/10 px-3 py-2">
              {it.isPublic === false ? (
                <span className="font-mono text-[10px] text-amber-400 sm:text-xs">{en.badge.private}</span>
              ) : (
                <span className="font-mono text-[10px] text-gray-600 sm:text-xs">{en.badge.public}</span>
              )}
              <Link
                to={`/art/${it.slug}/edit`}
                className="btn-neon-ghost shrink-0 border-neon-purple/30 px-2 py-1 text-[10px] text-neon-purple sm:text-xs"
              >
                {en.btn.edit}
              </Link>
            </div>
          </div>
        ))}
      </div>

      {!loading && items.length === 0 && (
        <p className="mt-12 text-center font-mono text-sm text-gray-500">{en.myArt.empty}</p>
      )}
    </div>
  );
}
