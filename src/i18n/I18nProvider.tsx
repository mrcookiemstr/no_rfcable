import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { formatMessage, type Locale, type MessageKey } from "./messages.ts";
import { readBrowserLocale } from "./browserLocale.ts";

const STORAGE_KEY = "no_rfcable.locale";

/** For tests: pin locale with `localStorage.setItem(LOCALE_STORAGE_KEY, "en")`. */
export const LOCALE_STORAGE_KEY = STORAGE_KEY;

function readInitialLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "pl") return stored;
  } catch {
    /* private mode */
  }
  return readBrowserLocale();
}

export type TFn = (
  key: MessageKey,
  vars?: Record<string, string | number>
) => string;

type Ctx = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: TFn;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "pl" ? "pl" : "en";
  }, [locale]);

  const t = useCallback<TFn>(
    (key, vars) => formatMessage(locale, key, vars),
    [locale]
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
