#!/usr/bin/env python3
"""Split/rebuild Masar60 V5.1 WebSim weights so editors stay fast during development."""
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
SRC = BASE / "Masar60_V51_Autonomous_WebSim_Enhanced.html"
DEV = BASE / "Masar60_V51_WebSim_Dev.html"
WTS = BASE / "v51_weights.js"
TAG = '<script src="v51_weights.js"></script>'
MARKER = "// Weights loaded from v51_weights.js"


def split() -> None:
    if not SRC.exists():
        raise SystemExit(f"ERROR: Source file not found: {SRC}")
    html = SRC.read_text(encoding="utf-8")
    pattern = re.compile(
        r'(const V51_META\s*=.*?const V51_WEIGHTS_B64\s*=\s*"[^"]+";)',
        re.DOTALL,
    )
    m = pattern.search(html)
    if not m:
        raise SystemExit("ERROR: Could not find V51_META .. V51_WEIGHTS_B64 block.")

    WTS.write_text(m.group(1) + "\n", encoding="utf-8")
    dev_html = html[: m.start()] + MARKER + html[m.end() :]
    if TAG not in dev_html:
        dev_html = dev_html.replace("<script>", f"{TAG}\n<script>", 1)
    DEV.write_text(dev_html, encoding="utf-8")

    print(
        f"OK [split]: Created {DEV.name} ({DEV.stat().st_size // 1024} KB) "
        f"and {WTS.name} ({WTS.stat().st_size // 1024} KB)."
    )


def build() -> None:
    if not DEV.exists() or not WTS.exists():
        raise SystemExit("ERROR: Run 'split' first so Dev HTML and v51_weights.js exist.")
    dev_html = DEV.read_text(encoding="utf-8")
    if MARKER not in dev_html:
        raise SystemExit(f"ERROR: Marker '{MARKER}' not found in {DEV.name}.")

    weights_js = WTS.read_text(encoding="utf-8").strip()
    out_html = dev_html.replace(f"{TAG}\n", "", 1).replace(TAG, "", 1)
    out_html = out_html.replace(MARKER, weights_js, 1)
    SRC.write_text(out_html, encoding="utf-8")

    print(f"OK [build]: Rebuilt standalone {SRC.name} ({SRC.stat().st_size // 1024} KB).")


if __name__ == "__main__":
    cmd = sys.argv[1].lower() if len(sys.argv) > 1 else ""
    if cmd == "split":
        split()
    elif cmd == "build":
        build()
    else:
        print("Usage: python split_and_build.py [split|build]")
        sys.exit(1)
