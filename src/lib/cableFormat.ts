export type CableSpecFields = {
  manufacturer?: string;
  productType?: string;
  outerDiameterMm?: number | string;
  velocityFactor?: number | string;
  impedanceOhm?: number | string;
};

const DASH = "—";

function fmtNumOrString(
  v: number | string | undefined,
  wrap: (s: string) => string
): string | undefined {
  if (v === undefined) return undefined;
  if (typeof v === "number") {
    return Number.isFinite(v) ? wrap(String(v)) : undefined;
  }
  const s = v.trim();
  return s ? wrap(s) : undefined;
}

function fmtTrimmed(v: string | undefined): string | undefined {
  return v?.trim() || undefined;
}

export function formatManufacturer(c: CableSpecFields): string | undefined {
  return fmtTrimmed(c.manufacturer);
}

export function formatProductType(c: CableSpecFields): string | undefined {
  return fmtTrimmed(c.productType);
}

export function formatDiameter(c: CableSpecFields): string | undefined {
  return fmtNumOrString(c.outerDiameterMm, (s) => `Ø ${s} mm`);
}

export function formatVelocityFactor(c: CableSpecFields): string | undefined {
  return fmtNumOrString(c.velocityFactor, (s) => s);
}

export function formatImpedance(c: CableSpecFields): string | undefined {
  return fmtNumOrString(c.impedanceOhm, (s) => `${s} Ω`);
}

export function withDash(s: string | undefined): string {
  return s ?? DASH;
}

const ORG_SUFFIX_RE =
  /\b(gmbh|ltd\.?|inc\.?|llc|corp\.?|s\.p\.a\.|bv|nv|ag|plc|s\.r\.o\.)\b\.?/gi;

/** Lowercase, unify hyphens/dashes/punctuation for loose brand matching. */
function normalizeBrandBag(s: string): string {
  return s
    .toLowerCase()
    .replace(/[–—\-]/g, " ")
    .replace(/[()[\],.;]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripOrgSuffixes(normalized: string): string {
  return normalized
    .replace(ORG_SUFFIX_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True when the catalog name already carries the manufacturer (e.g. trailing
 * “(SSB Electronic)” plus `manufacturer`: “SSB-Electronic GmbH”) so a second
 * subtitle line would repeat it.
 */
export function manufacturerSubtitleRedundant(
  name: string,
  manufacturer: string
): boolean {
  const n = name.trim();
  const m = manufacturer.trim();
  if (!n || !m) return false;

  const nameBag = normalizeBrandBag(n);
  const mBag = normalizeBrandBag(m);
  const mCore = stripOrgSuffixes(mBag);
  const minLen = 3;
  if (mCore.length >= minLen && nameBag.includes(mCore)) return true;
  if (mBag.length >= minLen && nameBag.includes(mBag)) return true;

  const paren = n.match(/\(([^)]+)\)\s*$/);
  if (paren) {
    const inner = stripOrgSuffixes(normalizeBrandBag(paren[1]));
    const innerCore = inner.length ? inner : normalizeBrandBag(paren[1]);
    if (innerCore.length >= minLen && mCore.length >= minLen) {
      if (innerCore === mCore) return true;
      if (innerCore.includes(mCore) || mCore.includes(innerCore)) return true;
    }
  }
  return false;
}

/** Used for the catalog `notes` summary string. */
export function joinSpecParts(c: CableSpecFields): string {
  const parts = [
    formatManufacturer(c),
    formatProductType(c),
    formatDiameter(c),
    formatVelocityFactor(c),
    formatImpedance(c),
  ].filter((s): s is string => Boolean(s));
  return parts.length ? parts.join(" · ") : DASH;
}
