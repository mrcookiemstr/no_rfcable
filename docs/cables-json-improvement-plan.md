# cables.json improvement plan

## Current state (snapshot 2026-05-16)

- **60 cables**, 100 % coverage on core fields (name, manufacturer, type, attenuation, OD, VF, impedance, data_source, last_verified)
- **`power_handling.peak_w`**: 11 / 60 (18 %)
- **Attenuation table density**: 5 cables with < 5 points, 15 with 5–9, 18 with 10–19, 22 with 20+
- **Sources**: 40 PDF, 20 HTML — only 1 dead link historically (Wimo Ecoflex-15-Plus, already fixed)

Thinnest tables today (worth densifying first):

| key | pts |
|---|---|
| rg400u-satec | 3 |
| rg316u-satec | 4 |
| rg142-satec | 4 |
| rg178-satec | 4 |
| urm67-belden | 4 |
| rg223-satec / urm43-belden / clf-100-mauritz | 5 |

## PDF extraction feasibility (tested locally)

Spot-tested 4 vendors with a pure-Python `re + zlib` parser (no install). Result:

| Vendor | # PDFs | Extractable now? | Notes |
|---|---|---|---|
| SATEC | 24 | ✅ yes | Plain UTF-8 in `Tj` / `TJ` streams. Full attenuation tables + construction details readable. |
| Messi & Paoloni | 7 | ✅ yes | Plain text incl. attenuation table at many frequencies. |
| Andrew / Commscope | 4 | ⚠️ partial | Custom font CMaps — bytes extractable but need ToUnicode CMap decode. Easier to keep using the live `andrew.com` HTML pages (already done for AVA5-50, LDF2-50, FSJ4-50B). |
| Belden | 3 | ❌ no | Custom CMaps; nothing readable without a real PDF lib. Fall back to HTML / distributor pages. |
| Other (Draka, Caledonian via archive, ottocable, dipol, etc.) | 2 PDFs / 20 HTML | mostly HTML — already direct-fetchable | |

**Effective reach without installing anything**: ~31 / 40 PDFs (78 %) — high-value sources (SATEC + Messi) are fully covered.

To reach 100 %, install one of:
- `brew install poppler` → `pdftotext` (most robust)
- `pipx install pdfplumber` (Python lib, table-aware)

## Proposed schema additions

Today's `additional_info` only carries `ext_diameter_mm`, `velocity_factor`, `impedance`. The PDFs reliably expose more. Suggested new optional fields:

```json
{
  "additional_info": {
    "ext_diameter_mm": 5.0,
    "velocity_factor": 0.66,
    "impedance": 50,
    "capacitance_pf_m": 99,
    "inner_conductor_mm": 0.9,
    "dielectric": "PE",
    "jacket": "PVC",
    "shielding_db_at_mhz": { "900": 70 },
    "max_frequency_mhz": 6000,
    "weight_kg_per_100m": 5.6,
    "temperature_range_c": [-40, 80]
  },
  "power_handling": {
    "peak_w_at_mhz": { "1": 6452, "100": 640 },
    "note": "..."
  }
}
```

Notes on the shape:
- `peak_w` is already in the schema as a single number, but several SATEC PDFs give power vs frequency. Generalising to `peak_w_at_mhz: {mhz: w}` makes the data faithful and back-compat (parser can sniff single-number `peak_w` for the 11 existing entries and keep them).
- `shielding_db_at_mhz` is per-frequency like attenuation.
- All new fields are optional — UI keeps rendering `—` for missing.

## Work plan (5 phases)

### Phase 1 — Schema decisions (no code change)
- Confirm which new fields to keep / drop (open question: do we surface temperature_range or weight in the UI? probably hide initially).
- Decide on `power_handling.peak_w` → `peak_w_at_mhz` migration path (parser supports both).

### Phase 2 — Build local extractor
Single Python script under `scripts/extract_pdfs.py` (new dir). Steps:
1. Read each `data_source` URL from `cables.json` where it's a PDF.
2. Cache to `scripts/.pdf-cache/` so we don't re-download.
3. Pure-Python `re + zlib + Tj/TJ` parser — handles SATEC + Messi.
4. Per-vendor regex set to pluck: full attenuation table, capacitance, dielectric, jacket, inner conductor diameter, shielding, peak power table, weight, temperature.
5. Emit one JSON patch per cable for human review (not auto-applied).

### Phase 3 — Cross-check existing values
Before applying new data, diff PDF-extracted values vs current `cables.json`:
- Flag any disagreement on OD / VF / impedance (these are already populated).
- Spot-check 10 random cables: I read the PDF text manually, compare.
- Document discrepancies — likely some `last_verified` values are stale.

### Phase 4 — Apply patches
- Update `cables.json` per cable, preserving existing values where the PDF agrees.
- Densify the 5 thinnest tables by extracting their full PDF attenuation curves.
- Bump `last_verified` to today for each cable touched.
- For the 9 Belden / Andrew PDFs that resist text extraction: keep current sources, use HTML / distributor pages (or install poppler if needed).

### Phase 5 — TypeScript + UI updates
- Extend `Cable` type in `src/lib/cableLoss.ts` with the new optional fields and parser branches.
- Extend `joinSpecParts` in `src/lib/cableFormat.ts` so capacitance / dielectric / jacket appear in catalog notes (optional).
- Add columns in `CableCatalog.tsx` for the most valuable new fields (capacitance? dielectric? — TBD per Phase 1 decision).
- Add tests for the new parser branches.

## Risk and effort

| Risk | Mitigation |
|---|---|
| Wrong values committed to `cables.json` | Phase 3 cross-check, manual review per cable, never auto-apply. |
| Schema churn | All new fields optional; existing 60 cables continue to load. |
| Belden / Andrew PDFs unparseable | Use HTML fetch (works for Andrew) or skip; record `null` rather than guessing. |

**Effort estimate (rough)**:
- Phase 1: 15 min (decision)
- Phase 2: 2 hr (extractor script, per-vendor regex tuning)
- Phase 3: 1 hr (diff + spot-check)
- Phase 4: 1 hr (apply, mostly mechanical)
- Phase 5: 1 hr (TS types + minor UI)

## Open questions for the user

1. Install `poppler` (`brew install poppler`) so the Belden / Andrew PDFs also become extractable? If no — accept ~78 % coverage and use HTML fallbacks for the rest.
2. Which new fields are interesting enough to **show in the UI** vs just store? My default: capacitance + dielectric + jacket in the catalog, leave temperature / weight as raw JSON only.
3. Densify the 5 thin tables now (Phase 2 first), or keep current minimum and only add new fields?
