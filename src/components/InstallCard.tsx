import { useState } from "react";
import { useTranslation } from "react-i18next";
import { chromeEn as en } from "@/lib/chromeEn";

interface Props {
  slug: string;
  name: string;
  /** Absolute worker/Pages origin for curl (defaults to window.location.origin in browser) */
  workerUrl?: string;
}

export default function InstallCard({
  slug,
  name,
  workerUrl,
}: Props) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const base = workerUrl ?? (typeof window !== "undefined" ? window.location.origin : "");
  const scriptPath = `/api/v1/arts/${slug}/script`;
  const scriptUrl = `${base}${scriptPath}`;
  const aliasName = "neko";

  const cookiePlaceholder = en.install.cookiePlaceholder;
  const curlWithCookiePlaceholder = `mkdir -p ~/.ascii-arts && curl -s -o ~/.ascii-arts/${slug}.js -b "session=${cookiePlaceholder}" "${scriptUrl}"`;

  const moveCmd = `mkdir -p ~/.ascii-arts && mv ~/Downloads/${slug}.js ~/.ascii-arts/`;
  const runCmd = `node ~/.ascii-arts/${slug}.js`;
  const aliasCmd = `echo 'alias ${aliasName}="node ~/.ascii-arts/${slug}.js"' >> ~/.zshrc && source ~/.zshrc`;

  const copy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const CopyBtn = ({ text, id }: { text: string; id: string }) => (
    <button
      type="button"
      onClick={() => void copy(text, id)}
      className="ml-2 shrink-0 rounded-md border border-neon-cyan/30 bg-neon-cyan/10 px-2 py-1 text-xs text-neon-cyan transition-all hover:border-neon-cyan hover:bg-neon-cyan/20"
    >
      {copied === id ? en.btn.copied : en.btn.copy}
    </button>
  );

  const saveScriptViaBrowser = async () => {
    setSaveError(null);
    setSaving(true);
    try {
      const res = await fetch(scriptPath, { credentials: "include" });
      const text = await res.text();
      if (!res.ok) {
        setSaveError(
          res.status === 401 ? t("install.errSession") : t("install.errSaveHttp", { status: res.status }),
        );
        return;
      }
      const trimmed = text.trimStart();
      if (trimmed.startsWith("{") && trimmed.includes('"error"')) {
        setSaveError(t("install.errJson"));
        return;
      }

      const blob = new Blob([text], { type: "application/javascript;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}.js`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : t("install.errSaveGeneric"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="panel-neon mt-8 p-5 font-mono text-sm">
      <h3 className="mb-4 text-base font-bold text-neon-lime">
        Install <span className="text-white">{name}</span> in your terminal
      </h3>

      <div className="space-y-4">
        <div>
          <p className="mb-1 text-xs text-gray-400">
            {t("install.step1a")}{" "}
            <strong className="text-gray-300">{t("install.step1b")}</strong>
            {t("install.step1c")}
          </p>
          <p className="mb-2 text-xs text-amber-600/90">
            {t("install.curlHint1")}
            <code className="text-amber-500">curl</code>
            {t("install.curlHint2")}
            <code className="text-amber-500">401</code>
            {t("install.curlHint3")}
          </p>
          {saveError && <p className="mb-2 text-xs text-red-400">{saveError}</p>}
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveScriptViaBrowser()}
            className="btn-neon-primary"
          >
            {saving ? en.status.saving : en.btn.saveScript(`${slug}.js`)}
          </button>
        </div>

        <div>
          <p className="mb-1 text-xs text-gray-400">
            {t("install.step2a")} <code className="text-gray-300">{slug}.js</code> {t("install.step2b")}{" "}
            <code className="text-gray-300">~/.ascii-arts/</code>
            {t("install.step2c")}
          </p>
          <div className="flex items-center rounded-lg border border-neon-cyan/15 bg-black/50 px-3 py-2">
            <code className="flex-1 break-all text-neon-lime">{moveCmd}</code>
            <CopyBtn text={moveCmd} id="move" />
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs text-gray-400">{t("install.step3")}</p>
          <div className="flex items-center rounded-lg border border-neon-cyan/15 bg-black/50 px-3 py-2">
            <code className="flex-1 text-neon-lime">{runCmd}</code>
            <CopyBtn text={runCmd} id="run" />
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs text-gray-400">
            {t("install.step4a")} <strong className="text-gray-300">{t("install.step4alias")}</strong>
            {t("install.step4b")} <code className="text-gray-300">{aliasName}</code>
            {t("install.step4c")} <code className="text-gray-300">node ~/.ascii-arts/…</code>
            {t("install.step4d")} <code className="text-gray-300">{slug}.js</code>
            {t("install.step4e")}
          </p>
          <div className="flex items-center rounded-lg border border-neon-cyan/15 bg-black/50 px-3 py-2">
            <code className="flex-1 break-all text-neon-lime">{aliasCmd}</code>
            <CopyBtn text={aliasCmd} id="alias" />
          </div>
          <p className="mt-1 text-xs text-gray-500">
            <code className="text-yellow-400">{aliasName}</code>
            {t("install.aliasFootnoteA")}
            <code className="text-gray-500">source ~/.zshrc</code>
            {t("install.aliasFootnoteB")}
            <code className="text-yellow-400">{aliasName}</code>
            {t("install.aliasFootnoteC")}
          </p>
        </div>

        <div className="border-t border-neon-cyan/15 pt-4">
          <p className="mb-2 text-xs text-gray-500">
            {t("install.advanced")} <code className="text-gray-400">session</code>
            {t("install.advanced2")} <code className="text-gray-400">session=…</code>
            {t("install.advanced3")}
          </p>
          <div className="flex items-center rounded-lg border border-neon-cyan/15 bg-black/50 px-3 py-2">
            <code className="flex-1 break-all text-xs text-neon-lime">{curlWithCookiePlaceholder}</code>
            <CopyBtn text={curlWithCookiePlaceholder} id="curl" />
          </div>
        </div>
      </div>
    </div>
  );
}
