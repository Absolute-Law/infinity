import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import enUS from "../locales/en-US/common.json";
import arSA from "../locales/ar-SA/common.json";

const resources = {
  "en-US": { translation: enUS },
  "ar-SA": { translation: arSA },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: "ar-SA",
    lng: "ar-SA",
    supportedLngs: ["en-US", "ar-SA"],
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ["localStorage"],
      lookupLocalStorage: "infinity-locale",
      caches: ["localStorage"],
    },
  });

export function setLocale(locale: string) {
  i18n.changeLanguage(locale);
  localStorage.setItem("infinity-locale", locale);
  const dir = locale === "ar-SA" ? "rtl" : "ltr";
  document.documentElement.dir = dir;
  document.documentElement.lang = locale === "ar-SA" ? "ar" : "en";
}

export function getDirection(): "rtl" | "ltr" {
  return i18n.language === "ar-SA" ? "rtl" : "ltr";
}

export function isRTL(): boolean {
  return i18n.language === "ar-SA";
}

const savedLocale = localStorage.getItem("infinity-locale");
if (savedLocale) {
  setLocale(savedLocale);
} else {
  setLocale("ar-SA");
}

export default i18n;
