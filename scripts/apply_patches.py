#!/usr/bin/env python3
"""
Read scripts/.patches/*.json and apply them to public/cables.json.

Default: dry-run (prints summary). Use --apply to write.
  --apply              merge all patches
  --field=NAME[,NAME]  restrict which patch keys to merge (default: all sensible)
  --skip-ids ID,ID     skip specific cables
  --no-bump            don't update last_verified date

Patch fields applied:
  additional_info.{capacitance_pf_m, dielectric, jacket, temperature_range_c,
                   shielding_db_min, inner_conductor_mm, weight_kg_per_100m}
  attenuation (merged via attenuation_extra)
  power_handling.peak_w_at_mhz (added if missing)
  power_handling.peak_w (added if missing)

Patch fields IGNORED unless --include-checks:
  *_check (cross-check disagreements — for manual review)
  attenuation_diff (table value mismatches)
"""

from __future__ import annotations
import datetime as _dt
import json
import sys
import urllib.parse
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CABLES_JSON = ROOT / "public" / "cables.json"
PATCHES = ROOT / "scripts" / ".patches"

ALLOWED_AI = {
    "capacitance_pf_m", "dielectric", "jacket", "temperature_range_c",
    "shielding_db_min", "inner_conductor_mm", "weight_kg_per_100m",
}

def safe_filename(cable_id: str) -> str:
    return urllib.parse.quote(cable_id, safe="")


def merge_patch(cable: dict[str, Any], patch: dict[str, Any], allowed_ai: set[str]) -> dict[str, str]:
    """Apply patch to cable in place. Returns dict of changes for reporting."""
    changes: dict[str, str] = {}

    p_ai = patch.get("additional_info", {})
    cur_ai = cable.setdefault("additional_info", {})
    for k, v in p_ai.items():
        if k.endswith("_check"):
            continue
        if k not in allowed_ai:
            continue
        if k in cur_ai:
            continue  # don't overwrite existing values
        cur_ai[k] = v
        changes[f"+additional_info.{k}"] = repr(v)

    extra = patch.get("attenuation_extra", {})
    if extra:
        cur_atten = cable.setdefault("attenuation", {})
        added = 0
        for k, v in extra.items():
            if k not in cur_atten:
                cur_atten[k] = v
                added += 1
        if added:
            changes["+attenuation"] = f"{added} new points"

    p_ph = patch.get("power_handling", {})
    if p_ph:
        cur_ph = cable.setdefault("power_handling", {})
        if "peak_w_at_mhz" in p_ph and "peak_w_at_mhz" not in cur_ph:
            cur_ph["peak_w_at_mhz"] = p_ph["peak_w_at_mhz"]
            changes["+power_handling.peak_w_at_mhz"] = f"{len(p_ph['peak_w_at_mhz'])} points"
        if "peak_w" in p_ph and "peak_w" not in cur_ph:
            cur_ph["peak_w"] = p_ph["peak_w"]
            changes["+power_handling.peak_w"] = str(p_ph["peak_w"])

    return changes


def main(argv: list[str]) -> int:
    apply = "--apply" in argv
    no_bump = "--no-bump" in argv

    skip_ids: set[str] = set()
    for a in argv:
        if a.startswith("--skip-ids="):
            skip_ids = {x.strip() for x in a.split("=", 1)[1].split(",") if x.strip()}

    field_filter = ALLOWED_AI
    for a in argv:
        if a.startswith("--field="):
            field_filter = {x.strip() for x in a.split("=", 1)[1].split(",") if x.strip()}

    data = json.loads(CABLES_JSON.read_text())
    today = _dt.date.today().isoformat()

    patch_files = sorted(PATCHES.glob("*.json"))
    n_cables_changed = 0
    n_field_changes = 0
    summary: list[tuple[str, dict[str, str]]] = []

    for pf in patch_files:
        cid = urllib.parse.unquote(pf.stem)
        if cid in skip_ids:
            continue
        if cid not in data:
            print(f"skip {cid}: not in cables.json")
            continue
        patch = json.loads(pf.read_text())
        before = json.dumps(data[cid], sort_keys=True)
        changes = merge_patch(data[cid], patch, field_filter)
        after = json.dumps(data[cid], sort_keys=True)
        if changes:
            n_cables_changed += 1
            n_field_changes += len(changes)
            summary.append((cid, changes))
            if before != after and not no_bump:
                data[cid]["last_verified"] = today

    # Update _meta date
    if not no_bump and "_meta" in data:
        data["_meta"]["last_verified"] = today

    # Print summary
    for cid, changes in summary:
        print(f"\n{cid}")
        for k, v in changes.items():
            print(f"  {k} = {v}")
    print(f"\n{n_cables_changed} cables would change, {n_field_changes} field additions.")
    if apply:
        CABLES_JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        print(f"\nWritten {CABLES_JSON} (last_verified bumped to {today})")
    else:
        print("\nDry-run. Add --apply to write.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
