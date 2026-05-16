#!/usr/bin/env python3
"""
Download data_source PDFs from cables.json, run pdftotext, save text per cable.

Usage:
  python3 scripts/extract_pdfs.py                # download + extract all
  python3 scripts/extract_pdfs.py --redownload   # force re-download
  python3 scripts/extract_pdfs.py CABLE_ID ...   # limit to specific ids
"""

from __future__ import annotations
import json
import subprocess
import sys
import urllib.parse
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
CABLES_JSON = ROOT / "public" / "cables.json"
PDF_CACHE = ROOT / "scripts" / ".pdf-cache"
TEXT_CACHE = ROOT / "scripts" / ".text-cache"

USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) cables.json/extractor"


def safe_filename(cable_id: str) -> str:
    return urllib.parse.quote(cable_id, safe="")


def download(url: str, out: Path) -> None:
    req = Request(url, headers={
        "User-Agent": USER_AGENT,
        "Accept": "application/pdf,*/*",
        "Accept-Encoding": "gzip, deflate",
    })
    with urlopen(req, timeout=30) as r:
        body = r.read()
        enc = (r.headers.get("Content-Encoding") or "").lower()
    if "gzip" in enc:
        import gzip
        body = gzip.decompress(body)
    elif "deflate" in enc:
        import zlib
        try:
            body = zlib.decompress(body)
        except zlib.error:
            body = zlib.decompress(body, -zlib.MAX_WBITS)
    out.write_bytes(body)


def pdftotext(pdf: Path, txt: Path) -> bool:
    result = subprocess.run(
        ["pdftotext", "-layout", str(pdf), str(txt)],
        capture_output=True, text=True,
    )
    return result.returncode == 0


def main(argv: list[str]) -> int:
    redownload = "--redownload" in argv
    only_ids = {a for a in argv[1:] if not a.startswith("--")}

    data = json.loads(CABLES_JSON.read_text())
    cables = {k: v for k, v in data.items() if k != "_meta"}
    PDF_CACHE.mkdir(exist_ok=True, parents=True)
    TEXT_CACHE.mkdir(exist_ok=True, parents=True)

    pdfs = [
        (cid, c["data_source"])
        for cid, c in cables.items()
        if c.get("data_source", "").lower().endswith(".pdf")
        and (not only_ids or cid in only_ids)
    ]
    htmls = [
        (cid, c["data_source"])
        for cid, c in cables.items()
        if not c.get("data_source", "").lower().endswith(".pdf")
        and (not only_ids or cid in only_ids)
    ]
    print(f"PDFs to process: {len(pdfs)} | HTML sources (skipped here): {len(htmls)}")

    ok = fail_dl = fail_pdf = 0
    for cid, url in pdfs:
        stem = safe_filename(cid)
        pdf = PDF_CACHE / f"{stem}.pdf"
        txt = TEXT_CACHE / f"{stem}.txt"
        if not pdf.exists() or redownload:
            try:
                print(f"  download {cid:30s} ... ", end="", flush=True)
                download(url, pdf)
                print(f"{pdf.stat().st_size:>8} bytes")
            except Exception as e:
                print(f"FAIL: {e}")
                fail_dl += 1
                continue
        if not txt.exists() or redownload:
            if not pdftotext(pdf, txt):
                print(f"  pdftotext FAIL on {cid}")
                fail_pdf += 1
                continue
        ok += 1

    print(f"\nDone: {ok} ok, {fail_dl} download failed, {fail_pdf} pdftotext failed.")
    return 0 if fail_dl == 0 and fail_pdf == 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
