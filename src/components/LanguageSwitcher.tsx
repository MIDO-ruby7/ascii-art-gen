import { useTranslation } from "react-i18next";
import { chromeEn as en } from "@/lib/chromeEn";

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isJa = i18n.language.startsWith("ja");
  const isEn = i18n.language.startsWith("en");

  const pick = (lng: "en" | "ja") => {
    void i18n.changeLanguage(lng);
  };

  return (
    <div
      className="flex items-center gap-0.5 font-mono text-[10px] sm:text-xs"
      role="group"
      aria-label={en.lang.aria}
    >
      <button
        type="button"
        onClick={() => pick("en")}
        className={`rounded px-1.5 py-0.5 transition-colors ${
          isEn ? "text-neon-cyan" : "text-gray-500 hover:text-gray-300"
        }`}
        aria-pressed={isEn}
      >
        EN
      </button>
      <span className="text-gray-600" aria-hidden>
        |
      </span>
      <button
        type="button"
        onClick={() => pick("ja")}
        className={`rounded px-1.5 py-0.5 transition-colors ${
          isJa ? "text-neon-cyan" : "text-gray-500 hover:text-gray-300"
        }`}
        aria-pressed={isJa}
      >
        JA
      </button>
    </div>
  );
}
