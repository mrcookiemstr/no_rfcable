import { joinSpecParts } from "./cableFormat.ts";

export type AttenuationPoint = { freqMHz: number; dB: number };

/** Reserved root key in `cables.json` for catalog-wide metadata (not a cable id). */
export const CATALOG_META_KEY = "_meta";

export type CatalogMeta = {
  attenuation_unit?: string;
  frequency_unit?: string;
  last_verified?: string;
};

export type PowerHandling = {
  /** Manufacturer-quoted peak or max power handling in watts (single value). */
  peakW?: number;
  /** Frequency → max power (W). Many manufacturers spec power as f(freq). */
  peakWAtMHz?: Record<string, number>;
  /** Conditions, caveats, source quote (plain text). */
  note?: string;
};

/** Formats watts for UI (e.g. 16000 → "16 kW"). */
export function formatPeakPowerWatts(w: number): string {
  if (!Number.isFinite(w) || w <= 0) return "";
  if (w >= 1000) {
    const k = w / 1000;
    const rounded =
      Math.abs(k - Math.round(k)) < 1e-6
        ? Math.round(k).toFixed(0)
        : (Math.round(k * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return `${rounded} kW`;
  }
  if (w >= 100) return `${Math.round(w)} W`;
  return `${w} W`;
}

export type Cable = {
  id: string;
  name: string;
  notes: string;
  dataSource?: string;
  attenuationDbPer100m: AttenuationPoint[];
  /** From `manufacturer` in JSON. */
  manufacturer?: string;
  /** From `type` in JSON (e.g. cable series). */
  productType?: string;
  outerDiameterMm?: number | string;
  velocityFactor?: number | string;
  impedanceOhm?: number | string;
  /** Nominal capacitance, conductor to shield (pF/m). */
  capacitancePfM?: number;
  /** Dielectric material code (e.g. "PE", "FPE", "PTFE"). */
  dielectric?: string;
  /** Jacket material code (e.g. "PVC", "LSZH", "FEP", "PE"). */
  jacket?: string;
  /** Minimum screening / shielding attenuation in dB. */
  shieldingDbMin?: number;
  /** Inner conductor diameter (mm). */
  innerConductorMm?: number;
  /** Weight in kg per 100 m of cable. */
  weightKgPer100m?: number;
  /** Operating temperature range in °C as [min, max]. */
  temperatureRangeC?: [number, number];
  /** Optional: from `power_handling` in JSON (datasheet / manufacturer site). */
  powerHandling?: PowerHandling;
};

export type CableMeta = Pick<
  Cable,
  | "id"
  | "name"
  | "notes"
  | "dataSource"
  | "manufacturer"
  | "productType"
  | "outerDiameterMm"
  | "velocityFactor"
  | "impedanceOhm"
  | "capacitancePfM"
  | "dielectric"
  | "jacket"
  | "shieldingDbMin"
  | "innerConductorMm"
  | "weightKgPer100m"
  | "temperatureRangeC"
  | "powerHandling"
>;

export type CurvePoint = {
  lengthM: number;
  lossDb: number;
  pctRemaining: number;
};

/** How the requested frequency relates to tabulated attenuation in the catalog. */
export type FrequencyCatalogTrust = "in-range" | "below" | "above";

export type FrequencyCatalogContext = {
  minMHz: number;
  maxMHz: number;
  trust: FrequencyCatalogTrust;
};

/** Total-loss bucket for “is this cable sensible for this length?” heuristics. */
export type LengthLossTier = "low" | "moderate" | "elevated" | "high";

export function lengthLossTier(lossDb: number): LengthLossTier {
  if (!Number.isFinite(lossDb) || lossDb <= 0) return "low";
  if (lossDb < 1) return "low";
  if (lossDb < 3) return "moderate";
  if (lossDb < 6) return "elevated";
  return "high";
}

export type CalculateResult = {
  cable: CableMeta;
  input: { freqMHz: number; lengthM: number };
  /** Tabulated loss table span vs requested frequency (interpolation vs extrapolation). */
  frequencyCatalog: FrequencyCatalogContext;
  summary: {
    lossDb: number;
    attenuationDbPer100m: number;
    powerRemainingLinear: number;
    powerLostPercent: number;
  };
  curve: CurvePoint[];
};

/** Merged rows for dual-cable Recharts (aligned on `lengthM`). */
export type MergedCurveRow = {
  lengthM: number;
  lossDb: number;
  lossDbCompare: number;
};

export function mergeLossCurvesForChart(
  primary: CalculateResult,
  compare: CalculateResult
): MergedCurveRow[] {
  const byM = new Map(compare.curve.map((p) => [p.lengthM, p.lossDb]));
  return primary.curve.map((p) => {
    const lossDbCompare = byM.get(p.lengthM);
    if (lossDbCompare === undefined) {
      throw new Error("Loss curves are not aligned by length; cannot compare.");
    }
    return {
      lengthM: p.lengthM,
      lossDb: p.lossDb,
      lossDbCompare,
    };
  });
}

export type LossCurveOptions = {
  /** Chart / curve: start length on X-axis (m). Default 0. */
  fromLengthM?: number;
  /** Chart / curve: end length on X-axis (m). Default scales from your entered length. */
  toLengthM?: number;
  points?: number;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function readCatalogMeta(raw: unknown): CatalogMeta | undefined {
  if (!isRecord(raw)) return undefined;
  const out: CatalogMeta = {};
  const au = raw.attenuation_unit;
  const fu = raw.frequency_unit;
  const lv = raw.last_verified;
  if (typeof au === "string" && au.trim()) out.attenuation_unit = au.trim();
  if (typeof fu === "string" && fu.trim()) out.frequency_unit = fu.trim();
  if (typeof lv === "string" && lv.trim()) out.last_verified = lv.trim();
  return Object.keys(out).length ? out : undefined;
}

/** Reads optional `cables.json` root `_meta` object. */
export function parseCatalogMeta(data: unknown): CatalogMeta | undefined {
  if (!isRecord(data)) return undefined;
  return readCatalogMeta(data[CATALOG_META_KEY]);
}

function attenuationMapToPoints(id: string, map: unknown): AttenuationPoint[] {
  if (!isRecord(map)) {
    throw new Error(`Cable "${id}": attenuation must be an object`);
  }

  const pts: AttenuationPoint[] = [];
  for (const [k, v] of Object.entries(map)) {
    const freqMHz = Number.parseFloat(k);
    if (!Number.isFinite(freqMHz)) {
      throw new Error(`Cable "${id}": invalid frequency key "${k}"`);
    }
    if (typeof v !== "number" || !Number.isFinite(v)) {
      throw new Error(`Cable "${id}": attenuation at ${k} must be a number`);
    }
    pts.push({ freqMHz, dB: v });
  }

  if (pts.length < 2) {
    throw new Error(`Cable "${id}": attenuation needs at least two frequencies`);
  }

  const sorted = [...pts].sort((a, b) => a.freqMHz - b.freqMHz);
  for (let j = 1; j < sorted.length; j++) {
    if (sorted[j].freqMHz <= sorted[j - 1].freqMHz) {
      throw new Error(
        `Cable "${id}": attenuation frequencies must be strictly increasing`
      );
    }
  }

  return sorted;
}

function parseNumberOrString(v: unknown): number | string | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) return v.trim();
  return undefined;
}

function parseTrimmedString(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

type CableSpecPick = Pick<
  Cable,
  | "manufacturer"
  | "productType"
  | "outerDiameterMm"
  | "velocityFactor"
  | "impedanceOhm"
  | "capacitancePfM"
  | "dielectric"
  | "jacket"
  | "shieldingDbMin"
  | "innerConductorMm"
  | "weightKgPer100m"
  | "temperatureRangeC"
>;

function parseFiniteNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function parseTemperatureRange(v: unknown): [number, number] | undefined {
  if (!Array.isArray(v) || v.length !== 2) return undefined;
  const lo = parseFiniteNumber(v[0]);
  const hi = parseFiniteNumber(v[1]);
  if (lo === undefined || hi === undefined || lo >= hi) return undefined;
  return [lo, hi];
}

function cableSpecFromRaw(raw: Record<string, unknown>): CableSpecPick {
  const out: CableSpecPick = {};

  const manufacturer = parseTrimmedString(raw.manufacturer);
  if (manufacturer) out.manufacturer = manufacturer;

  const productType = parseTrimmedString(raw.type);
  if (productType) out.productType = productType;

  const ai = raw.additional_info;
  if (!isRecord(ai)) return out;

  const od = parseNumberOrString(ai.ext_diameter_mm ?? ai.ext_diametr_mm);
  if (od !== undefined) out.outerDiameterMm = od;

  const vf = parseNumberOrString(ai.velocity_factor);
  if (vf !== undefined) out.velocityFactor = vf;

  const z = parseNumberOrString(ai.impedance);
  if (z !== undefined) out.impedanceOhm = z;

  const cap = parseFiniteNumber(ai.capacitance_pf_m);
  if (cap !== undefined) out.capacitancePfM = cap;

  const diel = parseTrimmedString(ai.dielectric);
  if (diel) out.dielectric = diel;

  const jck = parseTrimmedString(ai.jacket);
  if (jck) out.jacket = jck;

  const shield = parseFiniteNumber(ai.shielding_db_min);
  if (shield !== undefined) out.shieldingDbMin = shield;

  const inner = parseFiniteNumber(ai.inner_conductor_mm);
  if (inner !== undefined) out.innerConductorMm = inner;

  const weight = parseFiniteNumber(ai.weight_kg_per_100m);
  if (weight !== undefined) out.weightKgPer100m = weight;

  const temp = parseTemperatureRange(ai.temperature_range_c);
  if (temp) out.temperatureRangeC = temp;

  return out;
}

function parsePeakWAtMHz(v: unknown): Record<string, number> | undefined {
  if (!isRecord(v)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, val] of Object.entries(v)) {
    const f = Number.parseFloat(k);
    const w = parseFiniteNumber(val);
    if (Number.isFinite(f) && f > 0 && w !== undefined && w > 0) {
      out[k] = w;
    }
  }
  return Object.keys(out).length ? out : undefined;
}

function parsePowerHandling(
  raw: Record<string, unknown>
): PowerHandling | undefined {
  const ph = raw.power_handling;
  if (!isRecord(ph)) return undefined;
  const out: PowerHandling = {};
  const peak = parseFiniteNumber(ph.peak_w);
  if (peak !== undefined && peak > 0) out.peakW = peak;
  const table = parsePeakWAtMHz(ph.peak_w_at_mhz);
  if (table) out.peakWAtMHz = table;
  const note = parseTrimmedString(ph.note);
  if (note) out.note = note;
  return Object.keys(out).length ? out : undefined;
}

function parseEntry(id: string, raw: Record<string, unknown>): Cable {
  if (!id.trim()) throw new Error("Cable id must be non-empty");
  if (typeof raw.name !== "string" || !raw.name.trim()) {
    throw new Error(`Cable "${id}": name is required`);
  }

  const ds =
    typeof raw.data_source === "string" && raw.data_source.trim()
      ? raw.data_source.trim()
      : undefined;

  const spec = cableSpecFromRaw(raw);
  const powerHandling = parsePowerHandling(raw);

  return {
    id,
    name: raw.name.trim(),
    notes: joinSpecParts(spec),
    dataSource: ds,
    attenuationDbPer100m: attenuationMapToPoints(id, raw.attenuation),
    ...spec,
    ...(powerHandling !== undefined ? { powerHandling } : {}),
  };
}

export function parseCablesConfig(data: unknown): Cable[] {
  if (!isRecord(data)) {
    throw new Error("cables.json must be an object (id → cable)");
  }

  const ids = Object.keys(data).filter((k) => k !== CATALOG_META_KEY);
  if (!ids.length) {
    throw new Error("cables.json must contain at least one cable");
  }

  return ids.map((id) => {
    const raw = data[id];
    if (!isRecord(raw)) {
      throw new Error(`Cable "${id}": value must be an object`);
    }
    return parseEntry(id, raw);
  });
}

export function attenuationDbPer100m(cable: Cable, freqMHz: number): number {
  if (freqMHz <= 0) throw new Error("Frequency must be positive");

  const pts = cable.attenuationDbPer100m;
  const x = (f: number) => Math.sqrt(f);
  const xf = x(freqMHz);

  if (xf <= x(pts[0].freqMHz)) {
    const a = pts[0];
    const b = pts[1];
    const slope = (b.dB - a.dB) / (x(b.freqMHz) - x(a.freqMHz));
    return a.dB + slope * (xf - x(a.freqMHz));
  }
  if (xf >= x(pts[pts.length - 1].freqMHz)) {
    const b = pts[pts.length - 1];
    const a = pts[pts.length - 2];
    const slope = (b.dB - a.dB) / (x(b.freqMHz) - x(a.freqMHz));
    return b.dB + slope * (xf - x(b.freqMHz));
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const xa = x(a.freqMHz);
    const xb = x(b.freqMHz);
    if (xf >= xa && xf <= xb) {
      const t = (xf - xa) / (xb - xa);
      return a.dB + t * (b.dB - a.dB);
    }
  }
  return pts[pts.length - 1].dB;
}

export function lossDb(cable: Cable, freqMHz: number, lengthM: number): number {
  return (attenuationDbPer100m(cable, freqMHz) / 100) * lengthM;
}

function linearPowerFactor(lossDbValue: number): number {
  return 10 ** (-lossDbValue / 10);
}

function curvePointAt(cable: Cable, freqMHz: number, lengthM: number): CurvePoint {
  const db = lossDb(cable, freqMHz, lengthM);
  return {
    lengthM,
    lossDb: Number(db.toFixed(2)),
    pctRemaining: Number((linearPowerFactor(db) * 100).toFixed(3)),
  };
}

type CurvePlan = { lo: number; hi: number; stepM: number };

function planCurveRange(lengthM: number, opts: LossCurveOptions): CurvePlan {
  const fromLen = opts.fromLengthM ?? 0;
  let toLen = opts.toLengthM ?? Math.max(lengthM * 2, lengthM + 50, 100);
  if (toLen <= fromLen) toLen = fromLen + 1;

  const targetPoints = opts.points
    ? Math.min(120, Math.max(16, Math.round(opts.points)))
    : 64;

  const lo = Math.max(0, Math.floor(fromLen));
  const hi = Math.ceil(toLen);
  const span = hi - lo;
  const stepM = span > targetPoints - 1 ? Math.ceil(span / (targetPoints - 1)) : 1;
  return { lo, hi, stepM };
}

function buildLossCurve(
  cable: Cable,
  freqMHz: number,
  plan: CurvePlan
): CurvePoint[] {
  const { lo, hi, stepM } = plan;
  const curve: CurvePoint[] = [];
  for (let lenM = lo; lenM < hi; lenM += stepM) {
    curve.push(curvePointAt(cable, freqMHz, lenM));
  }
  if ((curve[curve.length - 1]?.lengthM ?? -1) < hi) {
    curve.push(curvePointAt(cable, freqMHz, hi));
  }
  return curve;
}

export function pickCableMeta(cable: Cable): CableMeta {
  return {
    id: cable.id,
    name: cable.name,
    notes: cable.notes,
    dataSource: cable.dataSource,
    manufacturer: cable.manufacturer,
    productType: cable.productType,
    outerDiameterMm: cable.outerDiameterMm,
    velocityFactor: cable.velocityFactor,
    impedanceOhm: cable.impedanceOhm,
    powerHandling: cable.powerHandling,
  };
}

function summariseLoss(
  cable: Cable,
  freqMHz: number,
  lengthM: number
): CalculateResult["summary"] {
  const lossAtInput = lossDb(cable, freqMHz, lengthM);
  const powerRemaining = linearPowerFactor(lossAtInput);
  return {
    lossDb: Number(lossAtInput.toFixed(2)),
    attenuationDbPer100m: Number(
      attenuationDbPer100m(cable, freqMHz).toFixed(2)
    ),
    powerRemainingLinear: Number(powerRemaining.toFixed(6)),
    powerLostPercent: Number(((1 - powerRemaining) * 100).toFixed(2)),
  };
}

/** Requested frequency vs min/max MHz in this cable’s attenuation table. */
export function frequencyCatalogContext(
  cable: Cable,
  freqMHz: number
): FrequencyCatalogContext {
  const pts = cable.attenuationDbPer100m;
  const minMHz = pts[0].freqMHz;
  const maxMHz = pts[pts.length - 1].freqMHz;
  let trust: FrequencyCatalogTrust;
  if (freqMHz < minMHz) trust = "below";
  else if (freqMHz > maxMHz) trust = "above";
  else trust = "in-range";
  return { minMHz, maxMHz, trust };
}

export function calculateLoss(
  cable: Cable,
  freqMHz: number,
  lengthM: number,
  curveOpts: LossCurveOptions = {}
): CalculateResult {
  if (freqMHz <= 0 || lengthM < 0) {
    throw new Error("Frequency must be > 0 and length must be >= 0");
  }
  const plan = planCurveRange(lengthM, curveOpts);
  return {
    cable: pickCableMeta(cable),
    input: { freqMHz, lengthM },
    frequencyCatalog: frequencyCatalogContext(cable, freqMHz),
    summary: summariseLoss(cable, freqMHz, lengthM),
    curve: buildLossCurve(cable, freqMHz, plan),
  };
}
