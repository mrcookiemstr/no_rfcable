import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Cable } from "./cableLoss.ts";
import {
  attenuationDbPer100m,
  calculateLoss,
  formatPeakPowerWatts,
  lengthLossTier,
  lossDb,
  mergeLossCurvesForChart,
  parseCatalogMeta,
  parseCablesConfig,
  pickCableMeta,
} from "./cableLoss.ts";

const sample: Cable = {
  id: "test-coax",
  name: "Test coax 50 Ω",
  notes: "Fixture",
  attenuationDbPer100m: [
    { freqMHz: 1, dB: 1 },
    { freqMHz: 100, dB: 10 },
  ],
};

const sampleLossier: Cable = {
  id: "lossier",
  name: "Lossier stub",
  notes: "",
  attenuationDbPer100m: [
    { freqMHz: 1, dB: 2 },
    { freqMHz: 100, dB: 20 },
  ],
};

describe("parseCablesConfig", () => {
  it("ignores root _meta and still parses cables", () => {
    const cables = parseCablesConfig({
      _meta: {
        attenuation_unit: "dB/100m",
        frequency_unit: "MHz",
        last_verified: "2026-05-16",
      },
      a: {
        name: "A",
        attenuation: { "10": 2, "100": 5 },
      },
    });
    expect(cables).toHaveLength(1);
    expect(cables[0].id).toBe("a");
  });

  it("parses catalog entries", () => {
    const cables = parseCablesConfig({
      a: {
        name: "A",
        manufacturer: "M",
        type: "T",
        attenuation: { "10": 2, "100": 5 },
        data_source: "https://example.com",
        additional_info: {
          ext_diameter_mm: 5,
          velocity_factor: 0.8,
          impedance: 50,
        },
      },
    });
    expect(cables).toHaveLength(1);
    expect(cables[0].id).toBe("a");
    expect(cables[0].dataSource).toBe("https://example.com");
    expect(cables[0].attenuationDbPer100m.map((p) => p.freqMHz)).toEqual([
      10, 100,
    ]);
    expect(cables[0].notes).toContain("M");
  });

  it("parses optional power_handling.peak_w", () => {
    const cables = parseCablesConfig({
      p: {
        name: "P",
        attenuation: { "10": 2, "100": 5 },
        power_handling: {
          peak_w: 16000,
          note: "Manufacturer peak at STP",
        },
      },
    });
    expect(cables[0].powerHandling?.peakW).toBe(16000);
    expect(cables[0].powerHandling?.note).toContain("STP");
  });

  it("rejects non-object root", () => {
    expect(() => parseCablesConfig([])).toThrow(/must be an object/);
    expect(() => parseCablesConfig(null)).toThrow(/must be an object/);
  });

  it("rejects empty catalog", () => {
    expect(() => parseCablesConfig({})).toThrow(/at least one cable/);
    expect(() => parseCablesConfig({ _meta: {} })).toThrow(
      /at least one cable/
    );
  });

  it("rejects duplicate MHz keys in attenuation map", () => {
    expect(() =>
      parseCablesConfig({
        a: { name: "A", attenuation: { "10": 2, "10.0": 3 } },
      })
    ).toThrow(/strictly increasing/);
  });

  it("loads public/cables.json", () => {
    const cablesJsonPath = resolve(process.cwd(), "public/cables.json");
    const raw = JSON.parse(readFileSync(cablesJsonPath, "utf8"));
    const cables = parseCablesConfig(raw);
    expect(cables.length).toBeGreaterThan(40);
    const meta = parseCatalogMeta(raw);
    expect(meta?.attenuation_unit).toBe("dB/100m");
    expect(meta?.frequency_unit).toBe("MHz");
    expect(meta?.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("parseCatalogMeta", () => {
  it("reads _meta from root", () => {
    expect(
      parseCatalogMeta({
        _meta: {
          attenuation_unit: "dB/100m",
          frequency_unit: "MHz",
          last_verified: "2026-05-16",
        },
      })
    ).toEqual({
      attenuation_unit: "dB/100m",
      frequency_unit: "MHz",
      last_verified: "2026-05-16",
    });
  });

  it("returns undefined when missing or invalid", () => {
    expect(parseCatalogMeta({})).toBeUndefined();
    expect(parseCatalogMeta({ _meta: "no" })).toBeUndefined();
  });
});

describe("attenuationDbPer100m", () => {
  it("interpolates and extrapolates", () => {
    expect(attenuationDbPer100m(sample, 1)).toBe(1);
    expect(attenuationDbPer100m(sample, 100)).toBe(10);
    const mid = attenuationDbPer100m(sample, 25);
    expect(mid).toBeGreaterThan(1);
    expect(mid).toBeLessThan(10);
    expect(attenuationDbPer100m(sample, 400)).toBeGreaterThan(10);
    expect(() => attenuationDbPer100m(sample, 0)).toThrow(/positive/);
  });
});

describe("formatPeakPowerWatts", () => {
  it("formats kW and W", () => {
    expect(formatPeakPowerWatts(16000)).toBe("16 kW");
    expect(formatPeakPowerWatts(850)).toBe("850 W");
  });
});

describe("pickCableMeta", () => {
  it("copies all meta fields and drops attenuation", () => {
    const c = {
      id: "x",
      name: "X",
      notes: "n",
      dataSource: "https://e",
      manufacturer: "M",
      productType: "T",
      outerDiameterMm: 5,
      velocityFactor: 0.8,
      impedanceOhm: 50,
      powerHandling: { peakW: 1000 },
      attenuationDbPer100m: [
        { freqMHz: 1, dB: 1 },
        { freqMHz: 100, dB: 10 },
      ],
    };
    const meta = pickCableMeta(c);
    expect(meta).toEqual({
      id: "x",
      name: "X",
      notes: "n",
      dataSource: "https://e",
      manufacturer: "M",
      productType: "T",
      outerDiameterMm: 5,
      velocityFactor: 0.8,
      impedanceOhm: 50,
      powerHandling: { peakW: 1000 },
    });
    expect("attenuationDbPer100m" in meta).toBe(false);
  });
});

describe("lossDb", () => {
  it("scales with length", () => {
    const f = 50;
    expect(lossDb(sample, f, 0)).toBe(0);
    const ten = lossDb(sample, f, 10);
    expect(lossDb(sample, f, 20)).toBeCloseTo(2 * ten, 10);
  });
});

describe("lengthLossTier", () => {
  it("buckets total loss for run-length hints", () => {
    expect(lengthLossTier(0)).toBe("low");
    expect(lengthLossTier(0.5)).toBe("low");
    expect(lengthLossTier(1)).toBe("moderate");
    expect(lengthLossTier(2.9)).toBe("moderate");
    expect(lengthLossTier(3)).toBe("elevated");
    expect(lengthLossTier(5.9)).toBe("elevated");
    expect(lengthLossTier(6)).toBe("high");
    expect(lengthLossTier(20)).toBe("high");
  });
});

describe("calculateLoss", () => {
  it("returns summary and length sweep curve with integer metres", () => {
    const out = calculateLoss(sample, 144, 30);
    expect(out.cable.id).toBe("test-coax");
    expect(out.summary.lossDb).toBeGreaterThan(0);
    expect(out.curve.length).toBeGreaterThanOrEqual(16);
    expect(out.curve.every((p) => Number.isInteger(p.lengthM))).toBe(true);
    expect(out.curve[0].lengthM).toBe(0);
    expect(out.curve[out.curve.length - 1].lengthM).toBe(100);
    expect(out.curve[Math.floor(out.curve.length / 2)].lossDb).toBeGreaterThan(
      out.curve[2].lossDb
    );
  });

  it("respects max point budget", () => {
    const out = calculateLoss(sample, 10, 5, { points: 500 });
    expect(out.curve.length).toBeLessThanOrEqual(120);
    expect(out.curve.every((p) => Number.isInteger(p.lengthM))).toBe(true);
  });

  it("reports frequency vs catalog attenuation span", () => {
    expect(calculateLoss(sample, 50, 10).frequencyCatalog).toEqual({
      minMHz: 1,
      maxMHz: 100,
      trust: "in-range",
    });
    expect(calculateLoss(sample, 1, 10).frequencyCatalog.trust).toBe(
      "in-range"
    );
    expect(calculateLoss(sample, 100, 10).frequencyCatalog.trust).toBe(
      "in-range"
    );
    expect(calculateLoss(sample, 0.5, 10).frequencyCatalog.trust).toBe(
      "below"
    );
    expect(calculateLoss(sample, 150, 10).frequencyCatalog.trust).toBe("above");
  });

  it("validates inputs", () => {
    expect(() => calculateLoss(sample, 0, 10)).toThrow();
    expect(() => calculateLoss(sample, 10, -1)).toThrow();
  });

  it("merges aligned curves for cable comparison chart", () => {
    const a = calculateLoss(sample, 144, 20);
    const b = calculateLoss(sampleLossier, 144, 20);
    const m = mergeLossCurvesForChart(a, b);
    expect(m.length).toBe(a.curve.length);
    const i = Math.min(5, m.length - 1);
    expect(m[i].lossDb).toBe(a.curve[i].lossDb);
    expect(m[i].lossDbCompare).toBe(b.curve[i].lossDb);
    expect(m[i].lossDbCompare).toBeGreaterThan(m[i].lossDb);
  });
});
