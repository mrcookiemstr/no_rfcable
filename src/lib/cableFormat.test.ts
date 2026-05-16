import { describe, expect, it } from "vitest";
import {
  formatDiameter,
  formatImpedance,
  formatManufacturer,
  formatProductType,
  formatVelocityFactor,
  joinSpecParts,
  manufacturerSubtitleRedundant,
  withDash,
} from "./cableFormat.ts";

describe("formatManufacturer / formatProductType", () => {
  it("trims and returns undefined when empty", () => {
    expect(formatManufacturer({ manufacturer: "  Belden  " })).toBe("Belden");
    expect(formatManufacturer({ manufacturer: "   " })).toBeUndefined();
    expect(formatManufacturer({})).toBeUndefined();
    expect(formatProductType({ productType: "RG-58" })).toBe("RG-58");
  });
});

describe("formatDiameter", () => {
  it("formats numbers and strings, drops invalid", () => {
    expect(formatDiameter({ outerDiameterMm: 10.3 })).toBe("Ø 10.3 mm");
    expect(formatDiameter({ outerDiameterMm: " 5.0 " })).toBe("Ø 5.0 mm");
    expect(formatDiameter({ outerDiameterMm: "" })).toBeUndefined();
    expect(formatDiameter({ outerDiameterMm: NaN })).toBeUndefined();
    expect(formatDiameter({})).toBeUndefined();
  });
});

describe("formatImpedance", () => {
  it("appends Ω", () => {
    expect(formatImpedance({ impedanceOhm: 50 })).toBe("50 Ω");
    expect(formatImpedance({ impedanceOhm: "75" })).toBe("75 Ω");
    expect(formatImpedance({})).toBeUndefined();
  });
});

describe("formatVelocityFactor", () => {
  it("returns plain number string", () => {
    expect(formatVelocityFactor({ velocityFactor: 0.83 })).toBe("0.83");
    expect(formatVelocityFactor({ velocityFactor: "" })).toBeUndefined();
  });
});

describe("withDash", () => {
  it("falls back to em dash", () => {
    expect(withDash("x")).toBe("x");
    expect(withDash(undefined)).toBe("—");
  });
});

describe("manufacturerSubtitleRedundant", () => {
  it("hides subtitle when name already states the brand", () => {
    expect(
      manufacturerSubtitleRedundant(
        "Aircom Premium (SSB Electronic)",
        "SSB-Electronic GmbH"
      )
    ).toBe(true);
    expect(
      manufacturerSubtitleRedundant("Ecoflex 15 Plus (SSB Electronic)", "SSB-Electronic GmbH")
    ).toBe(true);
  });

  it("keeps subtitle when manufacturer adds info not in the name", () => {
    expect(manufacturerSubtitleRedundant("4D-FB", "ELESUN")).toBe(false);
    expect(
      manufacturerSubtitleRedundant("DMR-400", "Times Microwave Systems")
    ).toBe(false);
  });
});

describe("joinSpecParts", () => {
  it("joins all available parts with separator and falls back to dash", () => {
    expect(
      joinSpecParts({
        manufacturer: "Belden",
        productType: "RG-8X",
        outerDiameterMm: 6.15,
        velocityFactor: 0.82,
        impedanceOhm: 50,
      })
    ).toBe("Belden · RG-8X · Ø 6.15 mm · 0.82 · 50 Ω");
    expect(joinSpecParts({})).toBe("—");
    expect(joinSpecParts({ manufacturer: "Andrew" })).toBe("Andrew");
  });
});
