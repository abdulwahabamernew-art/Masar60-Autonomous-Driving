"""
Masar60 V6.1 Final — Physics-Informed Real-World 3D BEV + ConvGRU (`Masar60V61RealNet`)
=======================================================================================
Upgrades over V6.0 Baseline:
  1. Exact Camera FOV Mask (`fov_mask`): derived geometrically from `lift_mat.sum(dim=1) > 0`
     so BEV loss and IoU are computed strictly inside CAM_FRONT's visible frustum (no blind-spot penalty).
  2. Physics-Informed Kinematic Residual Planner: combines a strong 32-dim `speed_emb` with
     kinematic constant-velocity prior (`x_kin = v * t`) + learned residual `[dx, dy]`, eliminating
     stationary drift (e.g., stopped at night red lights) while improving moving-scene ADE/FDE.
  3. Finer 24-Bin Metric Depth Lifting (1.5m..40m) with log-depth supervision for sharper near-field depth.
  4. Transfer-Learning Friendly Architecture: differential LR support (gentle backbone LR + fast head LR)
     and spatial dropout to preserve ImageNet real-world features for unseen scenes & external street photos.
"""

from __future__ import annotations
import math
from typing import Tuple
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.models as tv_models

IMG_W, IMG_H = 256, 144
FEAT_W, FEAT_H = 32, 18
BEV_H, BEV_W = 32, 32
X_MAX, Y_HALF = 40.0, 16.0
WP_TIMES = np.array([0.5, 1.0, 1.5, 2.0, 2.5, 3.0], dtype=np.float32)


def build_nuscenes_lift_matrix(
    K: np.ndarray,
    cam_R: np.ndarray,
    cam_t: np.ndarray,
    n_depth_bins: int = 24,
    d_min: float = 1.5,
    d_max: float = 40.0,
) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """Precompute geometric 2D-to-3D Lift-Splat matrix M_lift [1024, 24*18*32] and exact visible FOV mask [32, 32]."""
    fx, fy, cx, cy = float(K[0, 0]), float(K[1, 1]), float(K[0, 2]), float(K[1, 2])
    depth_bins = np.linspace(d_min, d_max, n_depth_bins, dtype=np.float32)
    n_frustum = n_depth_bins * FEAT_H * FEAT_W
    n_bev = BEV_H * BEV_W
    lift_mat = np.zeros((n_bev, n_frustum), dtype=np.float32)
    col_counts = np.zeros(n_bev, dtype=np.float32)

    u_centers = (np.arange(FEAT_W, dtype=np.float32) + 0.5) * (IMG_W / FEAT_W)
    v_centers = (np.arange(FEAT_H, dtype=np.float32) + 0.5) * (IMG_H / FEAT_H)

    for dk, d_val in enumerate(depth_bins):
        for vh in range(FEAT_H):
            y_c = (v_centers[vh] - cy) / fy * d_val
            for uw in range(FEAT_W):
                x_c = (u_centers[uw] - cx) / fx * d_val
                p_ego = cam_R @ np.array([x_c, y_c, d_val], dtype=np.float32) + cam_t
                x_ego, y_ego, z_ego = float(p_ego[0]), float(p_ego[1]), float(p_ego[2])
                if z_ego < -0.5 or z_ego > 3.5:
                    continue
                if x_ego < 0.0 or x_ego >= X_MAX or abs(y_ego) >= Y_HALF:
                    continue
                c_f = (0.5 - y_ego / (2.0 * Y_HALF)) * BEV_W - 0.5
                r_f = (1.0 - x_ego / X_MAX) * BEV_H - 0.5
                c0, r0 = int(math.floor(c_f)), int(math.floor(r_f))
                dc, dr = c_f - c0, r_f - r0
                f_idx = (dk * FEAT_H + vh) * FEAT_W + uw
                for dr_i, wr in ((0, 1.0 - dr), (1, dr)):
                    rr = r0 + dr_i
                    if 0 <= rr < BEV_H:
                        for dc_i, wc in ((0, 1.0 - dc), (1, dc)):
                            cc = c0 + dc_i
                            if 0 <= cc < BEV_W:
                                w = wr * wc
                                b_idx = rr * BEV_W + cc
                                lift_mat[b_idx, f_idx] += w
                                col_counts[b_idx] += w

    fov_mask = (col_counts > 0.05).astype(np.float32).reshape(BEV_H, BEV_W)
    lift_mat = lift_mat / np.maximum(1.0, col_counts)[:, None]
    return torch.from_numpy(lift_mat), torch.from_numpy(depth_bins), torch.from_numpy(fov_mask)


class ConvGRUCell(nn.Module):
    """Long-horizon stabilized 2D ConvGRU with GroupNorm for Temporal BEV Memory."""
    def __init__(self, in_ch: int, hid_ch: int):
        super().__init__()
        self.hid_ch = hid_ch
        self.gates = nn.Conv2d(in_ch + hid_ch, 2 * hid_ch, kernel_size=3, padding=1)
        self.cand = nn.Conv2d(in_ch + hid_ch, hid_ch, kernel_size=3, padding=1)
        self.norm = nn.GroupNorm(8, hid_ch)

    def forward(self, x: torch.Tensor, h_prev: torch.Tensor) -> torch.Tensor:
        zr = torch.sigmoid(self.gates(torch.cat([x, h_prev], dim=1)))
        z, r = zr[:, :self.hid_ch], zr[:, self.hid_ch:]
        h_tilde = torch.tanh(self.norm(self.cand(torch.cat([x, r * h_prev], dim=1))))
        return (1.0 - z) * h_prev + z * h_tilde


class Masar60V61RealNet(nn.Module):
    """V6.1 Vision-Only 3D BEV + Temporal ConvGRU + Physics-Informed Kinematic Residual Planner."""
    def __init__(
        self,
        K: np.ndarray,
        cam_R: np.ndarray,
        cam_t: np.ndarray,
        n_depth_bins: int = 24,
        ctx_ch: int = 32,
        bev_ch: int = 48,
        pretrained_backbone: bool = True,
    ):
        super().__init__()
        self.ctx_ch = ctx_ch
        self.bev_ch = bev_ch
        weights = tv_models.ResNet18_Weights.DEFAULT if pretrained_backbone else None
        base = tv_models.resnet18(weights=weights)
        # Stride-8 visual features: [B, 128, 18, 32] for [B, 3, 144, 256]
        self.encoder = nn.Sequential(
            base.conv1, base.bn1, base.relu, base.maxpool, base.layer1, base.layer2
        )
        self.depth_head = nn.Sequential(
            nn.Conv2d(128, 64, kernel_size=3, padding=1),
            nn.GroupNorm(8, 64),
            nn.ReLU(inplace=True),
            nn.Conv2d(64, n_depth_bins, kernel_size=1),
        )
        self.ctx_head = nn.Conv2d(128, ctx_ch, kernel_size=1)

        lift_mat, depth_bins, fov_mask = build_nuscenes_lift_matrix(K, cam_R, cam_t, n_depth_bins=n_depth_bins)
        self.register_buffer('lift_mat', lift_mat)
        self.register_buffer('depth_bins', depth_bins)
        self.register_buffer('fov_mask', fov_mask)
        self.register_buffer('wp_times', torch.from_numpy(WP_TIMES))

        self.bev_pre = nn.Sequential(
            nn.Conv2d(ctx_ch, bev_ch, kernel_size=3, padding=1),
            nn.GroupNorm(8, bev_ch),
            nn.ReLU(inplace=True),
        )
        self.conv_gru = ConvGRUCell(bev_ch, bev_ch)
        self.bev_decoder = nn.Sequential(
            nn.Conv2d(bev_ch, 32, kernel_size=3, padding=1),
            nn.GroupNorm(8, 32),
            nn.ReLU(inplace=True),
            nn.Dropout2d(0.15),
            nn.Conv2d(32, 2, kernel_size=1),
        )
        self.bev_pool = nn.Sequential(
            nn.Conv2d(bev_ch, 64, kernel_size=3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(64, 64, kernel_size=3, stride=2, padding=1),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d((2, 2)),
            nn.Flatten(),
        )
        self.speed_emb = nn.Sequential(
            nn.Linear(1, 32),
            nn.SiLU(inplace=True),
            nn.Linear(32, 32),
            nn.SiLU(inplace=True),
        )
        self.wp_head = nn.Sequential(
            nn.Linear(256 + 32, 128),
            nn.SiLU(inplace=True),
            nn.Dropout(0.15),
            nn.Linear(128, 6 * 2),
        )

    def forward_step(
        self, img: torch.Tensor, spd_mps: torch.Tensor, h_prev: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
        """
        img:     [B, 3, 144, 256] ImageNet-normalized RGB
        spd_mps: [B, 1] real vehicle speed in m/s
        h_prev:  [B, 48, 32, 32] previous temporal BEV state
        """
        B = img.shape[0]
        feat = self.encoder(img)
        depth_probs = F.softmax(self.depth_head(feat), dim=1)
        depth_pred = torch.sum(depth_probs * self.depth_bins.view(1, -1, 1, 1), dim=1)
        ctx = self.ctx_head(feat)

        frustum = (ctx.unsqueeze(2) * depth_probs.unsqueeze(1)).reshape(B, self.ctx_ch, -1)
        bev_raw = torch.matmul(frustum, self.lift_mat.t()).reshape(B, self.ctx_ch, BEV_H, BEV_W)
        h_next = self.conv_gru(self.bev_pre(bev_raw), h_prev)

        bev_logits = self.bev_decoder(h_next)

        # Physics-informed kinematic prior + learned residual trajectory
        spd_norm = spd_mps / 15.0
        s_feat = self.speed_emb(spd_norm)
        z_bev = self.bev_pool(h_next)
        wp_delta = self.wp_head(torch.cat([z_bev, s_feat], dim=1)).reshape(B, 6, 2)

        # Kinematic baseline: x_kin = speed_mps * t, y_kin = 0; gate residual when nearly stopped
        x_kin = spd_mps * self.wp_times.view(1, 6)
        y_kin = torch.zeros_like(x_kin)
        wp_kin = torch.stack([x_kin, y_kin], dim=-1)
        motion_gate = torch.clamp(0.15 + spd_mps / 2.5, 0.15, 1.0).view(B, 1, 1)
        wp_pred = wp_kin + motion_gate * wp_delta
        return bev_logits, wp_pred, depth_pred, h_next


class Masar60V61OnnxWrapper(nn.Module):
    """Clean ONNX wrapper outputting FOV-masked BEV probabilities, waypoints, depth, and next GRU state."""
    def __init__(self, core: Masar60V61RealNet):
        super().__init__()
        self.core = core

    def forward(self, img: torch.Tensor, spd_mps: torch.Tensor, h_prev: torch.Tensor):
        bev_logits, wp_pred, depth_pred, h_next = self.core.forward_step(img, spd_mps, h_prev)
        bev_probs = torch.sigmoid(bev_logits) * self.core.fov_mask.view(1, 1, BEV_H, BEV_W)
        return bev_probs, wp_pred, depth_pred, h_next


def masked_soft_dice_loss(logits: torch.Tensor, targets: torch.Tensor, fov_mask: torch.Tensor, eps: float = 1.0) -> torch.Tensor:
    probs = torch.sigmoid(logits) * fov_mask
    tgt = targets * fov_mask
    inter = (probs * tgt).sum(dim=(0, 2, 3))
    denom = probs.sum(dim=(0, 2, 3)) + tgt.sum(dim=(0, 2, 3))
    return (1.0 - (2.0 * inter + eps) / (denom + eps)).mean()


def compute_v61_loss(
    bev_logits: torch.Tensor,
    wp_pred: torch.Tensor,
    depth_pred: torch.Tensor,
    y_bev: torch.Tensor,
    y_wp: torch.Tensor,
    y_wpm: torch.Tensor,
    y_dep: torch.Tensor,
    y_dm: torch.Tensor,
    fov_mask: torch.Tensor,
) -> torch.Tensor:
    fm = fov_mask.view(1, 1, BEV_H, BEV_W)
    pos_w = torch.tensor([3.0, 6.0], device=bev_logits.device).view(1, 2, 1, 1)
    bce_map = F.binary_cross_entropy_with_logits(bev_logits, y_bev, pos_weight=pos_w, reduction='none')
    l_bev_bce = (bce_map * fm).sum() / (fm.sum() * bev_logits.shape[0] * 2.0).clamp(min=1.0)
    l_bev_dice = masked_soft_dice_loss(bev_logits, y_bev, fm)
    l_bev = l_bev_bce + 0.8 * l_bev_dice

    wp_err = F.smooth_l1_loss(wp_pred, y_wp, reduction='none').mean(dim=-1)
    l_wp = (wp_err * y_wpm).sum() / y_wpm.sum().clamp(min=1.0)

    # Log-depth + metric depth supervision for sharp near-field accuracy
    dep_gt = y_dep.clamp(1.5, 40.0)
    dep_l1 = F.smooth_l1_loss(depth_pred, dep_gt, reduction='none') / 8.0
    dep_log = F.smooth_l1_loss(torch.log(depth_pred.clamp(min=1.0)), torch.log(dep_gt), reduction='none')
    l_dep = ((dep_l1 + dep_log) * y_dm).sum() / y_dm.sum().clamp(min=1.0)

    return l_bev + 0.7 * l_wp + 0.6 * l_dep
