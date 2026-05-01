import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ArtForm from "@/components/ArtForm";
import type { FormValues } from "@/components/ArtForm";
import { useAuth } from "@/lib/auth/context";
import { imageToShadeGrid } from "@/lib/imageToShadeGrid";
import { charGridsToArtData } from "@/lib/gridToArt";
import { chromeEn as en } from "@/lib/chromeEn";

const API = "/api/v1";

export default function Home() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleSubmit = async (values: FormValues) => {
    setLoading(true);
    setError(null);
    try {
      const charGrids: string[][][] = [];
      for (let i = 0; i < values.imageFiles.length; i++) {
        setProgress(en.status.processingFrame(i + 1, values.imageFiles.length));
        const grid = await imageToShadeGrid(
          values.imageFiles[i],
          values.width,
          values.height,
          values.invert ?? false,
        );
        charGrids.push(grid);
      }

      setProgress(en.status.saving);
      const artData = charGridsToArtData(charGrids, values.fillWord, values.subject, values.frameDelays);

      const res = await fetch(`${API}/arts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...artData,
          isPublic: !values.savePrivate,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { error?: string }).error ?? `HTTP ${res.status}`);
      }
      navigate(`/art/${artData.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : en.home.unknownError);
    } finally {
      setLoading(false);
      setProgress("");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center">
      <div className="mb-10 w-full text-center sm:text-left">
        <h1 className="font-display text-xl leading-snug text-neon-cyan text-glow-cyan sm:text-2xl">
          {t("home.title")}
        </h1>
        <p className="mt-3 font-mono text-sm text-gray-400">{t("home.subtitle")}</p>
      </div>

      <div className="w-full">
        <ArtForm onSubmit={handleSubmit} loading={loading} canSavePrivate={!!user} />

        {loading && progress && (
          <p className="mt-4 animate-pulse font-mono text-sm text-neon-cyan">{progress}</p>
        )}
        {error && (
          <p
            className="mt-4 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 font-mono text-sm text-red-300 shadow-[0_0_12px_rgba(248,113,113,0.15)]"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
