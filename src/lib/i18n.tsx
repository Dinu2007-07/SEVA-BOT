"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import en from "@/messages/en.json";
import ta from "@/messages/ta.json";
import hi from "@/messages/hi.json";

export type Locale = "en" | "ta" | "hi";
export type Messages = typeof en;

const MESSAGES: Record<Locale, Messages> = { en, ta, hi };

export const LOCALE_OPTIONS: Array<{
  code: Locale;
  nativeLabel: string;
  shortLabel: string;
}> = [
  { code: "en", nativeLabel: "English", shortLabel: "EN" },
  { code: "ta", nativeLabel: "தமிழ்", shortLabel: "TA" },
  { code: "hi", nativeLabel: "हिन्दी", shortLabel: "HI" },
];

const STORAGE_KEY = "sevabot_locale";
const LOCALE_EVENT = "sevabot-locale-change";

function isValidLocale(value: string | null): value is Locale {
  return value === "en" || value === "ta" || value === "hi";
}

function subscribeLocale(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(LOCALE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(LOCALE_EVENT, callback);
  };
}

function getLocaleSnapshot(): Locale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isValidLocale(saved) ? saved : "en";
  } catch {
    return "en";
  }
}

function getServerLocaleSnapshot(): Locale {
  return "en";
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Messages;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: en,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getServerLocaleSnapshot
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (next: Locale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(LOCALE_EVENT));
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: MESSAGES[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation() {
  return useContext(I18nContext);
}
