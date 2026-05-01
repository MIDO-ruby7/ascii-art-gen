import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { ArtData, Palette } from "@/lib/types";
import { useAuth } from "@/lib/auth/context";
import { chromeEn as en } from "@/lib/chromeEn";

const API = "/api/v1";

const PALETTES: Palette[] = ["neon", "rainbow", "fire", "matrix", "synthwave"];

function paletteBtnClass(active: boolean) {
  return active
    ? "border-neon-cyan bg-neon-cyan/20 text-neon-cyan shadow-neon-sm"
    : "border-gray-600 bg-gray-900/90 text-gray-400 hover:border-neon-cyan/40 hover:text-gray-200";
}

export default function ArtEdit() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [artData, setArtData] = useState<ArtData | null>(null);
  const [isPublic, setIsPublic] = useState(true);
  const [name, setName] = useState("");
  const [palette, setPalette] = useState<Palette>("neon");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [frameDelayScale, setFrameDelayScale] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!slug || authLoading || !user) return;
    fetch(`${API}/arts/${slug}`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("NOT_FOUND");
        return r.json() as Promise<{ artData: ArtData; isPublic: boolean; isOwner: boolean }>;
      })
      .then(({ artData: d, isPublic: pub, isOwner }) => {
        if (!isOwner) throw new Error("NOT_OWNER");
        setArtData(d);
        setName(d.name);
        setPalette(d.palette ?? "neon");
        setPlaybackSpeed(d.playbackSpeed ?? 1);
        setIsPublic(pub);
      })
      .catch((e) => {
        const msg = e instanceof Error ? e.message : "";
        if (msg === "NOT_FOUND") setError(en.artEdit.notFound);
        else if (msg === "NOT_OWNER") setError(en.artEdit.notOwner);
        else setError(msg || en.artEdit.notFound);
      })
      .finally(() => {});
  }, [slug, user, authLoading]);

  const save = async () => {
    if (!slug) return;
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        isPublic,
        name,
        palette,
        playbackSpeed,
      };
      if (frameDelayScale !== 1) body.frameDelayScale = frameDelayScale;

      const res = await fetch(`${API}/arts/${slug}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
      }
      navigate(`/art/${slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : en.artEdit.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!slug || !confirm(en.artEdit.confirmDelete)) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/arts/${slug}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("DELETE_FAILED");
      navigate("/my-art");
    } catch {
      setError(en.artEdit.deleteFailed);
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-mono text-neon-cyan">
        <span className="animate-pulse">{en.status.ellipsis}</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center font-mono">
        <p className="mb-4 text-gray-400">{t("artEdit.pleaseSignIn")}</p>
        <Link to={`/art/${slug}`} className="btn-neon-primary inline-block">
          {en.link.backToArt}
        </Link>
      </div>
    );
  }

  if (error && !artData) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center font-mono">
        <p className="text-red-300">{error}</p>
        <Link to="/" className="btn-neon-ghost mt-6 inline-block">
          {en.link.home}
        </Link>
      </div>
    );
  }

  if (!artData) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-mono text-neon-cyan">
        <span className="animate-pulse">{en.status.loading}</span>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-5 font-mono">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neon-cyan/15 pb-4">
        <div>
          <h1 className="font-display text-lg text-neon-cyan text-glow-cyan">{en.page.editArt}</h1>
          <Link to={`/art/${slug}`} className="mt-2 inline-block text-xs text-gray-500 hover:text-neon-cyan">
            {en.link.backToViewer}
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-sm text-red-300">{error}</p>
      )}

      <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-300">
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(e) => setIsPublic(e.target.checked)}
          className="h-4 w-4 rounded border-gray-600 bg-black accent-neon-cyan"
        />
        {t("artEdit.visiblePublic")}
      </label>

      <div>
        <label className="mb-1 block text-sm text-neon-lime">{en.artEdit.name}</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-gray-600 bg-black px-3 py-2 text-white outline-none transition-colors focus:border-neon-cyan"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm text-neon-lime">{en.artEdit.palette}</label>
        <div className="flex flex-wrap gap-2">
          {PALETTES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPalette(p)}
              className={`rounded-lg border px-2 py-1 text-xs transition-all duration-200 ${paletteBtnClass(
                palette === p,
              )}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm text-neon-lime">
          {en.artEdit.playbackSpeed(playbackSpeed)}
        </label>
        <input
          type="range"
          min={0.25}
          max={4}
          step={0.25}
          value={playbackSpeed}
          onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
          className="w-full accent-neon-cyan"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm text-neon-lime">
          {en.artEdit.frameDelayScale(frameDelayScale)}{" "}
          <span className="text-gray-500">{t("artEdit.frameDelayScaleHint")}</span>
        </label>
        <input
          type="range"
          min={0.25}
          max={4}
          step={0.25}
          value={frameDelayScale}
          onChange={(e) => setFrameDelayScale(Number(e.target.value))}
          className="w-full accent-neon-cyan"
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="btn-neon-primary flex-1"
        >
          {saving ? en.artEdit.savingBtn : en.btn.saveChanges}
        </button>
        <button type="button" disabled={saving} onClick={() => void remove()} className="btn-neon-danger shrink-0">
          {en.btn.delete}
        </button>
      </div>
    </div>
  );
}
