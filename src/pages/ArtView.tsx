import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AsciiCanvas from "@/components/AsciiCanvas";
import InstallCard from "@/components/InstallCard";
import AuthButton from "@/components/AuthButton";
import { useAuth } from "@/lib/auth/context";
import type { ArtData, Palette } from "@/lib/types";
import { artDataToGifBytes, downloadGif } from "@/lib/artToGif";
import { chromeEn as en } from "@/lib/chromeEn";

const API = "/api/v1";

const PALETTES: Palette[] = ["neon", "rainbow", "fire", "matrix", "synthwave"];

function openXComposePrefill(text: string) {
  const url = `https://twitter.com/intent/tweet?${new URLSearchParams({ text }).toString()}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function paletteBtnClass(active: boolean) {
  return active
    ? "border-neon-cyan bg-neon-cyan/20 text-neon-cyan shadow-neon-sm"
    : "border-gray-600 bg-gray-900/90 text-gray-400 hover:border-neon-cyan/40 hover:text-gray-200";
}

export default function ArtView() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const [artData, setArtData] = useState<ArtData | null>(null);
  const [palette, setPalette] = useState<Palette>("neon");
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [gifBusy, setGifBusy] = useState(false);
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    if (!slug || authLoading) return;

    let cancelled = false;
    setError(null);

    fetch(`${API}/arts/${slug}`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ artData: ArtData; isOwner: boolean }>;
      })
      .then(({ artData: data, isOwner: owner }) => {
        if (cancelled) return;
        setArtData(data);
        setIsOwner(owner);
        setPalette(data.palette ?? "neon");
        setSpeed(data.playbackSpeed ?? 1);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, authLoading, user?.id]);

  const handleGif = async () => {
    if (!artData) return;
    setGifBusy(true);
    try {
      const bytes = await artDataToGifBytes(artData, { palette, speed });
      downloadGif(bytes, `${artData.slug}.gif`);
    } catch (e) {
      setError(e instanceof Error ? e.message : en.artView.gifFailed);
    } finally {
      setGifBusy(false);
    }
  };

  const handleOpenX = () => {
    if (!artData) return;
    openXComposePrefill(
      t("artView.shareTweetText", { title: artData.name, url: window.location.href }),
    );
  };

  if (error && !artData) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center gap-4 py-16 font-mono text-center">
        <p className="text-red-300">{error}</p>
        <div className="flex flex-col gap-2 text-sm">
          <Link to="/gallery" className="btn-neon-primary">
            {en.btn.openGallery}
          </Link>
          <Link to="/" className="btn-neon-ghost">
            {en.link.newArt}
          </Link>
        </div>
      </div>
    );
  }

  if (!artData) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-mono text-neon-cyan">
        <span className="animate-pulse">{authLoading ? en.status.ellipsis : en.status.loading}</span>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-neon-cyan/15 pb-4">
        <div className="min-w-0">
          <h1 className="font-display text-lg text-neon-cyan text-glow-cyan sm:text-xl">{artData.name}</h1>
          <p className="mt-1 font-mono text-xs text-gray-500 sm:text-sm">{t("artView.paletteHint")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <Link
              to={`/art/${artData.slug}/edit`}
              className="btn-neon-secondary border-amber-500/40 text-amber-200 hover:border-amber-400 hover:text-amber-100 hover:shadow-[0_0_12px_rgba(251,191,36,0.2)]"
            >
              {en.btn.edit}
            </Link>
          )}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {PALETTES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPalette(p)}
            className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-all duration-200 ${paletteBtnClass(
              palette === p,
            )}`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-neon-cyan/20 bg-black/40 shadow-[inset_0_0_40px_rgba(34,211,238,0.04)]">
        <AsciiCanvas artData={artData} palette={palette} speed={speed} onSpeedChange={setSpeed} />
      </div>

      <div className="panel-neon mt-8 p-5 font-mono text-sm">
        <h2 className="mb-3 text-base font-bold text-neon-lime">{en.page.shareOnX}</h2>
        <ol className="mb-4 list-inside list-decimal space-y-2 text-xs text-gray-300 sm:text-sm">
          <li>{t("artView.shareStep1")}</li>
          <li>{t("artView.shareStep2")}</li>
          <li>{t("artView.shareStep3")}</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={gifBusy}
            onClick={() => void handleGif()}
            className="btn-neon-primary"
          >
            {gifBusy ? en.status.buildingGif : en.btn.downloadGif}
          </button>
          <button type="button" onClick={handleOpenX} className="btn-neon-secondary border-sky-500/40 text-sky-200">
            {en.btn.openXComposer}
          </button>
        </div>
        <p className="mt-3 text-xs text-gray-500">{t("artView.shareFootnote")}</p>
      </div>

      {error && (
        <p className="mt-4 rounded-lg border border-red-500/30 bg-red-950/30 p-2 text-sm text-red-300">{error}</p>
      )}

      {user ? (
        <InstallCard slug={artData.slug} name={artData.name} />
      ) : (
        <div className="panel-neon mt-6 p-6 text-center font-mono text-sm">
          <p className="mb-4 text-gray-400">{en.artView.signInForScript}</p>
          <div className="flex justify-center">
            <AuthButton />
          </div>
        </div>
      )}
    </div>
  );
}
