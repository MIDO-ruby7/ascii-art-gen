import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/locales/en.json";
import ja from "@/locales/ja.json";

function detectLanguage(): string {
  if (typeof window === "undefined") return "en";
  const saved = localStorage.getItem("i18nextLng");
  if (saved === "ja" || saved === "en") return saved;
  return window.navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
}

const initial = detectLanguage();
if (typeof document !== "undefined") {
  document.documentElement.lang = initial;
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ja: { translation: ja },
  },
  lng: initial,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (lng) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = lng;
  }
  if (typeof localStorage !== "undefined") {
    localStorage.setItem("i18nextLng", lng);
  }
});

export default i18n;
