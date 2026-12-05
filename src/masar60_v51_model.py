"""
Masar60 V5.1 — Unified 3D BEV-Forecast-Plan-RL Architecture (`Masar60V5UnifiedNet`)
==================================================================================
Upgrades over V5.0 fixing longitudinal stall, ConvGRU long-horizon drift, and sparse BEV IoU:
  1. Mutually-Exclusive Signed Longitudinal Control: accel_cmd = tanh(raw) in [-1, 1]
     -> throttle = ReLU(accel_cmd), brake = ReLU(-accel_cmd). Mathematically prevents
     simultaneous throttle/brake cancellation and zero-speed stall.
  2. Long-Horizon Stable ConvGRUCell with GroupNorm to eliminate drift across 1,350+ closed-loop steps.
  3. Soft Dice + Weighted BCE Loss for sparse BEV obstacles & future dynamic occupancy.
  4. Frozen-Encoder Residual PPO Head operating on signed [delta_steer, delta_accel].
"""

from __future__ import annotations
import math
from typing import Dict, Tuple
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


def build_pinhole_lift_matrix(
    img_w: int = 96,
    img_h: int = 54,
    feat_w: int = 12,
    feat_h: int = 7,
    n_depth_bins: int = 12,
    d_min: float = 1.5,
    d_max: float = 36.0,
    bev_h: int = 24,
    bev_w: int = 24,
    z_max: float = 36.0,
    x_half: float = 12.0,
    cam_h: float = 1.45,
    pitch: float = 0.10,
) -> Tuple[torch.Tensor, torch.Tensor]:
    """Precompute exact geometric 2D-to-3D Lift-Splat matrix M_lift [576, 1008] via K^-1."""
    fx = img_w * 0.68
    fy = fx
    cx = img_w * 0.5
    cy = img_h * 0.42
    sp, cp = math.sin(pitch), math.cos(pitch)

    depth_bins = np.linspace(d_min, d_max, n_depth_bins, dtype=np.float32)
    n_frustum = n_depth_bins * feat_h * feat_w
    n_bev = bev_h * bev_w
    lift_mat = np.zeros((n_bev, n_frustum), dtype=np.float32)

    u_centers = (np.arange(feat_w, dtype=np.float32) + 0.5) * (img_w / feat_w)
    v_centers = (np.arange(feat_h, dtype=np.float32) + 0.5) * (img_h / feat_h)
    col_counts = np.zeros(n_bev, dtype=np.float32)

    for dk_idx, d_val in enumerate(depth_bins):
        for vh in range(feat_h):
            v_px = v_centers[vh]
            y_p = (cy - v_px) / fy * d_val
            for uw in range(feat_w):
                u_px = u_centers[uw]
                x_c = (u_px - cx) / fx * d_val
                z_p = d_val
                y_world = (y_p * cp - z_p * sp) + cam_h
                z_ego = y_p * sp + z_p * cp
                x_ego = x_c

                if y_world < -0.8 or y_world > 3.5:
                    continue
                if z_ego < 0.0 or z_ego >= z_max or abs(x_ego) >= x_half:
                    continue

                c_f = (x_ego + x_half) / (2.0 * x_half) * bev_w - 0.5
                r_f = (1.0 - z_ego / z_max) * bev_h - 0.5
                c0, r0 = int(math.floor(c_f)), int(math.floor(r_f))
                dc, dr = c_f - c0, r_f - r0

                f_idx = (dk_idx * feat_h + vh) * feat_w + uw
                for dr_i, wr in ((0, 1.0 - dr), (1, dr)):
                    rr = r0 + dr_i
                    if 0 <= rr < bev_h:
                        for dc_i, wc in ((0, 1.0 - dc), (1, dc)):
                            cc = c0 + dc_i
                            if 0 <= cc < bev_w:
                                w = wr * wc
                                b_idx = rr * bev_w + cc
                                lift_mat[b_idx, f_idx] += w
                                col_counts[b_idx] += w

    lift_mat = lift_mat / np.maximum(1.0, col_counts)[:, None]
    return torch.from_numpy(lift_mat), torch.from_numpy(depth_bins)


class ConvGRUCell(nn.Module):
    """Long-horizon stabilized 2D ConvGRU with GroupNorm for Temporal BEV Memory."""
    def __init__(self, in_ch: int, hid_ch: int):
        super().__init__()
        self.hid_ch = hid_ch
        self.gates = nn.Conv2d(in_ch + hid_ch, 2 * hid_ch, kernel_size=3, padding=1)
        self.cand = nn.Conv2d(in_ch + hid_ch, hid_ch, kernel_size=3, padding=1)
        self.norm_h = nn.GroupNorm(8, hid_ch)

    def forward(self, x: torch.Tensor, h_prev: torch.Tensor) -> torch.Tensor:
        xh = torch.cat([x, h_prev], dim=1)
        zr = torch.sigmoid(self.gates(xh))
        z, r = zr[:, :self.hid_ch], zr[:, self.hid_ch:]
        h_tilde = torch.tanh(self.norm_h(self.cand(torch.cat([x, r * h_prev], dim=1))))
        return (1.0 - z) * h_prev + z * h_tilde


class ResidualPPOHead(nn.Module):
    """Lightweight Residual Actor-Critic refining [delta_steer, delta_accel] with Perception frozen."""
    def __init__(self, in_dim: int = 129, hid_dim: int = 64):
        super().__init__()
        self.actor = nn.Sequential(
            nn.Linear(in_dim, hid_dim),
            nn.Tanh(),
            nn.Linear(hid_dim, 2),
        )
        self.critic = nn.Sequential(
            nn.Linear(in_dim, hid_dim),
            nn.Tanh(),
            nn.Linear(hid_dim, 1),
        )
        nn.init.zeros_(self.actor[-1].weight)
        nn.init.zeros_(self.actor[-1].bias)
        self.log_std = nn.Parameter(torch.tensor([-2.1, -2.1], dtype=torch.float32))

    def forward(self, z_fuse: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
        delta_mean = 0.25 * torch.tanh(self.actor(z_fuse))
        value = self.critic(z_fuse)
        return delta_mean, value


class Masar60V5UnifiedNet(nn.Module):
    """
    V5.1 Unified 3D BEV + Dynamic Forecasting + Multi-Modal Waypoints + Signed Control + Residual RL.
    """
    def __init__(self, n_depth_bins: int = 12, n_modes: int = 3, n_waypoints: int = 6):
        super().__init__()
        self.n_depth_bins = n_depth_bins
        self.n_modes = n_modes
        self.n_waypoints = n_waypoints
        self.bev_h, self.bev_w = 24, 24
        self.ctx_ch = 32
        self.bev_ch = 48

        self.encoder = nn.Sequential(
            nn.Conv2d(3, 24, kernel_size=5, stride=2, padding=2),
            nn.BatchNorm2d(24), nn.ReLU(inplace=True),
            nn.Conv2d(24, 48, kernel_size=3, stride=2, padding=1),
            nn.BatchNorm2d(48), nn.ReLU(inplace=True),
            nn.Conv2d(48, 64, kernel_size=3, stride=2, padding=1),
            nn.BatchNorm2d(64), nn.ReLU(inplace=True),
            nn.Conv2d(64, 64, kernel_size=3, stride=1, padding=1),
            nn.BatchNorm2d(64), nn.ReLU(inplace=True),
        )
        self.depth_head = nn.Conv2d(64, n_depth_bins, kernel_size=1)
        self.ctx_head = nn.Conv2d(64, self.ctx_ch, kernel_size=1)

        lift_mat, depth_bins = build_pinhole_lift_matrix(
            img_w=96, img_h=54, feat_w=12, feat_h=7,
            n_depth_bins=n_depth_bins, bev_h=self.bev_h, bev_w=self.bev_w
        )
        self.register_buffer('lift_mat', lift_mat)
        self.register_buffer('depth_bins', depth_bins)

        self.bev_pre = nn.Sequential(
            nn.Conv2d(self.ctx_ch, self.bev_ch, kernel_size=3, padding=1),
            nn.GroupNorm(8, self.bev_ch), nn.ReLU(inplace=True),
        )
        self.conv_gru = ConvGRUCell(self.bev_ch, self.bev_ch)

        self.bev_decoder = nn.Sequential(
            nn.Conv2d(self.bev_ch, 32, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(32, 5, kernel_size=1),
        )

        self.bev_pool = nn.Sequential(
            nn.Conv2d(self.bev_ch, 48, kernel_size=3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(48, 64, kernel_size=3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(64, 64, kernel_size=3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.Flatten(),
            nn.Linear(64 * 3 * 3, 128),
            nn.ReLU(inplace=True),
        )

        self.planner_mlp = nn.Sequential(
            nn.Linear(128 + 1, 96),
            nn.ReLU(inplace=True),
        )
        self.wp_head = nn.Linear(96, n_modes * n_waypoints * 2)
        self.mode_head = nn.Linear(96, n_modes)
        # Signed 2-DOF base control: [steer, accel_cmd] each in [-1, +1]
        self.ctrl_head = nn.Linear(96, 2)

        self.rl_head = ResidualPPOHead(in_dim=129, hid_dim=64)
        self.use_rl_residual = False

    def init_hidden(self, batch_size: int, device: torch.device) -> torch.Tensor:
        return torch.zeros(batch_size, self.bev_ch, self.bev_h, self.bev_w, device=device)

    def freeze_perception_and_planner(self) -> None:
        for name, p in self.named_parameters():
            p.requires_grad = name.startswith('rl_head.')

    def forward(
        self,
        img: torch.Tensor,
        speed: torch.Tensor,
        h_prev: torch.Tensor,
    ) -> Dict[str, torch.Tensor]:
        B = img.shape[0]
        feat = self.encoder(img)
        depth_probs = F.softmax(self.depth_head(feat), dim=1)
        ctx = self.ctx_head(feat)

        depth_pred = torch.sum(depth_probs * self.depth_bins.view(1, -1, 1, 1), dim=1, keepdim=True)
        frustum = (ctx.unsqueeze(2) * depth_probs.unsqueeze(1)).reshape(B, self.ctx_ch, -1)
        bev_raw = torch.matmul(frustum, self.lift_mat.t()).reshape(B, self.ctx_ch, self.bev_h, self.bev_w)

        bev_in = self.bev_pre(bev_raw)
        h_next = self.conv_gru(bev_in, h_prev)

        bev_logits = self.bev_decoder(h_next)
        bev_now_logits = bev_logits[:, :3]
        bev_fut_logits = bev_logits[:, 3:]

        z_bev = self.bev_pool(h_next)
        z_fuse = torch.cat([z_bev, speed], dim=1)
        p_feat = self.planner_mlp(z_fuse)

        wp_modes = self.wp_head(p_feat).reshape(B, self.n_modes, self.n_waypoints, 2)
        mode_logits = self.mode_head(p_feat)

        # Mutually-exclusive signed control: [steer_base, accel_base] in [-1, 1]
        sa_base = torch.tanh(self.ctrl_head(p_feat))
        delta_rl, rl_value = self.rl_head(z_fuse.detach())

        if self.use_rl_residual:
            sa_final = torch.clamp(sa_base + delta_rl, -1.0, 1.0)
        else:
            sa_final = sa_base

        steer = sa_final[:, 0:1]
        accel = sa_final[:, 1:2]
        thr = F.relu(accel)
        brk = F.relu(-accel)
        ctrl_out = torch.cat([steer, thr, brk], dim=1)

        return {
            'ctrl': ctrl_out,
            'sa_base': sa_base,
            'wp_modes': wp_modes,
            'mode_logits': mode_logits,
            'bev_now_logits': bev_now_logits,
            'bev_fut_logits': bev_fut_logits,
            'depth_pred': depth_pred,
            'z_fuse': z_fuse,
            'delta_rl': delta_rl,
            'rl_value': rl_value,
            'h_next': h_next,
        }


class Masar60V5OnnxWrapper(nn.Module):
    """Clean tuple-output wrapper for ONNX & offline Browser JS export."""
    def __init__(self, core: Masar60V5UnifiedNet):
        super().__init__()
        self.core = core

    def forward(self, img: torch.Tensor, speed: torch.Tensor, h_prev: torch.Tensor):
        out = self.core(img, speed, h_prev)
        bev_probs = torch.sigmoid(torch.cat([out['bev_now_logits'], out['bev_fut_logits']], dim=1))
        mode_probs = F.softmax(out['mode_logits'], dim=1)
        return out['ctrl'], out['wp_modes'], mode_probs, bev_probs, out['depth_pred'], out['h_next']


def _soft_dice_loss(logits: torch.Tensor, targets: torch.Tensor, eps: float = 1.0) -> torch.Tensor:
    probs = torch.sigmoid(logits)
    inter = (probs * targets).sum(dim=(0, 2, 3))
    denom = probs.sum(dim=(0, 2, 3)) + targets.sum(dim=(0, 2, 3))
    dice = (2.0 * inter + eps) / (denom + eps)
    return (1.0 - dice).mean()


def compute_v51_multitask_loss(
    out: Dict[str, torch.Tensor],
    gt_act: torch.Tensor,
    gt_wps: torch.Tensor,
    gt_bev_now: torch.Tensor,
    gt_bev_fut: torch.Tensor,
    gt_depth: torch.Tensor,
) -> Tuple[torch.Tensor, Dict[str, float]]:
    """
    V5.1 Multi-Task Loss:
      - Signed Control: SmoothL1 on steer + SmoothL1 on signed accel (thr - brk) with balanced brake focus
      - Multi-Modal Planning (MTP / Winner-Takes-All)
      - 3D BEV Current & Future Occupancy: Weighted BCE + Soft Dice Loss (boosts sparse Obstacle IoU!)
      - Metric Depth Supervision: SmoothL1
    """
    gt_steer = gt_act[:, 0]
    gt_accel = gt_act[:, 1] - gt_act[:, 2]  # mutually exclusive in [-1, 1]

    loss_steer = F.smooth_l1_loss(out['sa_base'][:, 0], gt_steer)
    # Mildly upweight braking samples (1.4x) without creating a positive-brake drift bias
    err_accel = F.smooth_l1_loss(out['sa_base'][:, 1], gt_accel, reduction='none')
    w_accel = torch.where(gt_accel < -0.05, 1.4, 1.0)
    loss_accel = (err_accel * w_accel).mean()
    loss_ctrl = 2.2 * loss_steer + 1.6 * loss_accel

    per_mode_err = torch.abs(out['wp_modes'] - gt_wps.unsqueeze(1)).mean(dim=(2, 3))
    best_mode = torch.argmin(per_mode_err, dim=1)
    loss_wp = per_mode_err.gather(1, best_mode.unsqueeze(1)).mean()
    loss_mode_ce = F.cross_entropy(out['mode_logits'], best_mode)
    loss_plan = 0.25 * loss_wp + 0.12 * loss_mode_ce

    pos_w_now = torch.tensor([1.0, 6.0, 8.0], device=gt_bev_now.device).view(1, 3, 1, 1)
    loss_bev_bce = F.binary_cross_entropy_with_logits(out['bev_now_logits'], gt_bev_now, pos_weight=pos_w_now)
    loss_bev_dice = _soft_dice_loss(out['bev_now_logits'][:, 1:], gt_bev_now[:, 1:])
    loss_bev_now = loss_bev_bce + 0.65 * loss_bev_dice

    pos_w_fut = torch.tensor([8.0, 8.0], device=gt_bev_fut.device).view(1, 2, 1, 1)
    loss_fut_bce = F.binary_cross_entropy_with_logits(out['bev_fut_logits'], gt_bev_fut, pos_weight=pos_w_fut)
    loss_fut_dice = _soft_dice_loss(out['bev_fut_logits'], gt_bev_fut)
    loss_bev_fut = loss_fut_bce + 0.65 * loss_fut_dice

    gt_depth_ds = F.interpolate(gt_depth.clamp(1.5, 36.0), size=(7, 12), mode='area')
    loss_depth = F.smooth_l1_loss(out['depth_pred'], gt_depth_ds) / 10.0

    total = loss_ctrl + loss_plan + 0.35 * loss_bev_now + 0.25 * loss_bev_fut + 0.20 * loss_depth
    return total, {
        'total': float(total.item()),
        'ctrl': float(loss_ctrl.item()),
        'plan': float(loss_plan.item()),
        'bev': float(loss_bev_now.item()),
        'fut': float(loss_bev_fut.item()),
        'depth': float(loss_depth.item()),
    }
