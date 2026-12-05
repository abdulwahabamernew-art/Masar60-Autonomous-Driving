#!/usr/bin/env python3
"""Print the stored V5.1/V5.2 held-out comparison as Markdown.

The script reads saved reports; it does not rerun training or evaluation.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "eval_and_demos/Masar60_V52_Eval_Report.json"


def main() -> None:
    data = json.loads(REPORT.read_text(encoding="utf-8"))
    comparison = data["v51_vs_v52_comparison"]
    fields = [
        ("avg_prog", "Progress", "%", 1.0),
        ("total_cols", "Collisions", "", 1.0),
        ("road_iou", "Road IoU", "", 1.0),
        ("obs_iou", "Obstacle IoU", "", 1.0),
        ("fut_iou", "Future IoU", "", 1.0),
        ("brake_f1", "Brake F1", "", 1.0),
        ("depth_mae_m", "Depth MAE", "m", 1.0),
        ("wp_ade_m", "Waypoint ADE", "m", 1.0),
    ]
    print("# V5.1 → V5.2 Stored Regression Summary\n")
    print("| Regime | Metric | V5.1 | V5.2 | Delta |")
    print("|---|---|---:|---:|---:|")
    for regime, result in comparison.items():
        old = result["v51_summary"]
        new = result["v52_summary"]
        for key, label, suffix, multiplier in fields:
            a = float(old[key]) * multiplier
            b = float(new[key]) * multiplier
            if key == "total_cols":
                a = int(a); b = int(b); delta = b - a
                values = f"{a}{suffix}", f"{b}{suffix}", f"{delta:+d}"
            elif key == "avg_prog":
                delta = b - a
                values = f"{a:.1f}{suffix}", f"{b:.1f}{suffix}", f"{delta:+.1f} pp"
            else:
                delta = b - a
                values = f"{a:.3f}{suffix}", f"{b:.3f}{suffix}", f"{delta:+.3f}"
            print(f"| {regime} | {label} | {values[0]} | {values[1]} | {values[2]} |")

    print("\n> These values are read from the committed evaluation report. They are not a new run.")


if __name__ == "__main__":
    main()
