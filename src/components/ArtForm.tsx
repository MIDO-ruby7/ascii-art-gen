import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { gifToFrames } from "@/lib/gifToFrames";
import { chromeEn as en } from "@/lib/chromeEn";

export interface FormValues {
  subject: string;
  fillWord: string;
  width: number;
  height: number;
  imageFiles: File[];
  frameDelays?: number[];
  invert?: boolean;
  /** When true, save as private (requires login) */
  savePrivate?: boolean;
}

interface Props {
  onSubmit: (values: FormValues) => void;
  loading: boolean;
  /** Show "save as private" when user is signed in */
  canSavePrivate?: boolean;
}

const PRESETS = [
  { id: "low" as const, width: 60, height: 30 },
  { id: "mid" as const, width: 100, height: 50 },
  { id: "high" as const, width: 140, height: 70 },
  { id: "ultra" as const, width: 180, height: 90 },
];

export default function ArtForm({ onSubmit, loading, canSavePrivate }: Props) {
  const { t } = useTranslation();
  const [subject, setSubject] = useState("");
  const [fillWord, setFillWord] = useState("");
  const [preset, setPreset] = useState(1);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [frameDelays, setFrameDelays] = useState<number[] | undefined>(undefined);
  const [invert, setInvert] = useState(false);
  const [savePrivate, setSavePrivate] = useState(false);
  const [gifLoading, setGifLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const applyFiles = (files: File[], delays?: number[]) => {
    setImageFiles(files);
    setPreviews(files.map((f) => URL.createObjectURL(f)));
    setFrameDelays(delays);
  };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Array.from(e.target.files ?? []);
    if (!raw.length) return;
    e.target.value = "";

    if (raw.length === 1 && raw[0].type === "image/gif") {
      setGifLoading(true);
      try {
        const { frames, delays } = await gifToFrames(raw[0]);
        applyFiles(frames, delays);
        return;
      } catch {
        // fall through
      } finally {
        setGifLoading(false);
      }
    }

    applyFiles(raw.slice(0, 8));
  };

  const removeFrame = (idx: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !fillWord.trim() || imageFiles.length === 0) return;
    onSubmit({
      subject: subject.trim(),
      fillWord: fillWord.trim().toUpperCase(),
      width: PRESETS[preset].width,
      height: PRESETS[preset].height,
      imageFiles,
      frameDelays,
      invert,
      savePrivate: canSavePrivate ? savePrivate : false,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="panel-neon space-y-5 p-6 font-mono">
      <div>
        <label className="mb-1 block text-sm text-neon-lime">
          {en.form.subject} <span className="text-gray-500">{t("form.subjectHint")}</span>
        </label>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={t("form.subjectPlaceholder")}
          className="w-full rounded-lg border border-gray-600 bg-black px-3 py-2 text-white placeholder-gray-600 outline-none transition-colors focus:border-neon-cyan"
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm text-neon-lime">
          {en.form.fillWord} <span className="text-gray-500">{t("form.fillWordHint")}</span>
        </label>
        <input
          type="text"
          value={fillWord}
          onChange={(e) => setFillWord(e.target.value.toUpperCase())}
          placeholder={t("form.fillWordPlaceholder")}
          maxLength={12}
          className="w-full rounded-lg border border-gray-600 bg-black px-3 py-2 uppercase text-white placeholder-gray-600 outline-none transition-colors focus:border-neon-cyan"
          required
        />
        <p className="mt-1 text-xs text-gray-600">{t("form.fillWordCounter", { length: fillWord.length })}</p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-sm text-neon-lime">
            {en.form.imagesLabel} <span className="text-gray-500">{t("form.imagesHint")}</span>
          </label>

          {previews.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-2">
              {previews.map((url, i) => (
                <div key={i} className="group relative">
                  <img
                    src={url}
                    alt={t("form.frameAlt", { n: i + 1 })}
                    className="h-20 w-20 rounded-lg border border-gray-600 bg-black object-contain"
                  />
                  <span className="absolute bottom-0 left-0 bg-black/80 px-1 text-xs text-gray-400">
                    F{i + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFrame(i)}
                    className="absolute right-0 top-0 hidden rounded bg-red-900 px-1 text-xs text-white group-hover:block"
                  >
                    ×
                  </button>
                </div>
              ))}
              <div
                onClick={() => fileRef.current?.click()}
                className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-lg border border-dashed border-gray-600 text-2xl text-gray-600 transition-colors hover:border-neon-cyan hover:text-neon-cyan"
              >
                +
              </div>
            </div>
          ) : (
            <div
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer rounded-xl border-2 border-dashed border-gray-600 p-6 text-center transition-colors hover:border-neon-cyan/60 hover:bg-neon-cyan/5"
            >
              <p className="text-sm text-gray-500">{t("form.pickImages")}</p>
              <p className="mt-1 text-xs text-gray-600">{t("form.multiHint")}</p>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFiles}
            className="hidden"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-400">
          <input
            type="checkbox"
            checked={invert}
            onChange={(e) => setInvert(e.target.checked)}
            className="accent-neon-cyan"
          />
          {en.form.invertLabel}{" "}
          <span className="font-normal text-gray-500">{t("form.invertHint")}</span>
        </label>

        {canSavePrivate && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={savePrivate}
              onChange={(e) => setSavePrivate(e.target.checked)}
              className="accent-neon-cyan"
            />
            {en.form.savePrivateLabel}{" "}
            <span className="font-normal text-gray-500">{t("form.savePrivateHint")}</span>
          </label>
        )}
      </div>

      <div>
        <label className="mb-2 block text-sm text-neon-lime">{en.form.canvasSize}</label>
        <div className="flex flex-wrap gap-3">
          {PRESETS.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(i)}
              className={`rounded-lg border px-3 py-1.5 text-xs transition-all duration-200 ${
                preset === i
                  ? "border-neon-cyan bg-neon-cyan/15 text-neon-cyan shadow-neon-sm"
                  : "border-gray-600 bg-gray-900/80 text-gray-400 hover:border-neon-cyan/40"
              }`}
            >
              {t(`form.preset.${p.id}`)}
            </button>
          ))}
        </div>
      </div>

      {gifLoading && (
        <p className="animate-pulse font-mono text-xs text-neon-cyan">{en.status.extractingGif}</p>
      )}

      <button
        type="submit"
        disabled={loading || gifLoading || !subject.trim() || !fillWord.trim() || imageFiles.length === 0}
        className="btn-neon-primary w-full py-3.5 text-base"
      >
        {loading
          ? en.status.generating
          : imageFiles.length > 1
            ? en.btn.generateMulti(imageFiles.length)
            : en.btn.generate}
      </button>
    </form>
  );
}
