"""
Classical Computer Vision Baseline (Sobel Edges + IPM Homography)
=================================================================
Used in the V7 Ablation Study & live WebSim to benchmark Classical CV
against Deep 3D Lift-Splat BEV under Daylight, Night, and Night Fog.
"""

from __future__ import annotations

import math
from typing import Tuple
import cv2
import numpy as np


def sobel_ipm_bev(
    rgb: np.ndarray,
    bev_h: int = 24,
    bev_w: int = 24,
    z_max: float = 38.0,
    x_half: float = 12.0,
    cam_h: float = 1.45,
    pitch: float = 0.10,
    edge_thresh: float = 55.0,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Compute Classical Sobel edge map in camera space and warp onto a 24x24 BEV grid
    via Inverse Perspective Mapping (IPM) assuming a flat y=0 ground plane.
    Returns (ipm_rgb [bev_h, bev_w, 3], edge_mask [bev_h, bev_w] bool/float).
    """
    H, W = rgb.shape[:2]
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.hypot(gx, gy)

    fx = W * 0.68
    fy, cx, cy = fx, W * 0.5, H * 0.42
    sp, cp = math.sin(pitch), math.cos(pitch)

    ipm_rgb = np.zeros((bev_h, bev_w, 3), dtype=np.uint8)
    edge_mask = np.zeros((bev_h, bev_w), dtype=np.float32)
    hy = int(H * 0.42)

    for r in range(bev_h):
        z_ego = (1.0 - (r + 0.5) / bev_h) * z_max
        if z_ego < 1.8:
            continue
        yp = -cam_h * cp + z_ego * sp
        zp = cam_h * sp + z_ego * cp
        v = int(cy - fy * (yp / zp))
        if v < hy or v >= H - 1:
            continue
        for c in range(bev_w):
            x_ego = ((c + 0.5) / bev_w) * (2.0 * x_half) - x_half
            u = int(cx + fx * (x_ego / zp))
            if 1 <= u < W - 1:
                ipm_rgb[r, c] = rgb[v, u]
                if mag[v, u] > edge_thresh:
                    edge_mask[r, c] = 1.0
    return ipm_rgb, edge_mask


def compute_bev_iou(pred_mask: np.ndarray, gt_mask: np.ndarray, fov_mask: np.ndarray | None = None) -> float:
    """Compute binary IoU optionally restricted to the camera FOV mask."""
    p = pred_mask > 0.5
    g = gt_mask > 0.5
    if fov_mask is not None:
        m = fov_mask > 0.5
        p = p & m
        g = g & m
    inter = float(np.sum(p & g))
    union = float(np.sum(p | g))
    return inter / max(1.0, union)
