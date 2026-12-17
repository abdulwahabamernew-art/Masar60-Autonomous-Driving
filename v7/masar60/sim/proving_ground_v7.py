"""
Masar60 V7 Proving Ground — Right-Lane Keeping, Smart Overtaking & Traffic Signs
==============================================================================
Builds on `src.masar60_v5_env` (reusing track geometry, vehicle kinematics,
weather physics, and BEV ground truth) while upgrading:
  1. Right-lane cruising (+2.45m) with left-lane overtaking (-2.45m).
  2. Roadside 3D Traffic Signs ('speed_40', 'sharp_curve', 'crossing_zone').
  3. 128x72 RGB + metric depth rendering with sign projection.
"""

from __future__ import annotations

import math
from typing import Dict, List, Optional, Tuple
import cv2
import numpy as np

from src.masar60_v5_env import (
    Sim3D_V5,
    point_at_s,
    render_camera_v5,
    sample_track,
    wrap_angle,
)

SIGN_CLASSES = ["none", "speed_40", "sharp_curve", "crossing_zone"]
SIGN_COLORS_RGB = {
    "speed_40": (239, 68, 68),
    "sharp_curve": (245, 158, 11),
    "crossing_zone": (56, 189, 248),
}


def attach_traffic_signs(tr: dict, seed: int = 77) -> dict:
    """Attach roadside traffic signs to an existing V5 track dictionary."""
    rng = np.random.default_rng(seed + 101)
    total_len = tr["total_len"]
    signs: List[dict] = []

    # Crossing zone signs ahead of each crossing agent
    for a in tr["dynamic_agents"]:
        if a["kind"] == "crossing_agent":
            s_sign = (a["s0"] - 14.0) % total_len
            sx, sz, _ = point_at_s(tr, s_sign, tr["width"] * 0.5 + 1.1)
            signs.append({"kind": "crossing_zone", "id": 3, "s": float(s_sign), "x": sx, "z": sz})

    # Sharp curve signs where curvature peaks
    curv_abs = np.abs(tr["curv"])
    peak_indices = np.argsort(curv_abs)[-3:]
    for idx in peak_indices:
        s_sign = (tr["cum_s"][int(idx)] - 16.0) % total_len
        sx, sz, _ = point_at_s(tr, s_sign, tr["width"] * 0.5 + 1.1)
        signs.append({"kind": "sharp_curve", "id": 2, "s": float(s_sign), "x": sx, "z": sz})

    # Speed-40 signs at 2 well-spaced straights
    for frac in (0.18, 0.62):
        s_sign = float(total_len * (frac + rng.uniform(-0.03, 0.03))) % total_len
        sx, sz, _ = point_at_s(tr, s_sign, tr["width"] * 0.5 + 1.1)
        signs.append({"kind": "speed_40", "id": 1, "s": float(s_sign), "x": sx, "z": sz})

    tr["traffic_signs"] = signs
    return tr


def active_sign_ahead(sim: Sim3D_V5, max_dist: float = 28.0) -> Tuple[int, float]:
    """Return (sign_id, speed_limit_mps) for the closest traffic sign ahead."""
    signs = sim.tr.get("traffic_signs", [])
    if not signs:
        return 0, 20.0
    _, s_now, _, _ = sample_track(sim.tr, sim.x, sim.z)
    L = sim.tr["total_len"]
    best_id, best_ds = 0, 1e9
    for sg in signs:
        ds = ((sg["s"] - s_now + L * 0.5) % L) - L * 0.5
        if 0.5 < ds < max_dist and ds < best_ds:
            best_ds = ds
            best_id = int(sg["id"])
    if best_id == 1:
        return 1, 11.1  # 40 km/h
    if best_id == 2:
        return 2, 10.5
    if best_id == 3:
        return 3, 12.0
    return 0, 20.0


def oracle_action_v7(
    sim: Sim3D_V5,
    n_waypoints: int = 6,
    wp_dt: float = 0.30,
) -> Tuple[float, float, float, np.ndarray, float, int]:
    """
    Right-lane-keeping + left-lane-overtaking + traffic-sign-aware expert oracle.
    Returns (steer, throttle, brake, waypoints_ego[6,2], target_speed_mps, sign_id).
    """
    st = sim.state()
    tr = sim.tr
    s_now = st["along"]
    L = tr["total_len"]
    v_ego = st["speed"]

    sign_id, sign_cap = active_sign_ahead(sim)

    threats = []
    max_threat = 0.0
    for o in sim.all_obstacles():
        ds = ((o["s"] - s_now + L * 0.5) % L) - L * 0.5
        if -2.5 < ds < 40.0:
            v_obj = o.get("v_s", 0.0)
            rel_v = max(v_ego - v_obj, 2.0)
            ttc = float(np.clip(max(0.0, ds) / rel_v, 0.0, 2.8))
            if o["is_dynamic"] and o["amp"] > 0.0:
                lat_pred = o["lat0"] + o["amp"] * math.sin(o["omega"] * (sim.time_s + ttc) + o["phase"])
                lat_span = (min(o["lateral"], lat_pred, -o["amp"] * 0.85), max(o["lateral"], lat_pred, o["amp"] * 0.85))
            else:
                lat_span = (o["lateral"], o["lateral"])
            threats.append((ds, lat_span, o["radius"] + 1.05, o["is_dynamic"], v_obj))
            if 0.0 < ds < 28.0:
                max_threat = max(max_threat, float(np.clip((28.0 - ds) / 22.0, 0.0, 1.0)))

    # Right-lane preference (+2.45m), overtaking into left lane (-2.45m) when blocked
    cur_lat = st["lateral"]
    candidates = [-3.4, -2.45, -1.5, 0.0, 1.5, 2.45, 3.4]
    best_lat = 2.45
    best_cost = 1e9
    for c_lat in candidates:
        lane_pref = 0.32 * abs(c_lat - 2.45) + 0.25 * abs(c_lat - cur_lat)
        cost = lane_pref
        for ds, (lmin, lmax), clr, _, _ in threats:
            w_dist = 8.0 if ds <= 10.0 else float(np.exp(-(ds - 10.0) / 10.0) * 5.0)
            d_lat = 0.0 if (lmin <= c_lat <= lmax) else min(abs(c_lat - lmin), abs(c_lat - lmax))
            if d_lat < clr + 0.15:
                cost += 500.0 * w_dist * (clr + 0.15 - d_lat + 0.6)
            else:
                cost += 2.0 * w_dist / max(0.25, d_lat - clr)
        if cost < best_cost:
            best_cost = cost
            best_lat = c_lat

    speed_cap = min(19.5, sign_cap)
    for ds, (lmin, lmax), clr, is_dyn, v_obj in threats:
        if 0.0 < ds < 20.0:
            d_lat = 0.0 if (lmin <= best_lat <= lmax) else min(abs(best_lat - lmin), abs(best_lat - lmax))
            if d_lat < clr + 0.2:
                speed_cap = min(speed_cap, max(4.5, v_obj * 0.9 if is_dyn else 6.0))
                max_threat = 1.0

    lookahead = float(np.clip(3.8 + 0.36 * v_ego, 4.2, 12.0))
    tx, tz, _ = point_at_s(tr, s_now + lookahead, best_lat)
    alpha = wrap_angle(math.atan2(tx - st["x"], tz - st["z"]) - st["yaw"])
    delta_rad = math.atan2(2.0 * 2.6 * math.sin(alpha), max(3.0, lookahead))
    steer = float(np.clip(1.38 * delta_rad / 0.52, -1.0, 1.0))

    max_curv = 0.0
    for d in (8.0, 16.0, 24.0, 32.0):
        _, _, cidx = point_at_s(tr, s_now + d)
        max_curv = max(max_curv, abs(float(tr["curv"][cidx])))

    target_speed = float(np.clip(
        min(speed_cap, 19.5 - 240.0 * max_curv - 5.5 * obs_threat_val(max_threat) - 4.0 * abs(steer)),
        4.5, 19.5,
    ))
    err_v = target_speed - v_ego
    if err_v >= 0.0:
        throttle = float(np.clip(0.38 + 0.14 * err_v, 0.0, 1.0))
        brake = 0.0
    else:
        throttle = 0.0
        brake = float(np.clip((-err_v - 0.25) * 0.24, 0.0, 1.0))

    sy, cyaw = math.sin(st["yaw"]), math.cos(st["yaw"])
    wps = np.zeros((n_waypoints, 2), dtype=np.float32)
    v_plan = max(3.5, 0.5 * (v_ego + target_speed))
    for k in range(n_waypoints):
        t_k = (k + 1) * wp_dt
        blend = min(1.0, t_k / 1.1)
        lat_k = (1.0 - blend) * cur_lat + blend * best_lat
        wx, wz, _ = point_at_s(tr, s_now + v_plan * t_k, lat_k)
        dx, dz = wx - st["x"], wz - st["z"]
        wps[k, 0] = dx * cyaw - dz * sy
        wps[k, 1] = dx * sy + dz * cyaw

    return steer, throttle, brake, wps, target_speed, sign_id


def obs_threat_val(x: float) -> float:
    return float(np.clip(x, 0.0, 1.0))


def render_camera_v7(
    sim: Sim3D_V5,
    W: int = 128,
    H: int = 72,
    rng: Optional[np.random.Generator] = None,
) -> Tuple[np.ndarray, np.ndarray]:
    """Render 128x72 RGB + metric depth with roadside 3D traffic signs."""
    rgb, depth = render_camera_v5(sim, W=W, H=H, rng=rng, return_depth=True)
    signs = sim.tr.get("traffic_signs", [])
    if not signs:
        return rgb, depth

    cam_h, pitch = 1.45, 0.10
    fx = W * 0.68
    fy, cx, cy = fx, W * 0.5, H * 0.42
    sy, cyaw = math.sin(sim.yaw), math.cos(sim.yaw)
    sp, cp = math.sin(pitch), math.cos(pitch)

    for sg in signs:
        dx, dz = sg["x"] - sim.x, sg["z"] - sim.z
        x_c = dx * cyaw - dz * sy
        z_c = dx * sy + dz * cyaw
        y_p0 = -cam_h * cp + z_c * sp
        z_p = cam_h * sp + z_c * cp
        if z_p < 1.2 or z_p > 42.0:
            continue
        u0 = int(cx + fx * (x_c / z_p))
        v0 = int(cy - fy * (y_p0 / z_p))
        y_p1 = (2.4 - cam_h) * cp + z_c * sp
        v1 = int(cy - fy * (y_p1 / z_p))
        if u0 < -8 or u0 >= W + 8:
            continue
        pw = max(2, int(fx * 0.85 / z_p))
        cv2.line(rgb, (u0, v0), (u0, v1), (148, 163, 184), max(1, pw // 5))
        col = SIGN_COLORS_RGB[sg["kind"]]
        cv2.rectangle(rgb, (u0 - pw, v1 - pw), (u0 + pw, v1 + pw), col, -1)
        cv2.rectangle(rgb, (u0 - pw, v1 - pw), (u0 + pw, v1 + pw), (248, 250, 252), 1)
        cv2.rectangle(depth, (u0 - pw, v1 - pw), (u0 + pw, v0), float(z_p), -1)

    return rgb, depth
