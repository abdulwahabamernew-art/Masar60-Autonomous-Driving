"""
Masar60 V5 — Unified 3D Dynamic Environment, Domain Randomization & Multi-Modal Ground Truth
=============================================================================================
Built strictly compatible with Masar60 V4's track geometry, bicycle kinematics, and pinhole
camera intrinsics (fx=fy=0.68*W, cx=0.5*W, cy=0.42*H, cam_h=1.45m, pitch=0.10rad), while
adding:
  1. Dynamic Obstacles: Moving traffic vehicles (along-track velocity) + Lateral crossing agents.
  2. Physically-Grounded Domain Randomization: Beer-Lambert depth fog, Daylight/Sunset/Fog/Night
     + Headlight cone, road/curb color jitter, road shadows, Gaussian noise, motion blur.
  3. Multi-Modal Ground Truth: Exact Z-buffer Depth Map, 3-channel ego-centric 3D BEV Occupancy
     (road, static, dynamic), Future BEV Dynamic Occupancy (t+0.5s, t+1.0s), and 6 Future Waypoints.
  4. Dynamic TTC Oracle: Time-to-Collision forecasting + Pure Pursuit geometric steering.
"""

from __future__ import annotations
import math
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
import numpy as np
import cv2


# ---------------------------------------------------------------------------
# 1. Track Geometry (Exact V4 Compatibility + Dynamic Agents)
# ---------------------------------------------------------------------------
TRACK_PRESETS = {
    'train_chicane':    (75.0, 58.0, [(2, 0.16, 0.3), (3, 0.14, 1.1), (4, 0.08, 2.0)]),
    'train_serpent':    (82.0, 54.0, [(2, 0.12, 1.2), (3, 0.18, 0.4), (5, 0.07, 0.8)]),
    'train_clover':     (72.0, 68.0, [(3, 0.17, 0.0), (4, 0.12, 0.9), (2, 0.09, 2.2)]),
    'train_switchback': (86.0, 60.0, [(2, 0.18, 0.7), (4, 0.13, 1.5), (5, 0.06, 2.5)]),
    'test_gauntlet':    (78.0, 62.0, [(2, 0.15, 2.1), (3, 0.16, 1.8), (4, 0.10, 0.5)]),
    'test_s_ridge':     (84.0, 56.0, [(2, 0.14, 0.2), (3, 0.15, 2.4), (5, 0.08, 1.4)]),
}

TRAIN_TRACKS = ['train_chicane', 'train_serpent', 'train_clover', 'train_switchback']
TEST_TRACKS = ['test_gauntlet', 'test_s_ridge']


def wrap_angle(a: float) -> float:
    return (a + math.pi) % (2.0 * math.pi) - math.pi


def sample_track(tr: dict, x: float, z: float) -> Tuple[int, float, float, float]:
    p = np.array([x, z], dtype=np.float64)
    idx = int(np.argmin(np.sum((tr['pts'] - p) ** 2, axis=1)))
    rel = p - tr['pts'][idx]
    proj = float(np.clip(np.dot(rel, tr['tangents'][idx]), 0.0, tr['seg_lens'][idx]))
    along = float(tr['cum_s'][idx] + proj)
    lat = float(np.dot(rel, tr['normals'][idx]))
    return idx, along, lat, float(tr['yaws'][idx])


def point_at_s(tr: dict, s_val: float, lat_offset: float = 0.0) -> Tuple[float, float, int]:
    s_val = s_val % tr['total_len']
    idx = int(np.searchsorted(tr['cum_s'], s_val, side='right') - 1) % len(tr['pts'])
    frac = (s_val - tr['cum_s'][idx]) / max(1e-6, tr['seg_lens'][idx])
    base = tr['pts'][idx] + tr['diffs'][idx] * frac + tr['normals'][idx] * lat_offset
    return float(base[0]), float(base[1]), idx


def make_track_v5(
    name: str,
    seed: int = 42,
    n_pts: int = 240,
    width: float = 11.0,
    n_static: int = 10,
    n_traffic: int = 5,
    n_crossing: int = 3,
) -> dict:
    """Create a V5 track with exact V4 centerline geometry + well-spaced static & dynamic agents."""
    rng = np.random.default_rng(seed)
    t = np.linspace(0.0, 2.0 * math.pi, n_pts, endpoint=False)
    rx, rz, harms = TRACK_PRESETS[name]
    r = np.ones_like(t)
    for k, amp, phase in harms:
        r += amp * np.sin(k * t + phase)
    x = rx * np.sin(t) * r
    z = rz * np.cos(t) * r
    pts = np.stack([x, z], axis=1)
    nxt = np.roll(pts, -1, axis=0)
    diffs = nxt - pts
    seg_lens = np.linalg.norm(diffs, axis=1)
    cum_s = np.concatenate([[0.0], np.cumsum(seg_lens[:-1])])
    total_len = float(np.sum(seg_lens))
    tangents = diffs / seg_lens[:, None]
    normals = np.stack([tangents[:, 1], -tangents[:, 0]], axis=1)
    yaws = np.arctan2(tangents[:, 0], tangents[:, 1])

    prev_t = np.roll(tangents, 3, axis=0)
    next_t = np.roll(tangents, -3, axis=0)
    cross = prev_t[:, 0] * next_t[:, 1] - prev_t[:, 1] * next_t[:, 0]
    dot = np.clip(np.sum(prev_t * next_t, axis=1), -1.0, 1.0)
    curv = np.arctan2(cross, dot) / np.maximum(1e-3, 6.0 * seg_lens)

    tr = {
        'name': name, 'pts': pts, 'diffs': diffs, 'seg_lens': seg_lens, 'cum_s': cum_s,
        'total_len': total_len, 'tangents': tangents, 'normals': normals,
        'yaws': yaws, 'curv': curv, 'width': width,
        'static_obstacles': [], 'dynamic_agents': [],
    }

    # --- Static obstacles (well-spaced along track) ---
    kinds = ['cone', 'barrier', 'barrel']
    lane_choices = [-2.9, -1.9, 1.9, 2.9]
    static_s_list = []
    for i in range(n_static):
        s_at = total_len * (0.08 + 0.84 * (i + 0.5) / max(1, n_static))
        static_s_list.append(s_at)
        lane = lane_choices[(i + int(rng.integers(0, 2))) % len(lane_choices)]
        ox, oz, idx = point_at_s(tr, s_at, lane)
        kind = kinds[int(rng.integers(0, len(kinds)))]
        rad = 1.00 if kind == 'barrier' else 0.62
        tr['static_obstacles'].append({
            'kind': kind, 'is_dynamic': False,
            'x': ox, 'z': oz, 's': float(s_at), 'lateral': float(lane),
            'radius': rad, 'yaw': float(yaws[idx]),
        })

    # --- Moving Traffic Vehicles (cruise along track in left or right lane) ---
    traffic_colors = [
        (40, 80, 210),   # red (BGR)
        (210, 140, 35),  # blue/cyan
        (50, 185, 90),   # green
        (190, 195, 205), # silver
        (35, 165, 230),  # amber
    ]
    for i in range(n_traffic):
        s_init = total_len * (0.10 + 0.80 * (i + 0.5) / max(1, n_traffic))
        lane = -2.45 if (i % 2 == 0) else 2.45
        speed_v = float(rng.uniform(4.2, 7.2))
        ox, oz, idx = point_at_s(tr, s_init, lane)
        tr['dynamic_agents'].append({
            'kind': 'traffic_car', 'is_dynamic': True,
            's0': float(s_init), 's': float(s_init), 'v_s': speed_v,
            'lat0': float(lane), 'lateral': float(lane),
            'amp': 0.0, 'omega': 0.0, 'phase': 0.0,
            'x': ox, 'z': oz, 'yaw': float(yaws[idx]),
            'radius': 1.15, 'color_bgr': traffic_colors[i % len(traffic_colors)],
        })

    # --- Lateral Crossing Obstacles (spaced >= 18m away from static obstacles) ---
    for j in range(n_crossing):
        s_base = total_len * (0.16 + 0.70 * (j + 0.5) / max(1, n_crossing))
        # Shift if too close to any static obstacle so both lanes are never simultaneously trapped
        s_at = s_base
        for _ in range(12):
            min_d = min(abs(((s_at - ss + total_len / 2.0) % total_len) - total_len / 2.0) for ss in static_s_list) if static_s_list else 999.0
            if min_d >= 18.0:
                break
            s_at = (s_at + 11.0) % total_len
        amp = float(rng.uniform(1.05, 1.35))
        omega = float(rng.uniform(0.50, 0.80))
        phase = float(rng.uniform(0.0, 2.0 * math.pi))
        lat0 = 0.0
        lat_init = lat0 + amp * math.sin(phase)
        ox, oz, idx = point_at_s(tr, s_at, lat_init)
        tr['dynamic_agents'].append({
            'kind': 'crossing_agent', 'is_dynamic': True,
            's0': float(s_at), 's': float(s_at), 'v_s': 0.0,
            'lat0': lat0, 'lateral': float(lat_init),
            'amp': amp, 'omega': omega, 'phase': phase,
            'x': ox, 'z': oz, 'yaw': float(yaws[idx]),
            'radius': 0.72, 'color_bgr': (20, 225, 255),
        })

    return tr


# ---------------------------------------------------------------------------
# 2. Domain Randomization & Weather Profiles (Physically Grounded)
# ---------------------------------------------------------------------------
@dataclass
class WeatherProfile:
    name: str
    sky_bgr: Tuple[int, int, int]
    ground_bgr: Tuple[int, int, int]
    road_bgr: Tuple[int, int, int]
    fog_bgr: Tuple[int, int, int]
    fog_beta: float               # Beer-Lambert extinction coeff (m^-1)
    ambient_gain: float           # Global lighting multiplier
    headlight_strength: float     # >0 for night/twilight headlight cone
    noise_std: float              # Gaussian sensor noise std (0..255 scale)
    motion_blur_k: int            # 0 or 3 (horizontal motion blur kernel)
    shadow_bands: List[Tuple[float, float]] = field(default_factory=list)


def sample_weather(mode: str = 'random', rng: Optional[np.random.Generator] = None) -> WeatherProfile:
    """Return a deterministic or randomized physically-grounded weather profile."""
    if rng is None:
        rng = np.random.default_rng(42)

    if mode == 'random':
        # Note: 'night_fog' is RESERVED for OOD stress testing!
        mode = str(rng.choice(['daylight', 'sunset', 'overcast_fog', 'night'], p=[0.35, 0.25, 0.25, 0.15]))

    def jitter_col(c, amt=12):
        return tuple(int(np.clip(v + rng.integers(-amt, amt + 1), 0, 255)) for v in c)

    shadows = []
    if mode in ('daylight', 'sunset'):
        for _ in range(int(rng.integers(2, 6))):
            s_start = float(rng.uniform(0.0, 500.0))
            shadows.append((s_start, s_start + float(rng.uniform(4.0, 12.0))))

    if mode == 'daylight':
        return WeatherProfile(
            name='daylight',
            sky_bgr=jitter_col((228, 205, 175), 14),
            ground_bgr=jitter_col((82, 128, 86), 14),
            road_bgr=jitter_col((72, 68, 64), 10),
            fog_bgr=(215, 210, 205),
            fog_beta=float(rng.uniform(0.0, 0.006)),
            ambient_gain=float(rng.uniform(0.95, 1.08)),
            headlight_strength=0.0,
            noise_std=float(rng.uniform(1.0, 3.0)),
            motion_blur_k=0,
            shadow_bands=shadows,
        )
    if mode == 'sunset':
        return WeatherProfile(
            name='sunset',
            sky_bgr=jitter_col((115, 145, 225), 15),
            ground_bgr=jitter_col((58, 92, 96), 12),
            road_bgr=jitter_col((62, 58, 72), 10),
            fog_bgr=(130, 155, 215),
            fog_beta=float(rng.uniform(0.008, 0.018)),
            ambient_gain=float(rng.uniform(0.82, 0.96)),
            headlight_strength=0.25,
            noise_std=float(rng.uniform(1.5, 4.0)),
            motion_blur_k=0,
            shadow_bands=shadows,
        )
    if mode == 'overcast_fog':
        return WeatherProfile(
            name='overcast_fog',
            sky_bgr=jitter_col((195, 198, 200), 10),
            ground_bgr=jitter_col((86, 108, 88), 10),
            road_bgr=jitter_col((78, 78, 80), 8),
            fog_bgr=(195, 198, 200),
            fog_beta=float(rng.uniform(0.025, 0.042)),
            ambient_gain=float(rng.uniform(0.85, 0.95)),
            headlight_strength=0.15,
            noise_std=float(rng.uniform(2.0, 5.0)),
            motion_blur_k=0,
            shadow_bands=[],
        )
    if mode == 'night':
        return WeatherProfile(
            name='night',
            sky_bgr=jitter_col((32, 22, 18), 6),
            ground_bgr=jitter_col((22, 32, 24), 5),
            road_bgr=jitter_col((32, 30, 30), 5),
            fog_bgr=(28, 24, 22),
            fog_beta=float(rng.uniform(0.006, 0.015)),
            ambient_gain=float(rng.uniform(0.32, 0.42)),
            headlight_strength=float(rng.uniform(1.45, 1.85)),
            noise_std=float(rng.uniform(3.0, 6.5)),
            motion_blur_k=3 if rng.random() < 0.35 else 0,
            shadow_bands=[],
        )
    # Held-out OOD Stress Test: Night + Moderate Fog
    return WeatherProfile(
        name='night_fog',
        sky_bgr=(44, 42, 46),
        ground_bgr=(26, 34, 28),
        road_bgr=(36, 36, 38),
        fog_bgr=(58, 60, 66),
        fog_beta=0.032,
        ambient_gain=0.38,
        headlight_strength=1.65,
        noise_std=5.0,
        motion_blur_k=3,
        shadow_bands=[],
    )


# ---------------------------------------------------------------------------
# 3. Dynamic 3D Simulator (Exact V4 Kinematics + Moving Agents)
# ---------------------------------------------------------------------------
class Sim3D_V5:
    def __init__(self, track: dict, weather: Optional[WeatherProfile] = None):
        self.tr = track
        self.weather = weather if weather is not None else sample_weather('daylight')
        self.reset()

    def reset(self) -> dict:
        self.x = float(self.tr['pts'][0, 0])
        self.z = float(self.tr['pts'][0, 1])
        self.yaw = float(self.tr['yaws'][0])
        self.speed = 6.0
        self.time_s = 0.0
        self.prev_s = 0.0
        self.unwrapped_s = 0.0
        self.collisions = 0
        self.offroad_steps = 0
        self.steps = 0
        self.last_hit_step = -999
        self._update_dynamic_agents(0.0)
        return self.state()

    def _agent_pose_at(self, a: dict, t_s: float) -> Tuple[float, float, float, float, float]:
        """Exact analytical pose (x, z, s, lateral, yaw) of a dynamic agent at time t_s."""
        s_val = (a['s0'] + a['v_s'] * t_s) % self.tr['total_len']
        lat_val = a['lat0'] + a['amp'] * math.sin(a['omega'] * t_s + a['phase'])
        ax, az, idx = point_at_s(self.tr, s_val, lat_val)
        return ax, az, s_val, lat_val, float(self.tr['yaws'][idx])

    def _update_dynamic_agents(self, t_s: float) -> None:
        for a in self.tr['dynamic_agents']:
            ax, az, s_val, lat_val, ayaw = self._agent_pose_at(a, t_s)
            a['x'], a['z'], a['s'], a['lateral'], a['yaw'] = ax, az, s_val, lat_val, ayaw

    def all_obstacles(self) -> List[dict]:
        return self.tr['static_obstacles'] + self.tr['dynamic_agents']

    def state(self) -> dict:
        idx, along, lat, tyaw = sample_track(self.tr, self.x, self.z)
        return {
            'x': self.x, 'z': self.z, 'yaw': self.yaw, 'speed': self.speed,
            'time_s': self.time_s, 'along': along, 'lateral': lat,
            'heading_err': wrap_angle(tyaw - self.yaw),
            'progress': min(1.0, max(0.0, self.unwrapped_s / self.tr['total_len'])),
            'completed': self.unwrapped_s >= self.tr['total_len'],
            'collisions': self.collisions, 'steps': self.steps, 'idx': idx,
        }

    def step(self, steer: float, throttle: float, brake: float, dt: float = 0.05) -> dict:
        steer = float(np.clip(steer, -1.0, 1.0))
        throttle = float(np.clip(throttle, 0.0, 1.0))
        brake = float(np.clip(brake, 0.0, 1.0))
        drag = 0.25 + 0.025 * self.speed
        accel = 7.5 * throttle - 16.0 * brake - drag
        self.speed = float(np.clip(self.speed + accel * dt, 0.0, 22.0))
        yaw_rate = (self.speed / 2.6) * math.tan(0.52 * steer)
        mid_yaw = self.yaw + 0.5 * yaw_rate * dt
        self.yaw = wrap_angle(self.yaw + yaw_rate * dt)
        self.x += math.sin(mid_yaw) * self.speed * dt
        self.z += math.cos(mid_yaw) * self.speed * dt
        self.time_s += dt
        self.steps += 1
        self._update_dynamic_agents(self.time_s)

        idx, along, lat, _ = sample_track(self.tr, self.x, self.z)
        ds = (along - self.prev_s + self.tr['total_len'] / 2.0) % self.tr['total_len'] - self.tr['total_len'] / 2.0
        self.unwrapped_s += ds
        self.prev_s = along

        hit = False
        half_w = self.tr['width'] * 0.5 - 0.85
        if abs(lat) > half_w:
            self.offroad_steps += 1
            if abs(lat) > half_w + 0.6:
                hit = True
                n = self.tr['normals'][idx]
                excess = abs(lat) - (half_w + 0.5)
                self.x -= math.copysign(excess, lat) * n[0]
                self.z -= math.copysign(excess, lat) * n[1]
                self.speed *= 0.65

        for o in self.all_obstacles():
            if (self.x - o['x']) ** 2 + (self.z - o['z']) ** 2 < (o['radius'] + 0.80) ** 2:
                hit = True
                self.speed *= 0.45
                break

        if hit and (self.steps - self.last_hit_step) > 15:
            self.collisions += 1
            self.last_hit_step = self.steps
        return self.state()


# ---------------------------------------------------------------------------
# 4. Dynamic TTC Oracle + Future Waypoints Generator
# ---------------------------------------------------------------------------
def _safe_lateral_plan(sim: Sim3D_V5, s_now: float, v_ego: float) -> Tuple[float, float, float]:
    """
    Evaluate static and dynamic threats in [-2.5m, 40.0m] using Time-to-Collision (TTC)
    and return (target_lateral, obs_threat, speed_cap).
    """
    tr = sim.tr
    L_total = tr['total_len']
    candidates = [-3.5, -2.6, -1.6, 0.0, 1.6, 2.6, 3.5]
    best_lat = 0.0
    best_cost = 1e9
    max_threat = 0.0
    speed_cap = 20.5

    threats = []
    for o in sim.all_obstacles():
        ds = ((o['s'] - s_now + L_total * 0.5) % L_total) - L_total * 0.5
        if -2.5 < ds < 40.0:
            v_obj = o.get('v_s', 0.0)
            rel_v = max(v_ego - v_obj, 2.0)
            ttc = float(np.clip(max(0.0, ds) / rel_v, 0.0, 2.8))
            if o['is_dynamic'] and o['amp'] > 0.0:
                lat_pred = o['lat0'] + o['amp'] * math.sin(o['omega'] * (sim.time_s + ttc) + o['phase'])
                lat_mid = o['lat0'] + o['amp'] * math.sin(o['omega'] * (sim.time_s + 0.5 * ttc) + o['phase'])
                # Protect the full active corridor of the crossing agent so oracle commits cleanly to an outer bypass lane
                lat_span = (min(o['lateral'], lat_mid, lat_pred, -o['amp'] * 0.85),
                            max(o['lateral'], lat_mid, lat_pred,  o['amp'] * 0.85))
            else:
                lat_pred = o['lateral']
                lat_span = (o['lateral'], o['lateral'])
            clearance_req = o['radius'] + 1.05
            threats.append((ds, ttc, lat_pred, lat_span, clearance_req, o['is_dynamic'], v_obj))
            if 0.0 < ds < 28.0:
                max_threat = max(max_threat, float(np.clip((28.0 - ds) / 22.0, 0.0, 1.0)))

    if not threats:
        return 0.0, 0.0, speed_cap

    _, _, cur_lat, _ = sample_track(tr, sim.x, sim.z)
    candidates = [-3.6, -2.9, -1.9, 0.0, 1.9, 2.9, 3.6]
    near_threat = any(0.0 < ds < 16.0 for ds, *_ in threats)
    hyst_w = 0.85 if near_threat else 0.18
    for c_lat in candidates:
        cost = 0.20 * abs(c_lat) + hyst_w * abs(c_lat - cur_lat)
        for ds, ttc, lat_pred, (lmin, lmax), clr, is_dyn, v_obj in threats:
            # Strongly prioritize nearest threats (exponential decay with ds)
            w_dist = 8.0 if ds <= 10.0 else float(np.exp(-(ds - 10.0) / 10.0) * 5.0)
            if lmin <= c_lat <= lmax:
                d_lat = 0.0
            else:
                d_lat = min(abs(c_lat - lmin), abs(c_lat - lmax))
            if d_lat < clr + 0.15:
                cost += 500.0 * w_dist * (clr + 0.15 - d_lat + 0.6)
            else:
                cost += 2.0 * w_dist / max(0.25, d_lat - clr)
        if cost < best_cost:
            best_cost = cost
            best_lat = c_lat

    # Slow down only if an obstacle is directly obstructing the chosen lane closely ahead
    for ds, ttc, lat_pred, (lmin, lmax), clr, is_dyn, v_obj in threats:
        if 0.0 < ds < 20.0:
            d_lat = 0.0 if (lmin <= best_lat <= lmax) else min(abs(best_lat - lmin), abs(best_lat - lmax))
            if d_lat < clr + 0.2:
                speed_cap = min(speed_cap, max(4.5, v_obj * 0.9 if is_dyn else 6.0))
                max_threat = 1.0

    return best_lat, max_threat, speed_cap


def oracle_action_v5(sim: Sim3D_V5, n_waypoints: int = 6, wp_dt: float = 0.30) -> Tuple[float, float, float, np.ndarray]:
    """
    Dynamic TTC Oracle returning (steer, throttle, brake, waypoints_ego[n_waypoints, 2]).
    Waypoints are in ego-centric coordinates: (x_right, z_forward) in meters.
    """
    st = sim.state()
    tr = sim.tr
    s_now = st['along']

    target_lat, obs_threat, speed_cap = _safe_lateral_plan(sim, s_now, st['speed'])

    # Pure Pursuit geometric steering with crisp lookahead
    lookahead = float(np.clip(3.8 + 0.36 * st['speed'], 4.2, 12.0))
    tx, tz, _ = point_at_s(tr, s_now + lookahead, target_lat)
    alpha = wrap_angle(math.atan2(tx - st['x'], tz - st['z']) - st['yaw'])
    delta_rad = math.atan2(2.0 * 2.6 * math.sin(alpha), max(3.0, lookahead))
    steer = float(np.clip(1.38 * delta_rad / 0.52, -1.0, 1.0))

    max_curv = 0.0
    for d in (8.0, 16.0, 24.0, 32.0):
        _, _, cidx = point_at_s(tr, s_now + d)
        max_curv = max(max_curv, abs(float(tr['curv'][cidx])))

    target_speed = float(np.clip(
        min(speed_cap, 19.5 - 245.0 * max_curv - 6.2 * obs_threat - 4.5 * abs(steer)),
        5.0, 19.5
    ))

    err_v = target_speed - st['speed']
    if err_v >= 0.0:
        throttle = float(np.clip(0.38 + 0.14 * err_v, 0.0, 1.0))
        brake = 0.0
    else:
        throttle = 0.0
        brake = float(np.clip((-err_v - 0.25) * 0.24, 0.0, 1.0))

    # Generate H future ego-frame waypoints along the smooth transition from cur_lat -> target_lat
    sy, cyaw = math.sin(sim.yaw), math.cos(sim.yaw)
    cur_lat = st['lateral']
    v_plan = max(5.5, 0.5 * (st['speed'] + target_speed))
    waypoints = np.zeros((n_waypoints, 2), dtype=np.float32)
    for k in range(1, n_waypoints + 1):
        ds_k = v_plan * (k * wp_dt)
        blend = float(np.clip(ds_k / max(5.5, lookahead), 0.0, 1.0))
        lat_k = cur_lat + (target_lat - cur_lat) * blend
        wx, wz, _ = point_at_s(tr, s_now + ds_k, lat_k)
        dx, dz = wx - sim.x, wz - sim.z
        x_ego = dx * cyaw - dz * sy
        z_ego = dx * sy + dz * cyaw
        waypoints[k - 1] = (x_ego, z_ego)

    return steer, throttle, brake, waypoints


# ---------------------------------------------------------------------------
# 5. Multi-Modal Renderer: RGB (Weather/Fog/Night) + Exact Depth + 3D BEV GT
# ---------------------------------------------------------------------------
def render_bev_ground_truth(
    sim: Sim3D_V5,
    grid_h: int = 24,
    grid_w: int = 24,
    z_max: float = 36.0,
    x_half: float = 12.0,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Generate exact ego-centric 3D BEV grids:
      - bev_now:    (3, grid_h, grid_w) -> [road, static_obstacle, dynamic_agent]
      - bev_future: (2, grid_h, grid_w) -> [dynamic_at_t+0.5s, dynamic_at_t+1.0s]
    Row 0 = farthest (z = z_max), Row grid_h-1 = closest (z = 0).
    Col 0 = left (x = -x_half), Col grid_w-1 = right (x = +x_half).
    """
    bev_now = np.zeros((3, grid_h, grid_w), dtype=np.float32)
    bev_future = np.zeros((2, grid_h, grid_w), dtype=np.float32)

    sy, cyaw = math.sin(sim.yaw), math.cos(sim.yaw)
    tr = sim.tr

    def world_to_bev_px(wx: float, wz: float) -> Tuple[int, int]:
        dx, dz = wx - sim.x, wz - sim.z
        x_ego = dx * cyaw - dz * sy
        z_ego = dx * sy + dz * cyaw
        col = int((x_ego + x_half) / (2.0 * x_half) * grid_w)
        row = int((1.0 - z_ego / z_max) * grid_h)
        return col, row

    # Channel 0: Drivable Road polygon
    _, s_now, _, _ = sample_track(tr, sim.x, sim.z)
    half_w = tr['width'] * 0.5
    road_mask = np.zeros((grid_h, grid_w), dtype=np.uint8)
    s_samples = [s_now + k * 2.0 for k in range(-1, 22)]
    for k in range(len(s_samples) - 1):
        s0, s1 = s_samples[k], s_samples[k + 1]
        pts_w = [
            point_at_s(tr, s0, -half_w)[:2],
            point_at_s(tr, s0,  half_w)[:2],
            point_at_s(tr, s1,  half_w)[:2],
            point_at_s(tr, s1, -half_w)[:2],
        ]
        poly = np.array([world_to_bev_px(px, pz) for px, pz in pts_w], dtype=np.int32)
        cv2.fillConvexPoly(road_mask, poly, 1)
    bev_now[0] = road_mask.astype(np.float32)

    px_per_m = grid_w / (2.0 * x_half)

    # Channel 1: Static Obstacles
    st_mask = np.zeros((grid_h, grid_w), dtype=np.uint8)
    for o in tr['static_obstacles']:
        c, r = world_to_bev_px(o['x'], o['z'])
        if -2 <= c < grid_w + 2 and -2 <= r < grid_h + 2:
            rad_px = max(1, int(round(o['radius'] * px_per_m)))
            cv2.circle(st_mask, (c, r), rad_px, 1, -1)
    bev_now[1] = st_mask.astype(np.float32)

    # Channel 2: Current Dynamic Agents
    dyn_mask = np.zeros((grid_h, grid_w), dtype=np.uint8)
    for a in tr['dynamic_agents']:
        c, r = world_to_bev_px(a['x'], a['z'])
        if -2 <= c < grid_w + 2 and -2 <= r < grid_h + 2:
            rad_px = max(1, int(round(a['radius'] * px_per_m)))
            cv2.circle(dyn_mask, (c, r), rad_px, 1, -1)
    bev_now[2] = dyn_mask.astype(np.float32)

    # Future Dynamic Occupancy at t+0.5s and t+1.0s (in current ego frame)
    for fi, dt_f in enumerate((0.5, 1.0)):
        f_mask = np.zeros((grid_h, grid_w), dtype=np.uint8)
        for a in tr['dynamic_agents']:
            fx, fz, _, _, _ = sim._agent_pose_at(a, sim.time_s + dt_f)
            c, r = world_to_bev_px(fx, fz)
            if -2 <= c < grid_w + 2 and -2 <= r < grid_h + 2:
                rad_px = max(1, int(round(a['radius'] * px_per_m)))
                cv2.circle(f_mask, (c, r), rad_px, 1, -1)
        bev_future[fi] = f_mask.astype(np.float32)

    return bev_now, bev_future


def render_camera_v5(
    sim: Sim3D_V5,
    W: int = 96,
    H: int = 54,
    rng: Optional[np.random.Generator] = None,
    return_depth: bool = True,
) -> Tuple[np.ndarray, Optional[np.ndarray]]:
    """
    Render V5 pinhole camera RGB + exact analytical/Z-buffer metric Depth Map (meters),
    applying physically-grounded Beer-Lambert depth fog, night headlights, shadows, and sensor noise.
    """
    if rng is None:
        rng = np.random.default_rng(int(sim.steps) + 13)

    wp = sim.weather
    img = np.zeros((H, W, 3), dtype=np.uint8)
    hy = int(H * 0.42)
    img[:hy] = wp.sky_bgr
    img[hy:] = wp.ground_bgr

    # Exact V4 Camera Intrinsics & Extrinsics
    cam_h, pitch = 1.45, 0.10
    fx = W * 0.68
    fy, cx, cy = fx, W * 0.5, H * 0.42
    sy, cyaw = math.sin(sim.yaw), math.cos(sim.yaw)
    sp, cp = math.sin(pitch), math.cos(pitch)

    # Analytical Ground-Plane Metric Depth Map (exact pinhole ray-plane intersection y=0)
    z_max_depth = 60.0
    depth = np.full((H, W), z_max_depth, dtype=np.float32)
    v_coords = np.arange(H, dtype=np.float32)
    y_ray = (cy - v_coords) / fy
    y_w = y_ray * cp - sp
    ground_rows = y_w < -1e-4
    z_ground = np.where(ground_rows, cam_h / np.maximum(1e-4, -y_w), z_max_depth)
    z_ground = np.clip(z_ground, 0.6, z_max_depth)
    depth[:] = z_ground[:, None]

    def project(wx: float, wy: float, wz: float):
        dx, dy, dz = wx - sim.x, wy - cam_h, wz - sim.z
        x_c = dx * cyaw - dz * sy
        z_c = dx * sy + dz * cyaw
        y_p = dy * cp + z_c * sp
        z_p = -dy * sp + z_c * cp
        if z_p < 0.6:
            return None
        return (cx + fx * (x_c / z_p), cy - fy * (y_p / z_p), z_p)

    # --- Road polygons + shadow bands ---
    tr = sim.tr
    _, s_now, _, _ = sample_track(tr, sim.x, sim.z)
    half_w, step_m = tr['width'] * 0.5, 2.8
    s_samples = [s_now + k * step_m for k in range(1, 24)]
    for k in range(len(s_samples) - 1, 0, -1):
        s0, s1 = s_samples[k - 1], s_samples[k]
        p0l = project(point_at_s(tr, s0, -half_w)[0], 0.0, point_at_s(tr, s0, -half_w)[1])
        p0r = project(point_at_s(tr, s0,  half_w)[0], 0.0, point_at_s(tr, s0,  half_w)[1])
        p1r = project(point_at_s(tr, s1,  half_w)[0], 0.0, point_at_s(tr, s1,  half_w)[1])
        p1l = project(point_at_s(tr, s1, -half_w)[0], 0.0, point_at_s(tr, s1, -half_w)[1])
        if None in (p0l, p0r, p1r, p1l):
            continue
        quad = np.array([[p0l[0], p0l[1]], [p0r[0], p0r[1]], [p1r[0], p1r[1]], [p1l[0], p1l[1]]], dtype=np.int32)
        s_mod = s0 % tr['total_len']
        in_shadow = any(a <= s_mod <= b for a, b in wp.shadow_bands)
        road_col = tuple(int(c * 0.62) for c in wp.road_bgr) if in_shadow else wp.road_bgr
        cv2.fillConvexPoly(img, quad, road_col)

        curb_col = (55, 65, 220) if int(s0 // 4.0) % 2 == 0 else (235, 235, 235)
        cv2.line(img, (int(p0l[0]), int(p0l[1])), (int(p1l[0]), int(p1l[1])), curb_col, max(1, W // 64))
        cv2.line(img, (int(p0r[0]), int(p0r[1])), (int(p1r[0]), int(p1r[1])), curb_col, max(1, W // 64))
        if int(s0 // 5.0) % 2 == 0:
            c0 = project(point_at_s(tr, s0, 0.0)[0], 0.02, point_at_s(tr, s0, 0.0)[1])
            c1 = project(point_at_s(tr, s1, 0.0)[0], 0.02, point_at_s(tr, s1, 0.0)[1])
            if c0 and c1:
                cv2.line(img, (int(c0[0]), int(c0[1])), (int(c1[0]), int(c1[1])), (230, 230, 210), max(1, W // 96))

    # --- Painter's Algorithm (Far-to-Near) for Static + Dynamic Objects + Z-Buffer Update ---
    obs_draw = []
    for o in sim.all_obstacles():
        pr_b = project(o['x'], 0.0, o['z'])
        if pr_b is not None and pr_b[2] <= z_max_depth:
            obs_draw.append((pr_b[2], o, pr_b))
    obs_draw.sort(key=lambda item: -item[0])

    emissive_mask = np.zeros((H, W), dtype=np.float32)

    for z_d, o, pr_b in obs_draw:
        u0, v0, _ = pr_b
        kind = o['kind']
        if kind == 'traffic_car':
            h_m, w_m = 1.45, 2.05
        elif kind == 'crossing_agent':
            h_m, w_m = 1.35, 1.15
        elif kind == 'barrier':
            h_m, w_m = 0.95, 2.00
        else:
            h_m, w_m = 1.05, 0.95

        pr_t = project(o['x'], h_m, o['z'])
        if pr_t is None:
            continue
        pix_h = max(2, int(v0 - pr_t[1]))
        pix_w = max(2, int(fx * w_m / z_d))
        x1, x2 = int(u0 - pix_w * 0.5), int(u0 + pix_w * 0.5)
        y1, y2 = int(v0 - pix_h), int(v0)

        if kind == 'cone':
            tri = np.array([[int(u0), y1], [x1, y2], [x2, y2]], dtype=np.int32)
            cv2.fillConvexPoly(img, tri, (0, 115, 255))
            cv2.fillConvexPoly(depth, tri, float(z_d))
        elif kind == 'barrier':
            cv2.rectangle(img, (x1, y1), (x2, y2), (45, 55, 235), -1)
            cv2.rectangle(img, (x1, y1 + pix_h // 3), (x2, y1 + 2 * pix_h // 3), (240, 240, 240), -1)
            cv2.rectangle(depth, (x1, y1), (x2, y2), float(z_d), -1)
        elif kind == 'barrel':
            cv2.rectangle(img, (x1, y1), (x2, y2), (20, 200, 245), -1)
            cv2.rectangle(img, (x1, y1 + pix_h // 2), (x2, y1 + 2 * pix_h // 3), (30, 30, 35), -1)
            cv2.rectangle(depth, (x1, y1), (x2, y2), float(z_d), -1)
        elif kind == 'traffic_car':
            body_col = o['color_bgr']
            cabin_y = y1 + int(pix_h * 0.40)
            cv2.rectangle(img, (x1, cabin_y), (x2, y2), body_col, -1)
            cab_x1 = int(u0 - pix_w * 0.36)
            cab_x2 = int(u0 + pix_w * 0.36)
            cv2.rectangle(img, (cab_x1, y1), (cab_x2, cabin_y + 1), body_col, -1)
            cv2.rectangle(img, (cab_x1 + max(1, pix_w // 12), y1 + max(1, pix_h // 10)),
                          (cab_x2 - max(1, pix_w // 12), cabin_y), (45, 40, 38), -1)
            tl_w = max(1, int(pix_w * 0.16))
            tl_h = max(1, int(pix_h * 0.14))
            tl_y = cabin_y + max(1, int(pix_h * 0.10))
            cv2.rectangle(img, (x1 + 1, tl_y), (x1 + 1 + tl_w, tl_y + tl_h), (30, 40, 255), -1)
            cv2.rectangle(img, (x2 - 1 - tl_w, tl_y), (x2 - 1, tl_y + tl_h), (30, 40, 255), -1)
            cv2.rectangle(emissive_mask, (x1 + 1, tl_y), (x1 + 1 + tl_w, tl_y + tl_h), 1.0, -1)
            cv2.rectangle(emissive_mask, (x2 - 1 - tl_w, tl_y), (x2 - 1, tl_y + tl_h), 1.0, -1)
            cv2.rectangle(depth, (x1, y1), (x2, y2), float(z_d), -1)
        elif kind == 'crossing_agent':
            cv2.rectangle(img, (x1, y1 + pix_h // 4), (x2, y2), (20, 215, 255), -1)
            cv2.rectangle(img, (x1, y1 + pix_h // 2), (x2, y1 + int(pix_h * 0.68)), (30, 30, 35), -1)
            cv2.circle(img, (int(u0), y1 + max(1, pix_h // 6)), max(1, pix_w // 4), (40, 120, 255), -1)
            cv2.circle(emissive_mask, (int(u0), y1 + max(1, pix_h // 6)), max(1, pix_w // 4), 0.85, -1)
            cv2.rectangle(depth, (x1, y1), (x2, y2), float(z_d), -1)

    # --- Physically-Grounded Lighting, Night Headlight Cone & Beer-Lambert Fog ---
    img_f = img.astype(np.float32)

    light_map = np.full((H, W), wp.ambient_gain, dtype=np.float32)
    if wp.headlight_strength > 0.0:
        u_grid = (np.arange(W, dtype=np.float32) - cx) / fx
        v_grid = (np.arange(H, dtype=np.float32) - cy) / fy
        uu, vv = np.meshgrid(u_grid, v_grid)
        beam_ang = np.exp(-((uu / 0.34) ** 2 + ((vv - 0.14) / 0.24) ** 2))
        beam_dist = 1.0 / (1.0 + 0.0045 * (depth ** 2))
        below_horizon = (np.arange(H, dtype=np.float32)[:, None] >= hy).astype(np.float32)
        light_map = light_map + wp.headlight_strength * beam_ang * beam_dist * (0.25 + 0.75 * below_horizon)

    eff_light = np.maximum(light_map, emissive_mask * 1.25)
    img_f = img_f * eff_light[:, :, None]

    if wp.fog_beta > 1e-5:
        trans = np.exp(-wp.fog_beta * depth)[:, :, None]
        fog_col = np.array(wp.fog_bgr, dtype=np.float32)[None, None, :]
        img_f = trans * img_f + (1.0 - trans) * fog_col

    img_u8 = np.clip(img_f, 0.0, 255.0).astype(np.uint8)
    if wp.motion_blur_k >= 3 and sim.speed > 10.0:
        k = wp.motion_blur_k
        kernel = np.zeros((k, k), dtype=np.float32)
        kernel[k // 2, :] = 1.0 / k
        img_u8 = cv2.filter2D(img_u8, -1, kernel)

    if wp.noise_std > 0.0:
        noise = rng.normal(0.0, wp.noise_std, size=img_u8.shape).astype(np.float32)
        img_u8 = np.clip(img_u8.astype(np.float32) + noise, 0.0, 255.0).astype(np.uint8)

    rgb = cv2.cvtColor(img_u8, cv2.COLOR_BGR2RGB)
    return (rgb, depth) if return_depth else (rgb, None)
