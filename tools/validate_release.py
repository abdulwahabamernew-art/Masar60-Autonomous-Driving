#!/usr/bin/env python3
"""Validate the reproducible Masar60 V5.2 defense release.

This script intentionally validates artifacts and metadata only. It does not
silently retrain a model or claim a new experiment.
"""
from __future__ import annotations

import ast
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = [
    ROOT / "README.md",
    ROOT / "configs/v5.2-final.yaml",
    ROOT / "src/masar60_v51_model.py",
    ROOT / "src/masar60_v5_env.py",
    ROOT / "notebooks/Masar60_V52_Targeted_Upgrade_AutoResume.ipynb",
    ROOT / "eval_and_demos/Masar60_V51_Eval_Report.json",
    ROOT / "eval_and_demos/Masar60_V52_Eval_Report.json",
    ROOT / "websim/Masar60_V52_Autonomous_WebSim.html",
]
SECRET_PATTERNS = [
    re.compile(r"AIza[0-9A-Za-z_-]{20,}"),
    re.compile(r"ghp_[0-9A-Za-z]{20,}"),
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"(?i)password\s*="),
]


def fail(message: str) -> None:
    print(f"FAIL: {message}")
    raise SystemExit(1)


def main() -> int:
    for path in REQUIRED:
        if not path.is_file() or path.stat().st_size == 0:
            fail(f"missing or empty artifact: {path.relative_to(ROOT)}")

    for path in (ROOT / "src").glob("*.py"):
        try:
            ast.parse(path.read_text(encoding="utf-8"))
        except SyntaxError as exc:
            fail(f"syntax error in {path.relative_to(ROOT)}: {exc}")

    for path in (ROOT / "eval_and_demos").glob("*.json"):
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            fail(f"invalid JSON in {path.relative_to(ROOT)}: {exc}")

    for path in (ROOT / "notebooks").glob("*.ipynb"):
        try:
            notebook = json.loads(path.read_text(encoding="utf-8"))
            if notebook.get("nbformat") != 4 or not isinstance(notebook.get("cells"), list):
                fail(f"invalid notebook structure: {path.relative_to(ROOT)}")
        except json.JSONDecodeError as exc:
            fail(f"invalid notebook JSON in {path.relative_to(ROOT)}: {exc}")

    scan_dirs = [ROOT / "src", ROOT / "analysis", ROOT / "tools", ROOT / "websim"]
    for directory in scan_dirs:
        for path in directory.rglob("*"):
            if not path.is_file() or path.suffix in {".pyc"}:
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            for pattern in SECRET_PATTERNS:
                if pattern.search(text):
                    fail(f"possible secret pattern in {path.relative_to(ROOT)}")

    report = json.loads((ROOT / "eval_and_demos/Masar60_V52_Eval_Report.json").read_text())
    expected = {"daylight", "night", "night_fog"}
    actual = set(report.get("v51_vs_v52_comparison", {}))
    if actual != expected:
        fail(f"V5.2 report regimes mismatch: expected {expected}, got {actual}")
    if not report.get("onnx_max_diffs"):
        fail("V5.2 report does not contain ONNX parity values")

    print("PASS: Masar60 V5.2 defense release validation")
    print(f"PASS: checked {len(REQUIRED)} required artifacts")
    print("PASS: Python syntax, JSON, notebooks, report regimes, and secret scan")
    return 0


if __name__ == "__main__":
    sys.exit(main())
