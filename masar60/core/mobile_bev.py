"""
Masar60 V7 — MobileBEV Unified Perception & Kinematic Residual Planning
========================================================================
Combines the closed-loop temporal 3D BEV architecture of V5.2 with:
  1. Depthwise Separable Convolutions + Squeeze-Excitation (6-8x fewer FLOPs than dense Conv2d).
  2. 24-bin Metric Depth with SmoothL1 + Log-Depth supervision (from V6.1).
  3. Geometric FOV-Masking for 3D BEV occupancy loss (from V6.1).
  4. Kinematic Residual Multi-Modal Trajectory Planner (MTP) + Target Speed head.
  5. Traffic Sign / Hazard Classification head (4 classes).
"""

from __future__ import annotations

import math
from typing import Dict, Tuple
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


class SEBlock(nn.Module):
    """Lightweight Squeeze-and-Excitation channel attention."""

    def __init__(self, channels: int, reduction: int = 4):
        super().__init__()
        mid = max(4, channels // reduction)
        self.fc1 = nn.Conv2d(channels, mid, kernel_size=1)
        self.fc2 = nn.Conv2d(mid, channels, kernel_size=1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        w = x.mean(dim=(2, 3), keepdim=True)
        w = F.relu(self.fc1(w), inplace=True)
        w = torch.sigmoid(self.fc2(w))
        return x * w


class DepthwiseSeparableConv(nn.Module):
    """MobileNet-style Depthwise + Pointwise convolution for real-time edge/browser inference."""

    def __init__(
        self,
        in_ch: int,
        out_ch: int,
        kernel_size: int = 3,
        stride: int = 1,
        padding: int = 1,
        use_bn: bool = True,
        act: bool = True,
        use_se: bool = False,
    ):
        super().__init__()
        self.dw = nn.Conv2d(
            in_ch, in_ch, kernel_size=kernel_size, stride=stride,
            padding=padding, groups=in_ch, bias=not use_bn,
        )
        self.bn1 = nn.BatchNorm2d(in_ch) if use_bn else nn.Identity()
        self.pw = nn.Conv2d(in_ch, out_ch, kernel_size=1, bias=not use_bn)
        self.bn2 = nn.BatchNorm2d(out_ch) if use_bn else nn.Identity()
        self.se = SEBlock(out_ch) if use_se else nn.Identity()
        self.act = nn.ReLU(inplace=True) if act else nn.Identity()

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.act(self.bn1(self.dw(x)))
        x = self.bn2(self.pw(x))
        x = self.se(x)
        return self.act(x)


class MobileConvGRUCell(nn.Module):
    """Efficient Depthwise-Separable 2D ConvGRU with GroupNorm for Temporal BEV Memory."""

    def __init__(self, in_ch: int, hid_ch: int):
        super().__init__()
        self.hid_ch = hid_ch
        self.gates = DepthwiseSeparableConv(in_ch + hid_ch, 2 * hid_ch, kernel_size=3, padding=1, use_bn=False, act=False)
        self.cand = DepthwiseSeparableConv(in_ch + hid_ch, hid_ch, kernel_size=3, padding=1, use_bn=False, act=False)
        self.norm_h = nn.GroupNorm(8, hid_ch)

    def forward(self, x: torch.Tensor, h_prev: torch.Tensor) -> torch.Tensor:
        xh = torch.cat([x, h_prev], dim=1)
        zr = torch.sigmoid(self.gates(xh))
        z, r = zr[:, :self.hid_ch], zr[:, self.hid_ch:]
        h_tilde = torch.tanh(self.norm_h(self.cand(torch.cat([x, r * h_prev], dim=1))))
        return (1.0 - z) * h_prev + z * h_tilde


def build_pinhole_lift_matrix_v7(
    img_w: int = 128,
    img_h: int = 72,
    feat_w: int = 16,
    feat_h: int = 9,
    n_depth_bins: int = 24,
    d_min: float = 1.5,
    d_max: float = 40.0,
    bev_h: int = 24,
    bev_w: int = 24,
    z_max: float = 38.0,
    x_half: float = 12.0,
    cam_h: float = 1.45,
    pitch: float = 0.10,
) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """
    Precompute geometric K^-1 Lift-Splat matrix [bev_h*bev_w, n_depth_bins*feat_h*feat_w]
    plus a binary BEV camera FOV visibility mask [1, 1, bev_h, bev_w].
    """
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

    fov_mask = (col_counts > 0).astype(np.float32).reshape(1, 1, bev_h, bev_w)
    lift_mat = lift_mat / np.maximum(1.0, col_counts)[:, None]
    return torch.from_numpy(lift_mat), torch.from_numpy(depth_bins), torch.from_numpy(fov_mask)


class Masar60V7MobileBEV(nn.Module):
    """
    V7 MobileBEV Architecture:
      Input: [B, 3, 72, 128] RGB + speed_mps [B, 1] + h_prev [B, 48, 24, 24]
      Outputs:
        - depth_pred: [B, 1, 9, 16] (24 bins, 1.5..40m)
        - bev_now_logits: [B, 3, 24, 24] (road, static, dynamic)
        - bev_fut_logits: [B, 2, 24, 24] (t+0.5s, t+1.0s)
        - wp_modes: [B, 3, 6, 2] Kinematic Residual MTP trajectories
        - mode_logits: [B, 3]
        - sign_logits: [B, 4] (none, speed_40, sharp_curve, crossing_zone)
        - target_speed_mps: [B, 1] recommended cruise speed
    """

    def __init__(
        self,
        img_w: int = 128,
        img_h: int = 72,
        n_depth_bins: int = 24,
        n_modes: int = 3,
        n_waypoints: int = 6,
        n_signs: int = 4,
        wp_dt: float = 0.30,
    ):
        super().__init__()
        self.img_w = img_w
        self.img_h = img_h
        self.feat_w = img_w // 8
        self.feat_h = img_h // 8
        self.n_depth_bins = n_depth_bins
        self.n_modes = n_modes
        self.n_waypoints = n_waypoints
        self.n_signs = n_signs
        self.bev_h, self.bev_w = 24, 24
        self.ctx_ch = 32
        self.bev_ch = 48

        # Stride-8 MobileNet-style Encoder with SE Attention
        self.encoder = nn.Sequential(
            nn.Conv2d(3, 24, kernel_size=3, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(24),
            nn.ReLU(inplace=True),
            DepthwiseSeparableConv(24, 48, kernel_size=3, stride=2, padding=1, use_se=True),
            DepthwiseSeparableConv(48, 64, kernel_size=3, stride=2, padding=1, use_se=True),
            DepthwiseSeparableConv(64, 80, kernel_size=3, stride=1, padding=1, use_se=True),
        )
        self.depth_head = nn.Conv2d(80, n_depth_bins, kernel_size=1)
        self.ctx_head = nn.Conv2d(80, self.ctx_ch, kernel_size=1)
        self.sign_head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(80, 32),
            nn.ReLU(inplace=True),
            nn.Linear(32, n_signs),
        )

        lift_mat, depth_bins, fov_mask = build_pinhole_lift_matrix_v7(
            img_w=img_w, img_h=img_h, feat_w=self.feat_w, feat_h=self.feat_h,
            n_depth_bins=n_depth_bins, bev_h=self.bev_h, bev_w=self.bev_w,
        )
        self.register_buffer("lift_mat", lift_mat)
        self.register_buffer("depth_bins", depth_bins)
        self.register_buffer("fov_mask", fov_mask)
        t_grid = torch.arange(1, n_waypoints + 1, dtype=torch.float32) * wp_dt
        self.register_buffer("wp_times", t_grid.view(1, 1, n_waypoints, 1))

        self.bev_pre = nn.Sequential(
            DepthwiseSeparableConv(self.ctx_ch, self.bev_ch, kernel_size=3, padding=1, use_bn=False, act=False),
            nn.GroupNorm(8, self.bev_ch),
            nn.ReLU(inplace=True),
        )
        self.conv_gru = MobileConvGRUCell(self.bev_ch, self.bev_ch)

        self.bev_decoder = nn.Sequential(
            DepthwiseSeparableConv(self.bev_ch, 32, kernel_size=3, padding=1, use_bn=False, act=True),
            nn.Conv2d(32, 5, kernel_size=1),
        )

        self.bev_pool = nn.Sequential(
            DepthwiseSeparableConv(self.bev_ch, 48, kernel_size=3, stride=2, padding=1, use_bn=False),
            DepthwiseSeparableConv(48, 64, kernel_size=3, stride=2, padding=1, use_bn=False),
            DepthwiseSeparableConv(64, 64, kernel_size=3, stride=2, padding=1, use_bn=False),
            nn.Flatten(),
            nn.Linear(64 * 3 * 3, 128),
            nn.ReLU(inplace=True),
        )
        self.speed_embed = nn.Sequential(
            nn.Linear(1, 32),
            nn.ReLU(inplace=True),
        )
        self.planner_mlp = nn.Sequential(
            nn.Linear(128 + 32, 96),
            nn.ReLU(inplace=True),
        )
        self.wp_res_head = nn.Linear(96, n_modes * n_waypoints * 2)
        self.mode_head = nn.Linear(96, n_modes)
        self.speed_head = nn.Linear(96, 1)

    def init_hidden(self, batch_size: int, device: torch.device) -> torch.Tensor:
        return torch.zeros(batch_size, self.bev_ch, self.bev_h, self.bev_w, device=device)

    def forward(
        self,
        img: torch.Tensor,
        speed_mps: torch.Tensor,
        h_prev: torch.Tensor,
    ) -> Dict[str, torch.Tensor]:
        B = img.shape[0]
        feat = self.encoder(img)
        depth_probs = F.softmax(self.depth_head(feat), dim=1)
        ctx = self.ctx_head(feat)
        sign_logits = self.sign_head(feat)

        depth_pred = torch.sum(depth_probs * self.depth_bins.view(1, -1, 1, 1), dim=1, keepdim=True)
        frustum = (ctx.unsqueeze(2) * depth_probs.unsqueeze(1)).reshape(B, self.ctx_ch, -1)
        bev_raw = torch.matmul(frustum, self.lift_mat.t()).reshape(B, self.ctx_ch, self.bev_h, self.bev_w)

        bev_in = self.bev_pre(bev_raw)
        h_next = self.conv_gru(bev_in, h_prev)

        bev_logits = self.bev_decoder(h_next)
        bev_now_logits = bev_logits[:, :3]
        bev_fut_logits = bev_logits[:, 3:]

        z_bev = self.bev_pool(h_next)
        speed_norm = torch.clamp(speed_mps / 22.0, 0.0, 1.2)
        z_spd = self.speed_embed(speed_norm)
        p_feat = self.planner_mlp(torch.cat([z_bev, z_spd], dim=1))

        # Kinematic Residual Waypoints: forward motion prior + learned lateral/longitudinal residual
        wp_res = self.wp_res_head(p_feat).reshape(B, self.n_modes, self.n_waypoints, 2)
        z_kin = speed_mps.view(B, 1, 1, 1) * self.wp_times
        motion_gate = torch.clamp(speed_mps / 2.0, 0.15, 1.0).view(B, 1, 1, 1)
        wp_kin = torch.cat([torch.zeros_like(z_kin), z_kin], dim=-1)
        wp_modes = wp_kin + motion_gate * wp_res

        mode_logits = self.mode_head(p_feat)
        target_speed_mps = 22.0 * torch.sigmoid(self.speed_head(p_feat))

        return {
            "wp_modes": wp_modes,
            "mode_logits": mode_logits,
            "bev_now_logits": bev_now_logits,
            "bev_fut_logits": bev_fut_logits,
            "depth_pred": depth_pred,
            "sign_logits": sign_logits,
            "target_speed_mps": target_speed_mps,
            "h_next": h_next,
        }


class Masar60V7OnnxWrapper(nn.Module):
    """ONNX-exportable wrapper for ONNX Runtime Web (WebGL / WebGPU / WASM)."""

    def __init__(self, core: Masar60V7MobileBEV):
        super().__init__()
        self.core = core

    def forward(self, img: torch.Tensor, speed_mps: torch.Tensor, h_prev: torch.Tensor):
        out = self.core(img, speed_mps, h_prev)
        bev_probs = torch.sigmoid(torch.cat([out["bev_now_logits"], out["bev_fut_logits"]], dim=1))
        mode_probs = F.softmax(out["mode_logits"], dim=1)
        sign_probs = F.softmax(out["sign_logits"], dim=1)
        return (
            out["wp_modes"],
            mode_probs,
            bev_probs,
            out["depth_pred"],
            sign_probs,
            out["target_speed_mps"],
            out["h_next"],
        )


def _masked_soft_dice(logits: torch.Tensor, targets: torch.Tensor, mask: torch.Tensor, eps: float = 1.0) -> torch.Tensor:
    probs = torch.sigmoid(logits) * mask
    tgt = targets * mask
    inter = (probs * tgt).sum(dim=(0, 2, 3))
    denom = probs.sum(dim=(0, 2, 3)) + tgt.sum(dim=(0, 2, 3))
    dice = (2.0 * inter + eps) / (denom + eps)
    return (1.0 - dice).mean()


def compute_v7_multitask_loss(
    out: Dict[str, torch.Tensor],
    fov_mask: torch.Tensor,
    gt_wps: torch.Tensor,
    gt_target_speed: torch.Tensor,
    gt_bev_now: torch.Tensor,
    gt_bev_fut: torch.Tensor,
    gt_depth: torch.Tensor,
    gt_sign: torch.Tensor,
) -> Tuple[torch.Tensor, Dict[str, float]]:
    """
    V7 Multi-Task Loss combining FOV-masked BEV, SmoothL1+Log-Depth,
    Kinematic Residual MTP Waypoints, Target Speed, and Traffic Sign classification.
    """
    per_mode_err = torch.abs(out["wp_modes"] - gt_wps.unsqueeze(1)).mean(dim=(2, 3))
    best_mode = torch.argmin(per_mode_err, dim=1)
    loss_wp = per_mode_err.gather(1, best_mode.unsqueeze(1)).mean()
    loss_mode_ce = F.cross_entropy(out["mode_logits"], best_mode)
    loss_spd = F.smooth_l1_loss(out["target_speed_mps"], gt_target_speed) / 5.0
    loss_plan = 0.65 * loss_wp + 0.18 * loss_mode_ce + 0.25 * loss_spd

    pos_w_now = torch.tensor([1.0, 6.0, 8.0], device=gt_bev_now.device).view(1, 3, 1, 1)
    bce_now = F.binary_cross_entropy_with_logits(out["bev_now_logits"], gt_bev_now, pos_weight=pos_w_now, reduction="none")
    loss_bev_bce = (bce_now * fov_mask).sum() / (fov_mask.sum() * 3.0 + 1e-5)
    loss_bev_dice = _masked_soft_dice(out["bev_now_logits"][:, 1:], gt_bev_now[:, 1:], fov_mask)
    loss_bev_now = loss_bev_bce + 0.65 * loss_bev_dice

    pos_w_fut = torch.tensor([8.0, 8.0], device=gt_bev_fut.device).view(1, 2, 1, 1)
    bce_fut = F.binary_cross_entropy_with_logits(out["bev_fut_logits"], gt_bev_fut, pos_weight=pos_w_fut, reduction="none")
    loss_fut_bce = (bce_fut * fov_mask).sum() / (fov_mask.sum() * 2.0 + 1e-5)
    loss_fut_dice = _masked_soft_dice(out["bev_fut_logits"], gt_bev_fut, fov_mask)
    loss_bev_fut = loss_fut_bce + 0.65 * loss_fut_dice

    gt_depth_ds = F.interpolate(gt_depth.clamp(1.5, 40.0), size=out["depth_pred"].shape[-2:], mode="area")
    loss_l1_d = F.smooth_l1_loss(out["depth_pred"], gt_depth_ds) / 10.0
    loss_log_d = F.smooth_l1_loss(torch.log(out["depth_pred"].clamp(min=1.0)), torch.log(gt_depth_ds.clamp(min=1.0)))
    loss_depth = loss_l1_d + 0.5 * loss_log_d

    sign_weights = torch.tensor([0.35, 2.5, 2.5, 2.5], device=gt_sign.device)
    loss_sign = F.cross_entropy(out["sign_logits"], gt_sign, weight=sign_weights)

    total = loss_plan + 0.40 * loss_bev_now + 0.25 * loss_bev_fut + 0.30 * loss_depth + 0.35 * loss_sign
    return total, {
        "total": float(total.item()),
        "plan": float(loss_plan.item()),
        "bev": float(loss_bev_now.item()),
        "fut": float(loss_bev_fut.item()),
        "depth": float(loss_depth.item()),
        "sign": float(loss_sign.item()),
    }
