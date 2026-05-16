import { describe, expect, it } from "vitest";
import {
  localeFromNavigatorLanguages,
  primaryLanguageSubtag,
} from "./browserLocale.ts";

describe("primaryLanguageSubtag", () => {
  it("reads ISO 639-1 from BCP 47 tags", () => {
    expect(primaryLanguageSubtag("pl-PL")).toBe("pl");
    expect(primaryLanguageSubtag("en-US")).toBe("en");
    expect(primaryLanguageSubtag("  de_AT  ")).toBe("de");
  });
});

describe("localeFromNavigatorLanguages", () => {
  it("respects browser preference order", () => {
    expect(localeFromNavigatorLanguages(["pl", "en"])).toBe("pl");
    expect(localeFromNavigatorLanguages(["de", "pl"])).toBe("pl");
    expect(localeFromNavigatorLanguages(["de", "en-US"])).toBe("en");
  });

  it("defaults to English when unsupported", () => {
    expect(localeFromNavigatorLanguages(["de", "fr"])).toBe("en");
    expect(localeFromNavigatorLanguages([])).toBe("en");
  });
});
