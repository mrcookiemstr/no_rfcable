#!/usr/bin/env python3
"""
Parse per-cable .txt files in scripts/.text-cache and emit one JSON patch per
cable into scripts/.patches/<cable_id>.json.

The parser is format-aware and handles three attenuation-table layouts:
  * BELDEN/ANDREW: "<freq> MHz   <db> dB/100m" rows
  * MESSI:         "<freq> MHz   <db100m>   <db100ft>" rows
  * SATEC:         "Częstotliwość (MHz)  10 50 100 ..." / "Tłumienie (dB/100m)  4.2 ..."

Patch shape per cable (only new/differing fields):
  additional_info: {capacitance_pf_m, inner_conductor_mm, dielectric, jacket,
                    temperature_range_c, shielding_db_min, weight_kg_per_100m,
                    <field>_check: {current, pdf}}
  attenuation_extra: {mhz_str: db}
  attenuation_diff:  {mhz_str: {current, pdf}}
  power_handling:    {peak_w_at_mhz: {mhz_str: w}, peak_w: int}
"""

from __future__ import annotations
import json
import re
import sys
import urllib.parse
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CABLES_JSON = ROOT / "public" / "cables.json"
TEXT_CACHE = ROOT / "scripts" / ".text-cache"
PATCHES = ROOT / "scripts" / ".patches"

NUM = r"\d+(?:[.,]\d+)?"


def safe_filename(cable_id: str) -> str:
    return urllib.parse.quote(cable_id, safe="")


def to_float(s: str | None) -> float | None:
    if s is None:
        return None
    try:
        return float(s.strip().replace(",", "."))
    except (ValueError, AttributeError):
        return None


def to_int(s: str | None) -> int | None:
    f = to_float(s)
    return int(f) if f is not None and f == int(f) else None


def fkey(f: float) -> str:
    return str(int(f)) if f == int(f) else str(f)


# ---------------- attenuation table parsers --------------------------------

# "100 MHz   4 dB/100m"  (Belden / Andrew / SSB style)
ATTEN_BELDEN = re.compile(
    rf"({NUM})\s*MHz\s+({NUM})\s*dB[/\s]*100\s*m", re.IGNORECASE
)

# "1,8 MHz   1,1   0,3" (Messi style: 3 columns)
ATTEN_MESSI = re.compile(
    rf"({NUM})\s*MHz\s+({NUM})\s+({NUM})\b"
)

# "1 MHz   0.332" (Andrew/Commscope style: 2 columns no unit)
# This regex must be applied carefully — only inside an "Attenuation" block.
ATTEN_TWOCOL = re.compile(rf"({NUM})\s*MHz\s+({NUM})(?:\s|$)")


def parse_belden_attenuation(text: str) -> dict[str, float]:
    out: dict[str, float] = {}
    for m in ATTEN_BELDEN.finditer(text):
        f = to_float(m.group(1))
        db = to_float(m.group(2))
        if f and db and f > 0 and db > 0:
            out[fkey(f)] = db
    return out


def parse_messi_attenuation(text: str) -> dict[str, float]:
    out: dict[str, float] = {}
    # find the "FREQUENCY dB/100m dB/100ft" block; parse from there until POWER/end
    m = re.search(r"FREQUENCY\s+dB/100\s*m\s+dB/100\s*ft", text, re.IGNORECASE)
    if not m:
        return out
    tail = text[m.end():m.end() + 4000]
    # stop at next "POWER" or "ELECTRICAL DATA" header
    stop = re.search(r"(POWER\s+HANDLING|ELECTRICAL\s+DATA|FREQUENCY\s+SUGGEST|WHY\s+CHOOSE)", tail, re.IGNORECASE)
    if stop:
        tail = tail[:stop.start()]
    for line in tail.splitlines():
        m2 = ATTEN_MESSI.search(line)
        if not m2:
            continue
        f = to_float(m2.group(1))
        db100m = to_float(m2.group(2))
        db100ft = to_float(m2.group(3))
        # sanity: dB/100ft ~= dB/100m / 3.28; allow 25% tolerance
        if f and db100m and db100ft and f > 0 and db100m > 0:
            expected_ft = db100m / 3.28084
            if expected_ft == 0 or abs(db100ft - expected_ft) / expected_ft < 0.30:
                out[fkey(f)] = db100m
    return out


def parse_satec_attenuation(text: str) -> dict[str, float]:
    """Match the SATEC two-row table:
        Częstotliwość ( MHz )  10  50  100 ...
        Tłumienie ( dB/100m )  4,2 10,5 ...
    Skip the "100" inside "dB/100m" by reading numbers AFTER the closing ')'.
    """
    out: dict[str, float] = {}
    line_f = re.search(r"Częstotliwość[^\n]*", text)
    line_d = re.search(r"Tłumienie[^\n]*", text)
    if not line_f or not line_d:
        return out

    def numbers_after_paren(line: str) -> list[str]:
        # take everything after the LAST closing paren on the line, then extract numbers
        idx = line.rfind(")")
        return re.findall(NUM, line[idx + 1:]) if idx != -1 else re.findall(NUM, line)

    freqs = numbers_after_paren(line_f.group(0))
    dbs = numbers_after_paren(line_d.group(0))
    for fs, ds in zip(freqs, dbs):
        f = to_float(fs)
        db = to_float(ds)
        if f and db and f > 0 and db > 0:
            out[fkey(f)] = db
    return out


def parse_andrew_attenuation(text: str) -> dict[str, float]:
    """Andrew table: 'Frequency (MHz) Attenuation (dB/100 m)' header + columns."""
    out: dict[str, float] = {}
    m = re.search(
        r"Frequency\s*\(MHz\)\s*Attenuation\s*\(dB/100\s*m\)([\s\S]{0,3000})",
        text, re.IGNORECASE,
    )
    if not m:
        return out
    block = m.group(1)
    # stop at next heading or VSWR / "Average Power"
    stop = re.search(r"(VSWR|Mechanical|Environmental|^[A-Z][a-z]+\s+Notes)", block, re.MULTILINE)
    if stop:
        block = block[:stop.start()]
    for line in block.splitlines():
        m2 = ATTEN_TWOCOL.search(line.strip())
        if not m2:
            continue
        f = to_float(m2.group(1))
        db = to_float(m2.group(2))
        # Sanity: f in [0.1, 20000], db in [0.05, 200]
        if f and db and 0.1 <= f <= 20000 and 0.05 <= db <= 200:
            out[fkey(f)] = db
    return out


def parse_attenuation_table(text: str) -> dict[str, float]:
    """Try all formats; merge results."""
    merged: dict[str, float] = {}
    for fn in (parse_belden_attenuation, parse_messi_attenuation,
               parse_satec_attenuation, parse_andrew_attenuation):
        for k, v in fn(text).items():
            # On conflict prefer lower (more conservative); typical mfr quotes "max" sometimes
            if k not in merged or v < merged[k]:
                merged[k] = v
    return merged


# ---------------- other field parsers --------------------------------------

CAPACITANCE_PFM = re.compile(rf"({NUM})\s*pF\s*/\s*m\b", re.IGNORECASE)
IMPEDANCE = re.compile(r"(?<!\d)(50|75)\s*(?:Ω|Ohm|ohm)\b")
# Material hints — applied within a small window around a section label so we
# don't match the compliance footer that mentions every material under the sun.
DIEL_HINTS = [
    (re.compile(r"polyethylene\s*\(?\s*foam\s*\)?|foam\s+pol|foamed\s+polyethylene", re.I), "FPE"),
    (re.compile(r"gas[- ]injected\s+(?:foam\s+)?(?:pe|polyethylene)", re.I), "FPE"),
    (re.compile(r"\bptfe\b|\bteflon\b", re.I), "PTFE"),
    (re.compile(r"solid\s+polyethylene|\bsolid\s+PE\b|litego\s+polietylenu|litego\s+PE", re.I), "PE"),
    (re.compile(r"\bPE-HD\b", re.I), "PE"),
    (re.compile(r"\bpolyethylene\b", re.I), "PE"),
]
JACKET_HINTS = [
    (re.compile(r"\bLSZH\b|low\s+smoke\s+zero\s+halogen", re.I), "LSZH"),
    (re.compile(r"\bFEP\b", re.I), "FEP"),
    (re.compile(r"\bFRNC\b|flame\s+retardant\s+non\s+corrosive", re.I), "FRNC"),
    (re.compile(r"\bPUR\b|polyurethane", re.I), "PUR"),
    (re.compile(r"\bPVC\b", re.I), "PVC"),
    (re.compile(r"polyethylene\s+jacket|\bPE\s+jacket", re.I), "PE"),
]

# Spaced variant for Messi PDFs that render header letters with spaces (e.g. "J A C K E T :")
def _label_positions(text: str, label_words: list[str]) -> list[int]:
    positions: list[int] = []
    for word in label_words:
        # exact match
        for m in re.finditer(rf"\b{re.escape(word)}\b", text, re.IGNORECASE):
            positions.append(m.start())
        # spaced variant (e.g. "J A C K E T")
        spaced = r"\s+".join(re.escape(c) for c in word)
        for m in re.finditer(spaced, text):
            positions.append(m.start())
    return sorted(positions)


def detect_material(text: str, label_words: list[str], hints: list[tuple[re.Pattern, str]],
                    window: int = 250) -> str | None:
    """Look for material hints within `window` chars of any section label."""
    for pos in _label_positions(text, label_words):
        snippet = text[pos: pos + window]
        for rx, label in hints:
            if rx.search(snippet):
                return label
    return None
TEMP_RANGE = re.compile(r"(-\d{1,3})\s*°?\s*[CF].{0,10}?(?:to|do|/|–|—)\s*\+?(\d{1,3})\s*°?\s*[CF]", re.IGNORECASE)
INNER_OD = re.compile(rf"Inner\s+Conductor(?:\s+OD)?[^.\n]*?({NUM})\s*mm", re.IGNORECASE)
WEIGHT_KG_KM = re.compile(rf"(?:Weight|Waga|Masa[^.\n]*?\(kg/km\))[^.\n]*?({NUM})\s*(?:kg/km|kg/100m)", re.IGNORECASE)
SHIELDING = re.compile(rf"(?:Screening|Shield(?:ing)?)\s+(?:Attenuation|Efficiency)[^.\n]{{0,80}}?(?:>\s*)?(\d{{2,3}})\s*dB", re.IGNORECASE)
SCREENING_PL = re.compile(rf"Skuteczność\s+ekranowania[^.\n]{{0,80}}?(?:>\s*)?(\d{{2,3}})\s*dB", re.IGNORECASE)

# Velocity factor / propagation
VF_PCT = re.compile(rf"Velocity(?:\s+(?:factor|ratio|of\s+Prop\w*))?[^.\n]{{0,40}}?({NUM})\s*%", re.IGNORECASE)
VF_PL = re.compile(rf"Współczynnik\s+skróc\w*[^.\n]{{0,40}}?({NUM})", re.IGNORECASE)

# OD - look for jacket-specific labels first
OD_JACKET = re.compile(
    rf"(?:Diameter\s+Over\s+Jacket|Outer\s+Jacket[^.\n]{{0,40}}?Nom\.?\s*Diameter|Średnica\s+zewnętrzna[^.\n]*?:?\s*)({NUM})\s*mm",
    re.IGNORECASE,
)

# Peak / average power
PEAK_W_K = re.compile(rf"(?:Peak\s+Power|Maximum\s+peak\s+power|Max\s+Power|Average\s+Power)[^.\n]{{0,60}}?({NUM})\s*kW", re.IGNORECASE)
PEAK_W_LIT = re.compile(rf"(?:Peak\s+Power|Maximum\s+peak\s+power|Max\s+Power|Average\s+Power)[^.\n]{{0,60}}?(\d{{3,6}})\s*W(?!\w)", re.IGNORECASE)
POWER_LINE = re.compile(rf"({NUM})\s*MHz\s+(\d{{2,5}})\s*W(?!\w)")


def parse_power_table(text: str) -> tuple[dict[str, float], int | None]:
    table: dict[str, float] = {}
    for m in POWER_LINE.finditer(text):
        f = to_float(m.group(1))
        w = to_float(m.group(2))
        if f and w and f > 0 and w >= 30:
            k = fkey(f)
            if k not in table or w > table[k]:
                table[k] = w
    peak = None
    m = PEAK_W_K.search(text)
    if m:
        v = to_float(m.group(1))
        if v:
            peak = int(v * 1000)
    if peak is None:
        m = PEAK_W_LIT.search(text)
        if m:
            v = to_float(m.group(1))
            if v and v >= 100:
                peak = int(v)
    return table, peak


def parse_one(text: str) -> dict[str, Any]:
    out: dict[str, Any] = {"additional_info": {}, "power_handling": {}, "attenuation_table": {}}
    ai = out["additional_info"]

    # capacitance — first sane match in text
    for m in CAPACITANCE_PFM.finditer(text):
        v = to_float(m.group(1))
        if v and 20 <= v <= 200:
            ai["capacitance_pf_m"] = v
            break

    # impedance (cross-check)
    m = IMPEDANCE.search(text)
    if m:
        ai["impedance_observed"] = int(m.group(1))

    # OD (jacket-specific)
    m = OD_JACKET.search(text)
    if m:
        v = to_float(m.group(1))
        if v and 1 <= v <= 35:
            ai["ext_diameter_mm_observed"] = v

    # VF
    vf = None
    m = VF_PCT.search(text)
    if m:
        v = to_float(m.group(1))
        if v and 30 <= v <= 100:
            vf = round(v / 100, 3)
    if vf is None:
        m = VF_PL.search(text)
        if m:
            v = to_float(m.group(1))
            if v and 30 <= v <= 100:
                vf = round(v / 100, 3)
    if vf is not None:
        ai["velocity_factor_observed"] = vf

    # dielectric / jacket — only near section labels (avoids compliance-footer false positives)
    diel = detect_material(text, ["DIELECTRIC", "Dielectric", "Dielektryk",
                                  "Insulation", "Diameter Over Dielectric"], DIEL_HINTS)
    if diel:
        ai["dielectric"] = diel
    jck = detect_material(text, ["JACKET", "Jacket", "Outer Jacket",
                                 "Powłoka zewnętrzna", "Jacket Material"], JACKET_HINTS)
    if jck:
        ai["jacket"] = jck

    # temperature
    m = TEMP_RANGE.search(text)
    if m:
        lo, hi = to_int(m.group(1)), to_int(m.group(2))
        if lo is not None and hi is not None and lo < 0 < hi and hi <= 200:
            ai["temperature_range_c"] = [lo, hi]

    # inner conductor
    m = INNER_OD.search(text)
    if m:
        v = to_float(m.group(1))
        if v and 0.1 <= v <= 10:
            ai["inner_conductor_mm"] = v

    # weight (kg/km → divide by 10)
    m = WEIGHT_KG_KM.search(text)
    if m:
        v = to_float(m.group(1))
        if v and 1 <= v <= 2000:
            ai["weight_kg_per_100m"] = round(v / 10, 2)

    # shielding
    for rx in (SHIELDING, SCREENING_PL):
        m = rx.search(text)
        if m:
            v = to_int(m.group(1))
            if v and 30 <= v <= 200:
                ai["shielding_db_min"] = v
                break

    # tables
    out["attenuation_table"] = parse_attenuation_table(text)
    ptab, peak = parse_power_table(text)
    if ptab:
        out["power_handling"]["peak_w_at_mhz"] = ptab
    if peak:
        out["power_handling"]["peak_w"] = peak

    if not out["additional_info"]:
        del out["additional_info"]
    if not out["power_handling"]:
        del out["power_handling"]
    if not out["attenuation_table"]:
        del out["attenuation_table"]
    return out


# ---------------- diff vs current cables.json ------------------------------

def diff_against_current(parsed: dict[str, Any], current: dict[str, Any]) -> dict[str, Any]:
    patch: dict[str, Any] = {}
    cur_ai = current.get("additional_info", {}) or {}
    cur_atten = current.get("attenuation", {}) or {}
    cur_ph = current.get("power_handling", {}) or {}

    p_ai = parsed.get("additional_info", {})
    new_ai: dict[str, Any] = {}
    for k, v in p_ai.items():
        if k.endswith("_observed"):
            base = k.replace("_observed", "")
            if base in cur_ai and cur_ai[base] != v:
                # only flag meaningful disagreement
                if isinstance(v, (int, float)) and isinstance(cur_ai[base], (int, float)):
                    if abs(v - cur_ai[base]) / max(abs(cur_ai[base]), 1e-9) > 0.05:
                        new_ai[f"{base}_check"] = {"current": cur_ai[base], "pdf": v}
                else:
                    new_ai[f"{base}_check"] = {"current": cur_ai[base], "pdf": v}
            continue
        if k not in cur_ai:
            new_ai[k] = v
    if new_ai:
        patch["additional_info"] = new_ai

    p_at = parsed.get("attenuation_table", {})
    extra = {k: v for k, v in p_at.items() if k not in cur_atten}
    diffs = {
        k: {"current": cur_atten[k], "pdf": v}
        for k, v in p_at.items()
        if k in cur_atten and abs(v - cur_atten[k]) > max(0.2, 0.10 * cur_atten[k])
    }
    if extra:
        patch["attenuation_extra"] = dict(sorted(extra.items(), key=lambda x: float(x[0])))
    if diffs:
        patch["attenuation_diff"] = diffs

    p_ph = parsed.get("power_handling", {})
    if p_ph:
        new_ph: dict[str, Any] = {}
        cur_peak = cur_ph.get("peak_w")
        if "peak_w_at_mhz" in p_ph and "peak_w_at_mhz" not in cur_ph:
            new_ph["peak_w_at_mhz"] = dict(sorted(p_ph["peak_w_at_mhz"].items(), key=lambda x: float(x[0])))
        if "peak_w" in p_ph and not cur_peak:
            new_ph["peak_w"] = p_ph["peak_w"]
        if new_ph:
            patch["power_handling"] = new_ph

    return patch


# ---------------- main -----------------------------------------------------

def main(argv: list[str]) -> int:
    verbose = "--verbose" in argv
    only_ids = set(argv) - {"--verbose"}

    data = json.loads(CABLES_JSON.read_text())
    cables = {k: v for k, v in data.items() if k != "_meta"}
    PATCHES.mkdir(exist_ok=True, parents=True)
    # clear stale patches
    for f in PATCHES.glob("*.json"):
        f.unlink()

    summary = []
    for cid, cur in cables.items():
        if only_ids and cid not in only_ids:
            continue
        txt_path = TEXT_CACHE / f"{safe_filename(cid)}.txt"
        if not txt_path.exists():
            continue
        text = txt_path.read_text(errors="replace")
        parsed = parse_one(text)
        patch = diff_against_current(parsed, cur)
        if patch:
            (PATCHES / f"{safe_filename(cid)}.json").write_text(
                json.dumps(patch, indent=2, ensure_ascii=False)
            )
            ai = len(patch.get("additional_info", {}))
            xa = len(patch.get("attenuation_extra", {}))
            df = len(patch.get("attenuation_diff", {}))
            ph = len(patch.get("power_handling", {}))
            summary.append((cid, ai, xa, df, ph))
            if verbose:
                print(f"\n--- {cid} ---")
                print(json.dumps(patch, indent=2, ensure_ascii=False))

    print(f"\n{'CABLE':32s} {'+AI':>4} {'+ATN':>4} {'⋄ATN':>4} {'+PH':>4}")
    for cid, ai, xa, df, ph in sorted(summary):
        marker = ""
        if df > 0:
            marker = "  ⚠ table mismatches"
        print(f"{cid:32s} {ai:>4} {xa:>4} {df:>4} {ph:>4}{marker}")
    print(f"\n{len(summary)} patches in scripts/.patches/")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
