#!/usr/bin/env python3
"""
Builds a single-file offline (Zero-CDN) HTML bundle from:
  - index.html
  - styles.css
  - weights_v52.js
  - app.js

Verifies SHA-256 integrity of weights_v52.js against the expected hash
and (if present) the original ../Masar60_V52_Autonomous_WebSim.html.
"""
import hashlib
import os
import re
import sys

EXPECTED_WEIGHTS_SHA256 = "b3a93626006872658bbfcd3cf33c6e3ec58940deb13c1161296c384e7dd0ad31"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INDEX_PATH = os.path.join(BASE_DIR, "index.html")
STYLES_PATH = os.path.join(BASE_DIR, "styles.css")
WEIGHTS_PATH = os.path.join(BASE_DIR, "weights_v52.js")
APP_PATH = os.path.join(BASE_DIR, "app.js")
OUT_PATH = os.path.join(BASE_DIR, "Masar60_V52_Autonomous_WebSim_offline.html")
ORIG_PATH = os.path.normpath(os.path.join(BASE_DIR, "..", "Masar60_V52_Autonomous_WebSim.html"))


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def verify_weights(weights_text: str) -> None:
    actual_hash = sha256_text(weights_text)
    if actual_hash != EXPECTED_WEIGHTS_SHA256:
        raise ValueError(
            f"SHA-256 mismatch for weights_v52.js!\n"
            f"  Expected: {EXPECTED_WEIGHTS_SHA256}\n"
            f"  Actual:   {actual_hash}"
        )

    if os.path.isfile(ORIG_PATH):
        with open(ORIG_PATH, "r", encoding="utf-8") as f:
            orig_lines = f.readlines()
        orig_weights_lines = []
        for line in orig_lines:
            stripped = line.lstrip()
            if stripped.startswith((
                "const V51_META ",
                "const V51_SPARSE_F ",
                "const V51_SPARSE_B ",
                "const V51_SPARSE_W ",
                "const V51_WEIGHTS_B64 ",
            )):
                orig_weights_lines.append(stripped)
        orig_hash = sha256_text("".join(orig_weights_lines))
        if orig_hash != actual_hash:
            raise ValueError(
                f"SHA-256 mismatch against original HTML!\n"
                f"  Original: {orig_hash}\n"
                f"  Sandbox:  {actual_hash}"
            )
    print(f"[OK] Weights SHA-256 verified: {actual_hash}")


def check_zero_cdn(html_text: str) -> None:
    # Ensure no external http(s):// script/link/src/href tags remain
    external_refs = re.findall(
        r'<(?:script|link|img|source)\b[^>]*\b(?:src|href)\s*=\s*["\']https?://[^"\']+["\']',
        html_text,
        flags=re.IGNORECASE,
    )
    if external_refs:
        raise ValueError(f"External CDN references found: {external_refs}")
    print("[OK] Zero-CDN check passed.")


def build() -> int:
    with open(INDEX_PATH, "r", encoding="utf-8") as f:
        index_html = f.read()
    with open(STYLES_PATH, "r", encoding="utf-8") as f:
        styles_css = f.read()
    with open(WEIGHTS_PATH, "r", encoding="utf-8") as f:
        weights_js = f.read()
    with open(APP_PATH, "r", encoding="utf-8") as f:
        app_js = f.read()

    verify_weights(weights_js)

    style_tag = f"  <style>\n{styles_css}  </style>"
    scripts_tag = f"  <script>\n{weights_js}{app_js}  </script>"

    bundled = re.sub(
        r'\s*<link\s+rel=["\']stylesheet["\']\s+href=["\']styles\.css["\']\s*/?>',
        lambda _m: "\n" + style_tag,
        index_html,
        count=1,
    )
    bundled = re.sub(
        r'\s*<script\s+src=["\']weights_v52\.js["\']\s*>\s*</script>\s*<script\s+src=["\']app\.js["\']\s*>\s*</script>',
        lambda _m: "\n" + scripts_tag,
        bundled,
        count=1,
    )

    if 'href="styles.css"' in bundled or 'src="weights_v52.js"' in bundled or 'src="app.js"' in bundled:
        raise RuntimeError("Failed to inline one or more local assets into offline HTML.")

    check_zero_cdn(bundled)

    # Verify the embedded weights inside the final output match SHA-256
    embedded_weights = []
    for line in bundled.splitlines(keepends=True):
        stripped = line.lstrip()
        if stripped.startswith((
            "const V51_META ",
            "const V51_SPARSE_F ",
            "const V51_SPARSE_B ",
            "const V51_SPARSE_W ",
            "const V51_WEIGHTS_B64 ",
        )):
            embedded_weights.append(stripped)
    embedded_hash = sha256_text("".join(embedded_weights))
    if embedded_hash != EXPECTED_WEIGHTS_SHA256:
        raise ValueError(f"Embedded weights SHA-256 mismatch: {embedded_hash}")

    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(bundled)

    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f"[OK] Built offline HTML: {OUT_PATH} ({size_kb:.1f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(build())
