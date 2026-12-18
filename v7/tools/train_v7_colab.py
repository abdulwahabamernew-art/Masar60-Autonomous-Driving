#!/usr/bin/env python3
"""
Masar60 V7 Training & Evaluation Pipeline (Colab GPU / Local Smoke Test)
========================================================================
Collects right-lane + overtaking + traffic-sign episodes from Sim3D_V7,
trains Masar60V7MobileBEV with BPTT/BC, evaluates closed-loop with
PurePursuitSafetyController, and exports ONNX.
"""

from __future__ import annotations

import argparse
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
    TRAIN_TRACKS,
    Sim3D_V5,
    make_track_v5,
    point_at_s,
    render_bev_ground_truth,
    sample_weather,
    wrap_angle,
)
from masar60.core import Masar60V7MobileBEV, compute_v7_multitask_loss
from masar60.sim import attach_traffic_signs, oracle_action_v7, render_camera_v7
from masar60.control import PurePursuitSafetyController
from masar60.export import export_v7_to_onnx


def collect_episodes(tracks, weathers, steps_per_ep: int, seed: int = 2026):
    rng = np.random.default_rng(seed)
    episodes = []
    for t_name in tracks:
        for w_name in weathers:
            tr = attach_traffic_signs(make_track_v5(t_name, seed=seed), seed=seed)
            sim = Sim3D_V5(tr, weather=sample_weather(w_name, rng=rng))
            ep = []
            for _ in range(steps_per_ep):
                rgb, depth = render_camera_v7(sim, W=128, H=72, rng=rng)
                bev_now, bev_fut = render_bev_ground_truth(sim, grid_h=24, grid_w=24, z_max=38.0, x_half=12.0)
                steer, thr, brk, wps, tgt_spd, sign_id = oracle_action_v7(sim)
                ep.append({
                    "img": rgb.transpose(2, 0, 1).astype(np.float32) / 255.0,
                    "speed": np.array([sim.speed], dtype=np.float32),
                    "wps": wps,
                    "tgt_speed": np.array([tgt_spd], dtype=np.float32),
                    "bev_now": bev_now,
                    "bev_fut": bev_fut,
                    "depth": depth[None, :, :],
                    "sign": int(sign_id),
                })
                sim.step(steer, thr, brk, dt=0.05)
            episodes.append(ep)
    return episodes


def collect_recovery_episodes(tracks, weathers, bursts_per_combo: int = 8, seed: int = 4040):
    """Spawn perturbed off-lane / off-heading states and record oracle recovery back into right lane."""
    rng = np.random.default_rng(seed)
    episodes = []
    lat_offsets = [-3.9, -1.6, 0.2, 3.8, 4.25]
    for t_name in tracks:
        for w_name in weathers:
            tr = attach_traffic_signs(make_track_v5(t_name, seed=seed), seed=seed)
            sim = Sim3D_V5(tr, weather=sample_weather(w_name, rng=rng))
            for _ in range(bursts_per_combo):
                s_rand = float(rng.uniform(0.0, tr["total_len"]))
                lat_pert = float(rng.choice(lat_offsets))
                wx, wz, idx = point_at_s(tr, s_rand, lat_pert)
                sim.x, sim.z = wx, wz
                sim.yaw = wrap_angle(float(tr["yaws"][idx]) + float(rng.uniform(-0.36, 0.36)))
                sim.speed = float(rng.uniform(6.0, 14.0))
                sim.prev_s = s_rand
                ep = []
                for _ in range(10):
                    rgb, depth = render_camera_v7(sim, W=128, H=72, rng=rng)
                    bev_now, bev_fut = render_bev_ground_truth(sim, grid_h=24, grid_w=24, z_max=38.0, x_half=12.0)
                    steer, thr, brk, wps, tgt_spd, sign_id = oracle_action_v7(sim)
                    ep.append({
                        "img": rgb.transpose(2, 0, 1).astype(np.float32) / 255.0,
                        "speed": np.array([sim.speed], dtype=np.float32),
                        "wps": wps,
                        "tgt_speed": np.array([tgt_spd], dtype=np.float32),
                        "bev_now": bev_now,
                        "bev_fut": bev_fut,
                        "depth": depth[None, :, :],
                        "sign": int(sign_id),
                    })
                    sim.step(steer, thr, brk, dt=0.05)
                episodes.append(ep)
    return episodes


def build_bptt_chunks(episodes, seq_len: int):
    """Slice variable-length episodes into fixed-length sequential chunks for truncated BPTT."""
    chunks = []
    stride = max(1, seq_len // 2)
    for ep in episodes:
        if len(ep) < seq_len:
            continue
        for start in range(0, len(ep) - seq_len + 1, stride):
            chunks.append(ep[start:start + seq_len])
    return chunks


def main() -> int:
    parser = argparse.ArgumentParser(description="Train and evaluate Masar60 V7 MobileBEV")
    parser.add_argument("--smoke", action="store_true", help="Fast 1-epoch CPU smoke test")
    parser.add_argument("--epochs", type=int, default=18)
    parser.add_argument("--dagger-rounds", type=int, default=3)
    parser.add_argument("--steps-per-ep", type=int, default=300)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--seq-len", type=int, default=8, help="Truncated BPTT sequence length")
    parser.add_argument("--lr", type=float, default=1e-3)
    parser.add_argument("--save-dir", type=str, default="checkpoints/v7")
    parser.add_argument("--export-onnx", action="store_true", help="Export ONNX and verify parity")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    tracks = TRAIN_TRACKS[:1] if args.smoke else TRAIN_TRACKS
    weathers = ["daylight", "night"] if args.smoke else ["daylight", "sunset", "overcast_fog", "night", "night_fog"]
    steps_ep = 24 if args.smoke else args.steps_per_ep
    epochs = 1 if args.smoke else args.epochs

    print(f"[V7] Collecting episodes on {device} (tracks={len(tracks)}, weathers={len(weathers)}, steps/ep={steps_ep})...")
    episodes = collect_episodes(tracks, weathers, steps_per_ep=steps_ep)
    rec_bursts = 2 if args.smoke else 10
    rec_episodes = collect_recovery_episodes(tracks, weathers, bursts_per_combo=rec_bursts)
    episodes.extend(rec_episodes)
    seq_len = 4 if args.smoke else args.seq_len
    n_frames = sum(len(ep) for ep in episodes)
    print(f"[V7] Collected {len(episodes)} episodes ({n_frames} frames, seq_len={seq_len}).")

    model = Masar60V7MobileBEV(img_w=128, img_h=72).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=max(1, epochs))

    n_params = sum(p.numel() for p in model.parameters())
    print(f"[V7] MobileBEV params: {n_params:,}")

    def train_epochs(n_ep: int, tag: str) -> None:
        chunks = build_bptt_chunks(episodes, seq_len=seq_len)
        model.train()
        for ep in range(1, n_ep + 1):
            perm = np.random.permutation(len(chunks))
            losses = []
            for i in range(0, len(chunks), args.batch_size):
                idx = perm[i:i + args.batch_size]
                B = len(idx)
                h = model.init_hidden(B, device)
                seq_loss = torch.zeros((), device=device)
                for t in range(seq_len):
                    img = torch.tensor(np.stack([chunks[j][t]["img"] for j in idx]), device=device)
                    spd = torch.tensor(np.stack([chunks[j][t]["speed"] for j in idx]), device=device)
                    wps = torch.tensor(np.stack([chunks[j][t]["wps"] for j in idx]), device=device)
                    tspd = torch.tensor(np.stack([chunks[j][t]["tgt_speed"] for j in idx]), device=device)
                    bnow = torch.tensor(np.stack([chunks[j][t]["bev_now"] for j in idx]), device=device)
                    bfut = torch.tensor(np.stack([chunks[j][t]["bev_fut"] for j in idx]), device=device)
                    dep = torch.tensor(np.stack([chunks[j][t]["depth"] for j in idx]), device=device)
                    sgn = torch.tensor([chunks[j][t]["sign"] for j in idx], dtype=torch.long, device=device)

                    out = model(img, spd, h)
                    h = out["h_next"]
                    step_loss, _ = compute_v7_multitask_loss(out, model.fov_mask, wps, tspd, bnow, bfut, dep, sgn)
                    seq_loss = seq_loss + step_loss

                loss = seq_loss / seq_len
                opt.zero_grad()
                loss.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
                opt.step()
                losses.append(float(loss.item()))
            if tag == "BC":
                sched.step()
            print(f"[V7] {tag} Epoch {ep}/{n_ep} — loss: {np.mean(losses):.4f}")

    def eval_closed_loop(n_steps: int, tag: str) -> None:
        model.eval()
        ctrl = PurePursuitSafetyController()
        tr_test = attach_traffic_signs(make_track_v5(TEST_TRACKS[0], seed=77), seed=77)
        sim = Sim3D_V5(tr_test, weather=sample_weather("night"))
        h = model.init_hidden(1, device)
        with torch.no_grad():
            for _ in range(n_steps):
                rgb, _ = render_camera_v7(sim, W=128, H=72)
                t_img = torch.from_numpy(rgb.transpose(2, 0, 1).astype(np.float32) / 255.0)[None].to(device)
                t_spd = torch.tensor([[sim.speed]], dtype=torch.float32, device=device)
                out = model(t_img, t_spd, h)
                h = out["h_next"]
                m_best = int(torch.argmax(out["mode_logits"][0]).item())
                wps_ego = out["wp_modes"][0, m_best].cpu().numpy()
                bev_p = torch.sigmoid(torch.cat([out["bev_now_logits"], out["bev_fut_logits"]], dim=1))[0].cpu().numpy()
                tgt_s = float(out["target_speed_mps"][0, 0].item())
                s, t, b = ctrl.compute_control(wps_ego, tgt_s, sim.speed, bev_p)
                sim.step(s, t, b, dt=0.05)
        st = sim.state()
        print(f"[V7] {tag} Closed-loop eval ({n_steps} steps): progress={st['progress']*100:.1f}%, collisions={st['collisions']}")

    train_epochs(epochs, "BC")
    eval_steps = 20 if args.smoke else 400
    eval_closed_loop(eval_steps, "Post-BC")

    # Optional DAgger refinement round + fine-tuning across all weather regimes
    if not args.smoke and args.dagger_rounds > 0:
        ctrl_dag = PurePursuitSafetyController()
        dag_weathers = ["daylight", "night", "night_fog"]
        for r_idx in range(1, args.dagger_rounds + 1):
            dag_eps = []
            for t_idx, t_name in enumerate(tracks):
                w_dag = dag_weathers[(r_idx + t_idx) % len(dag_weathers)]
                tr_d = attach_traffic_signs(make_track_v5(t_name, seed=2026 + r_idx), seed=2026 + r_idx)
                sim_d = Sim3D_V5(tr_d, weather=sample_weather(w_dag))
                h_d = model.init_hidden(1, device)
                ep_d = []
                for _ in range(steps_ep):
                    rgb_d, depth_d = render_camera_v7(sim_d, W=128, H=72)
                    bnow_d, bfut_d = render_bev_ground_truth(sim_d, grid_h=24, grid_w=24, z_max=38.0, x_half=12.0)
                    _, _, _, wps_gt, tspd_gt, sign_gt = oracle_action_v7(sim_d)
                    ep_d.append({
                        "img": rgb_d.transpose(2, 0, 1).astype(np.float32) / 255.0,
                        "speed": np.array([sim_d.speed], dtype=np.float32),
                        "wps": wps_gt, "tgt_speed": np.array([tspd_gt], dtype=np.float32),
                        "bev_now": bnow_d, "bev_fut": bfut_d, "depth": depth_d[None, :, :], "sign": int(sign_gt),
                    })
                    with torch.no_grad():
                        t_i = torch.from_numpy(ep_d[-1]["img"])[None].to(device)
                        t_s = torch.tensor([[sim_d.speed]], dtype=torch.float32, device=device)
                        o_d = model(t_i, t_s, h_d)
                        h_d = o_d["h_next"]
                        mb = int(torch.argmax(o_d["mode_logits"][0]).item())
                        bev_d = torch.sigmoid(torch.cat([o_d["bev_now_logits"], o_d["bev_fut_logits"]], dim=1))[0].cpu().numpy()
                        s_d, th_d, br_d = ctrl_dag.compute_control(
                            o_d["wp_modes"][0, mb].cpu().numpy(),
                            float(o_d["target_speed_mps"][0, 0].item()),
                            sim_d.speed,
                            bev_d,
                        )
                    sim_d.step(s_d, th_d, br_d, dt=0.05)
                dag_eps.append(ep_d)
            episodes.extend(dag_eps)
            added = sum(len(e) for e in dag_eps)
            total_f = sum(len(e) for e in episodes)
            print(f"[V7] DAgger round {r_idx}: added {added} frames across {len(dag_eps)} eps (total={total_f})")
            for pg in opt.param_groups:
                pg["lr"] = 3e-4
            train_epochs(6, f"DAgger-R{r_idx}")
            eval_closed_loop(eval_steps, f"Post-DAgger-R{r_idx}")

    save_dir = Path(args.save_dir)
    save_dir.mkdir(parents=True, exist_ok=True)
    ckpt_path = save_dir / "masar60_v7_mobilebev.pt"
    torch.save(model.state_dict(), ckpt_path)
    print(f"[V7] Saved checkpoint: {ckpt_path}")

    if args.export_onnx:
        onnx_path = save_dir / "masar60_v7_mobilebev.onnx"
        diffs = export_v7_to_onnx(model, onnx_path)
        print(f"[V7] Exported ONNX: {onnx_path} | max parity diffs: {[round(d, 7) for d in diffs]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
