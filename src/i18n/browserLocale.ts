import type { Locale } from "./messages.ts";

/** ISO 639-1 primary subtag from a BCP 47 tag (e.g. `pl-PL` → `pl`). */
export function primaryLanguageSubtag(tag: string): string {
  const t = tag.trim();
  if (!t) return "";
  const cut = t.search(/[-_]/);
  return (cut === -1 ? t : t.slice(0, cut)).toLowerCase();
}

/** First supported locale matching the browser’s language list, else English. */
export function localeFromNavigatorLanguages(tags: string[]): Locale {
  for (const raw of tags) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const p = primaryLanguageSubtag(raw);
    if (p === "pl") return "pl";
    if (p === "en") return "en";
  }
  return "en";
}

export function readBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const list: string[] = [];
  if (Array.isArray(navigator.languages)) {
    for (const x of navigator.languages) {
      if (typeof x === "string" && x) list.push(x);
    }
  }
  if (navigator.language) list.push(navigator.language);
  return localeFromNavigatorLanguages(list);
}
