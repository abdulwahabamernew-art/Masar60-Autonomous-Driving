"""
Masar60 V6 — Real-World 3D BEV + ConvGRU Architecture (`Masar60V6RealNet`)
==========================================================================
Bridges Masar60 V5's Lift-Splat 3D BEV + Temporal ConvGRU architecture to real-world
nuScenes CAM_FRONT imagery (256x144, exact 16:9 ratio) using actual vehicle camera
calibration (K, R, t). Runs 100% Vision-Only at inference (LiDAR depth used solely as
training supervision).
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


def build_nuscenes_lift_matrix(
    K: np.ndarray,
    cam_R: np.ndarray,
    cam_t: np.ndarray,
    n_depth_bins: int = 16,
    d_min: float = 2.0,
    d_max: float = 40.0,
) -> Tuple[torch.Tensor, torch.Tensor]:
    """Precompute exact geometric 2D-to-3D Lift-Splat matrix M_lift [1024, 9216] from nuScenes calibration."""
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

    lift_mat = lift_mat / np.maximum(1.0, col_counts)[:, None]
    return torch.from_numpy(lift_mat), torch.from_numpy(depth_bins)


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


class Masar60V6RealNet(nn.Module):
    """Vision-Only 3D BEV Occupancy + Trajectory Forecasting + Metric Depth network for nuScenes."""
    def __init__(
        self,
        K: np.ndarray,
        cam_R: np.ndarray,
        cam_t: np.ndarray,
        n_depth_bins: int = 16,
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
        self.depth_head = nn.Conv2d(128, n_depth_bins, kernel_size=1)
        self.ctx_head = nn.Conv2d(128, ctx_ch, kernel_size=1)

        lift_mat, depth_bins = build_nuscenes_lift_matrix(K, cam_R, cam_t, n_depth_bins=n_depth_bins)
        self.register_buffer('lift_mat', lift_mat)
        self.register_buffer('depth_bins', depth_bins)

        self.bev_pre = nn.Sequential(
            nn.Conv2d(ctx_ch, bev_ch, kernel_size=3, padding=1),
            nn.GroupNorm(8, bev_ch),
            nn.ReLU(inplace=True),
        )
        self.conv_gru = ConvGRUCell(bev_ch, bev_ch)
        self.bev_decoder = nn.Sequential(
            nn.Conv2d(bev_ch, 32, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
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
        self.wp_head = nn.Sequential(
            nn.Linear(256 + 1, 128),
            nn.ReLU(inplace=True),
            nn.Linear(128, 6 * 2),
        )

    def forward_step(
        self, img: torch.Tensor, spd: torch.Tensor, h_prev: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
        B = img.shape[0]
        feat = self.encoder(img)
        depth_probs = F.softmax(self.depth_head(feat), dim=1)
        depth_pred = torch.sum(depth_probs * self.depth_bins.view(1, -1, 1, 1), dim=1)
        ctx = self.ctx_head(feat)

        frustum = (ctx.unsqueeze(2) * depth_probs.unsqueeze(1)).reshape(B, self.ctx_ch, -1)
        bev_raw = torch.matmul(frustum, self.lift_mat.t()).reshape(B, self.ctx_ch, BEV_H, BEV_W)
        h_next = self.conv_gru(self.bev_pre(bev_raw), h_prev)

        bev_logits = self.bev_decoder(h_next)
        wp_pred = self.wp_head(torch.cat([self.bev_pool(h_next), spd], dim=1)).reshape(B, 6, 2)
        return bev_logits, wp_pred, depth_pred, h_next


class Masar60V6OnnxWrapper(nn.Module):
    """Clean ONNX export wrapper outputting BEV probabilities, waypoints, depth, and next GRU state."""
    def __init__(self, core: Masar60V6RealNet):
        super().__init__()
        self.core = core

    def forward(self, img: torch.Tensor, spd: torch.Tensor, h_prev: torch.Tensor):
        bev_logits, wp_pred, depth_pred, h_next = self.core.forward_step(img, spd, h_prev)
        return torch.sigmoid(bev_logits), wp_pred, depth_pred, h_next


def soft_dice_loss(logits: torch.Tensor, targets: torch.Tensor, eps: float = 1.0) -> torch.Tensor:
    probs = torch.sigmoid(logits)
    inter = (probs * targets).sum(dim=(0, 2, 3))
    denom = probs.sum(dim=(0, 2, 3)) + targets.sum(dim=(0, 2, 3))
    return (1.0 - (2.0 * inter + eps) / (denom + eps)).mean()


def compute_v6_loss(
    bev_logits: torch.Tensor,
    wp_pred: torch.Tensor,
    depth_pred: torch.Tensor,
    y_bev: torch.Tensor,
    y_wp: torch.Tensor,
    y_wpm: torch.Tensor,
    y_dep: torch.Tensor,
    y_dm: torch.Tensor,
) -> torch.Tensor:
    pos_w = torch.tensor([6.0, 12.0], device=bev_logits.device).view(1, 2, 1, 1)
    l_bev = F.binary_cross_entropy_with_logits(bev_logits, y_bev, pos_weight=pos_w) + 0.7 * soft_dice_loss(bev_logits, y_bev)
    wp_err = F.smooth_l1_loss(wp_pred, y_wp, reduction='none').mean(dim=-1)
    l_wp = (wp_err * y_wpm).sum() / y_wpm.sum().clamp(min=1.0)
    dep_err = F.smooth_l1_loss(depth_pred, y_dep.clamp(2.0, 40.0), reduction='none')
    l_dep = (dep_err * y_dm).sum() / y_dm.sum().clamp(min=1.0) / 10.0
    return l_bev + 0.6 * l_wp + 0.5 * l_dep
