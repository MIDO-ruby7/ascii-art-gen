import { useState } from "react";
import { Link } from "react-router-dom";
import type { AIConfig } from "@/lib/types";
import { PROVIDER_MODELS } from "@/lib/types";
import { chromeEn as en } from "@/lib/chromeEn";

const API = "/api/v1";

export default function Admin() {
  const [config, setConfig] = useState<AIConfig>({
    provider: "anthropic",
    model: "claude-sonnet-4-6",
  });
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState<"saved" | "error" | null>(null);
  const [loading, setLoading] = useState(false);

  const authHeader = `Basic ${btoa(`:${password}`)}`;

  const load = async () => {
    setLoginError(null);
    const res = await fetch(`${API}/admin/config`, {
      headers: { Authorization: authHeader },
    });
    if (res.status === 401) {
      setAuthed(false);
      setLoginError(en.admin.wrongPassword);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as AIConfig;
      setConfig(data);
      setAuthed(true);
    }
  };

  const save = async () => {
    setLoading(true);
    setSaveBanner(null);
    const res = await fetch(`${API}/admin/config`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader,
      },
      body: JSON.stringify(config),
    });
    setSaveBanner(res.ok ? "saved" : "error");
    setLoading(false);
  };

  if (!authed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black p-6 font-mono text-white">
        <h1 className="mb-6 text-xl font-bold text-green-400">{en.page.adminLogin}</h1>
        <div className="w-full max-w-sm space-y-4">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={en.admin.passwordPlaceholder}
            onKeyDown={(e) => e.key === "Enter" && void load()}
            className="w-full rounded border border-gray-700 bg-black px-3 py-2 text-white focus:border-green-500 focus:outline-none"
          />
          {loginError && <p className="text-sm text-red-400">{loginError}</p>}
          <button
            type="button"
            onClick={() => void load()}
            className="w-full rounded bg-green-700 py-2 font-bold text-white hover:bg-green-600"
          >
            {en.btn.login}
          </button>
        </div>
        <Link to="/" className="mt-6 text-sm text-gray-600 hover:text-gray-400">
          {en.link.back}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-black p-6 font-mono text-white">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-bold text-green-400">{en.page.adminConfig}</h1>
          <Link to="/" className="text-sm text-gray-500 hover:text-green-400">
            {en.link.back}
          </Link>
        </div>

        <div className="space-y-5 rounded-lg border border-gray-700 bg-gray-900 p-6">
          <div>
            <label className="mb-2 block text-sm text-green-400">{en.admin.provider}</label>
            <div className="flex gap-3">
              {(["anthropic", "openai"] as AIConfig["provider"][]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    const models = PROVIDER_MODELS[p];
                    setConfig({ provider: p, model: models[0] });
                  }}
                  className={`rounded border px-4 py-2 text-sm transition-colors ${
                    config.provider === p
                      ? "border-green-500 bg-green-900 text-green-300"
                      : "border-gray-700 bg-black text-gray-400 hover:border-gray-500"
                  }`}
                >
                  {p === "anthropic" ? en.admin.anthropic : en.admin.openai}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm text-green-400">{en.admin.model}</label>
            <select
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="w-full rounded border border-gray-700 bg-black px-3 py-2 text-white focus:border-green-500 focus:outline-none"
            >
              {PROVIDER_MODELS[config.provider].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {saveBanner === "saved" && <p className="text-sm text-green-400">{en.admin.saved}</p>}
          {saveBanner === "error" && <p className="text-sm text-red-400">{en.admin.saveError}</p>}

          <button
            type="button"
            onClick={() => void save()}
            disabled={loading}
            className="w-full rounded bg-green-700 py-2 font-bold text-white transition-colors hover:bg-green-600 disabled:bg-gray-800"
          >
            {loading ? en.admin.saving : en.btn.save}
          </button>
        </div>
      </div>
    </div>
  );
}
