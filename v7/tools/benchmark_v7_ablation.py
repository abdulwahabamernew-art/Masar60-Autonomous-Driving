#!/usr/bin/env python3
"""
Masar60 V7 Ablation & Benchmark Suite (Classical CV vs V5.2 vs V7)
==================================================================
Evaluates Classical CV (Sobel + IPM) and V7 MobileBEV across Daylight,
Night, and Night Fog on reserved TEST_TRACKS, and compares against the
stored V5.2 Defense Release baseline.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
import numpy as np
import torch

V7_ROOT = Path(__file__).resolve().parents[1]
ROOT = Path(__file__).resolve().parents[2]
for p in (str(ROOT), str(V7_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from src.masar60_v5_env import (
    TEST_TRACKS,
    Sim3D_V5,
    make_track_v5,
    render_bev_ground_truth,
    sample_weather,
)
from masar60.core import Masar60V7MobileBEV
from masar60.perception import compute_bev_iou, sobel_ipm_bev
from masar60.sim import attach_traffic_signs, oracle_action_v7, render_camera_v7


def evaluate_classical_and_v7(model: Masar60V7MobileBEV, steps: int = 120, seed: int = 77):
    device = next(model.parameters()).device
    results = {}
    for regime in ("daylight", "night", "night_fog"):
        ipm_ious = []
        v7_road_ious = []
        sign_correct = 0
        sign_total = 0

        tr = attach_traffic_signs(make_track_v5(TEST_TRACKS[0], seed=seed), seed=seed)
        sim = Sim3D_V5(tr, weather=sample_weather(regime))
        h = model.init_hidden(1, device)
        fov = model.fov_mask[0, 0].cpu().numpy()

        with torch.no_grad():
            for _ in range(steps):
                rgb, _ = render_camera_v7(sim, W=128, H=72)
                bev_now, _ = render_bev_ground_truth(sim, grid_h=24, grid_w=24, z_max=38.0, x_half=12.0)
                steer, thr, brk, _, _, gt_sign = oracle_action_v7(sim)

                # 1. Classical CV (Sobel + IPM)
                _, edge_mask = sobel_ipm_bev(rgb, bev_h=24, bev_w=24)
                ipm_ious.append(compute_bev_iou(edge_mask, bev_now[0], fov))

                # 2. V7 MobileBEV
                t_img = torch.from_numpy(rgb.transpose(2, 0, 1).astype(np.float32) / 255.0)[None].to(device)
                t_spd = torch.tensor([[sim.speed]], dtype=torch.float32, device=device)
                out = model(t_img, t_spd, h)
                h = out["h_next"]
                road_prob = torch.sigmoid(out["bev_now_logits"][0, 0]).cpu().numpy()
                v7_road_ious.append(compute_bev_iou((road_prob > 0.45).astype(np.float32), bev_now[0], fov))

                pred_sign = int(torch.argmax(out["sign_logits"][0]).item())
                sign_correct += int(pred_sign == gt_sign)
                sign_total += 1
                sim.step(steer, thr, brk, dt=0.05)

        results[regime] = {
            "classical_ipm_iou": float(np.mean(ipm_ious)),
            "v7_road_iou": float(np.mean(v7_road_ious)),
            "v7_sign_acc": sign_correct / max(1, sign_total),
        }
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Classical CV vs V5.2 vs V7 ablation")
    parser.add_argument("--ckpt", type=str, default="", help="Optional V7 checkpoint .pt path")
    parser.add_argument("--smoke", action="store_true", help="Fast 20-step smoke benchmark")
    parser.add_argument("--out", type=str, default="v7/reports/V7_Ablation_Benchmark.md")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = Masar60V7MobileBEV(img_w=128, img_h=72).to(device)
    ckpt_status = "untrained_init"
    if args.ckpt and Path(args.ckpt).is_file():
        model.load_state_dict(torch.load(args.ckpt, map_location=device))
        ckpt_status = args.ckpt
    model.eval()

    steps = 20 if args.smoke else 120
    res = evaluate_classical_and_v7(model, steps=steps)

    v52_report = ROOT / "eval_and_demos" / "Masar60_V52_Eval_Report.json"
    v52_road = {}
    if v52_report.is_file():
        raw = json.loads(v52_report.read_text(encoding="utf-8"))
        comp = raw.get("v51_vs_v52_comparison", {})
        for k in ("daylight", "night", "night_fog"):
            if k in comp:
                v52_road[k] = comp[k].get("v52_summary", {}).get("road_iou", None)

    lines = [
        "# Masar60 V7 Ablation Benchmark (Classical CV vs V5.2 vs V7 MobileBEV)",
        "",
        f"- **Checkpoint:** `{ckpt_status}`",
        f"- **Steps per regime:** `{steps}`",
        "",
        "| Regime | Classical Sobel+IPM IoU | V5.2 Stored Road IoU | V7 MobileBEV Road IoU | V7 Sign Acc |",
        "|---|---:|---:|---:|---:|",
    ]
    for reg in ("daylight", "night", "night_fog"):
        r = res[reg]
        v52_val = f"{v52_road[reg]:.3f}" if reg in v52_road and v52_road[reg] is not None else "N/A"
        lines.append(
            f"| **{reg}** | {r['classical_ipm_iou']:.3f} | {v52_val} | {r['v7_road_iou']:.3f} | {r['v7_sign_acc']*100:.1f}% |"
        )

    out_path = ROOT / args.out
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
