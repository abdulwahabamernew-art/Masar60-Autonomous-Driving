"""
Pure-Pursuit Waypoint Tracker + BEV Safety Shield
=================================================
Decouples high-frequency vehicle control from neural perception:
  - Tracks predicted ego-frame MTP waypoints via Pure Pursuit.
  - Checks forward corridor occupancy in the 24x24 BEV map (static + dynamic)
    to trigger smooth emergency braking if an obstacle blocks the path.
"""

from __future__ import annotations

import math
from typing import Tuple
import numpy as np


class PurePursuitSafetyController:
    """Tracks neural waypoints and enforces a BEV-grounded longitudinal safety shield."""

    def __init__(self, wheelbase_m: float = 2.6, max_steer_rad: float = 0.52):
        self.wheelbase_m = wheelbase_m
        self.max_steer_rad = max_steer_rad

    def compute_control(
        self,
        waypoints_ego: np.ndarray,
        target_speed_mps: float,
        current_speed_mps: float,
        bev_probs: np.ndarray | None = None,
    ) -> Tuple[float, float, float]:
        """
        Compute (steer, throttle, brake) from ego-frame waypoints [N, 2]
        and optional 5x24x24 BEV probability tensor.
        """
        lookahead = float(np.clip(3.6 + 0.35 * current_speed_mps, 4.0, 11.5))
        tgt = waypoints_ego[-1]
        for wp in waypoints_ego:
            if math.hypot(float(wp[0]), float(wp[1])) >= lookahead:
                tgt = wp
                break

        tx, tz = float(tgt[0]), max(0.5, float(tgt[1]))
        dist = max(2.5, math.hypot(tx, tz))
        alpha = math.atan2(tx, tz)
        delta = math.atan2(2.0 * self.wheelbase_m * math.sin(alpha), dist)
        steer = float(np.clip(1.35 * delta / self.max_steer_rad, -1.0, 1.0))

        safe_speed = float(target_speed_mps)
        if bev_probs is not None:
            # Check center corridor (cols 10..13, rows 15..22 -> z in ~2..14m)
            stat_occ = float(np.max(bev_probs[1, 15:23, 10:14]))
            dyn_occ = float(np.max(bev_probs[2, 14:23, 10:14]))
            hazard = max(stat_occ, dyn_occ)
            if hazard > 0.65:
                safe_speed = min(safe_speed, 3.5)
            elif hazard > 0.45:
                safe_speed = min(safe_speed, 7.5)

        err_v = safe_speed - current_speed_mps
        if err_v >= 0.0:
            throttle = float(np.clip(0.35 + 0.14 * err_v, 0.0, 1.0))
            brake = 0.0
        else:
            throttle = 0.0
            brake = float(np.clip((-err_v - 0.25) * 0.25, 0.0, 1.0))

        return steer, throttle, brake
