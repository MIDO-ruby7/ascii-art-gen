import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import GalleryArtPreview from "@/components/GalleryArtPreview";
import type { ArtListItem } from "@/lib/types";
import { chromeEn as en } from "@/lib/chromeEn";

const API = "/api/v1";
const LIMIT = 30;

export default function Gallery() {
  const { t } = useTranslation();
  const [items, setItems] = useState<ArtListItem[]>([]);
  const [nextOffset, setNextOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const fetchPage = useCallback((offset: number) => {
    return fetch(`${API}/arts?limit=${LIMIT}&offset=${offset}`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<{ items: ArtListItem[] }>;
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchPage(0)
      .then(({ items: first }) => {
        setItems(first);
        setNextOffset(first.length);
        setHasMore(first.length === LIMIT);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [fetchPage]);

  const loadMore = () => {
    setLoadingMore(true);
    fetchPage(nextOffset)
      .then(({ items: more }) => {
        setItems((prev) => [...prev, ...more]);
        setNextOffset((prev) => prev + more.length);
        setHasMore(more.length === LIMIT);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoadingMore(false));
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="mb-8">
        <h1 className="font-display text-lg text-neon-cyan text-glow-cyan sm:text-xl">{en.page.gallery}</h1>
        <p className="mt-2 font-mono text-sm text-gray-500">{t("gallery.subtitle")}</p>
      </div>

      {loading && (
        <p className="animate-pulse text-center font-mono text-sm text-neon-cyan">{en.status.loading}</p>
      )}
      {error && (
        <p className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 font-mono text-sm text-red-300">
          {error}
        </p>
      )}
      {!loading && !error && items.length === 0 && (
        <p className="text-center font-mono text-sm text-gray-500">{en.gallery.empty}</p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((it) => (
          <Link
            key={it.slug}
            to={`/art/${it.slug}`}
            className="panel-neon group block overflow-hidden transition-all duration-200 hover:border-neon-cyan/45 hover:shadow-neon"
          >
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
        ))}
      </div>

      {hasMore && !loading && items.length > 0 && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="btn-neon-secondary mt-8 w-full sm:mt-10"
        >
          {loadingMore ? en.status.loading : en.btn.loadMore}
        </button>
      )}
    </div>
  );
}
