/**
 * Masar60 V7 WebSim — Unified Right-Lane Keeping, Left-Lane Overtaking,
 * Roadside Traffic Signs, Classical Sobel+IPM Comparison, and ONNX Runtime Web.
 */
(() => {
  const TRACK_PRESETS = {
    test_gauntlet: [78.0, 62.0, [[2, 0.15, 2.1], [3, 0.16, 1.8], [4, 0.10, 0.5]]],
    test_s_ridge: [84.0, 56.0, [[2, 0.14, 0.2], [3, 0.15, 2.4], [5, 0.08, 1.4]]],
    train_chicane: [75.0, 58.0, [[2, 0.16, 0.3], [3, 0.14, 1.1], [4, 0.08, 2.0]]],
  };

  const WEATHERS = {
    daylight: { sky: [175, 205, 228], ground: [72, 128, 74], road: [60, 64, 70], fog: [200, 208, 214], beta: 0.002, amb: 1.0, hl: 0.0 },
    night: { sky: [14, 18, 28], ground: [20, 28, 22], road: [28, 30, 34], fog: [18, 20, 26], beta: 0.010, amb: 0.38, hl: 1.5 },
    night_fog: { sky: [42, 40, 44], ground: [28, 34, 28], road: [36, 36, 38], fog: [64, 58, 58], beta: 0.032, amb: 0.38, hl: 1.5 },
  };

  const SIGN_LABELS = ['--', 'حد سرعة 40', 'منعطف حاد', 'منطقة عبور'];
  const SIGN_COLORS = ['#64748b', '#ef4444', '#f59e0b', '#38bdf8'];

  function wrapAngle(a) { return ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; }

  function buildTrack(name) {
    const nPts = 240, width = 11.0;
    const [rx, rz, harms] = TRACK_PRESETS[name];
    const pts = [], diffs = [], segLens = [], cumS = [0], tangents = [], normals = [], yaws = [];
    for (let i = 0; i < nPts; i++) {
      const t = (2 * Math.PI * i) / nPts;
      let r = 1.0;
      for (const [k, amp, ph] of harms) r += amp * Math.sin(k * t + ph);
      pts.push([rx * Math.sin(t) * r, rz * Math.cos(t) * r]);
    }
    let totalLen = 0;
    for (let i = 0; i < nPts; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % nPts];
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const ln = Math.hypot(dx, dz);
      diffs.push([dx, dz]); segLens.push(ln);
      if (i > 0) cumS.push(totalLen);
      totalLen += ln;
      const tx = dx / ln, tz = dz / ln;
      tangents.push([tx, tz]); normals.push([tz, -tx]); yaws.push(Math.atan2(tx, tz));
    }
    const tr = { pts, diffs, segLens, cumS, totalLen, tangents, normals, yaws, width, cars: [], signs: [] };

    for (let i = 0; i < 4; i++) {
      const s0 = totalLen * (0.14 + 0.22 * i);
      const lane = (i === 2) ? -2.45 : 2.45;
      const [x, z, idx] = pointAtS(tr, s0, lane);
      tr.cars.push({ s0, s: s0, lat: lane, vS: 5.0 + (i % 2) * 1.4, x, z, yaw: yaws[idx], radius: 1.15, col: i === 2 ? '#38bdf8' : '#ef4444' });
    }
    for (const [frac, id] of [[0.12, 1], [0.38, 2], [0.64, 3], [0.85, 1]]) {
      const s = totalLen * frac;
      const [x, z] = pointAtS(tr, s, width * 0.5 + 1.1);
      tr.signs.push({ s, id, x, z });
    }
    return tr;
  }

  function pointAtS(tr, sVal, lat = 0) {
    const L = tr.totalLen;
    sVal = ((sVal % L) + L) % L;
    let lo = 0, hi = tr.cumS.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (tr.cumS[mid] <= sVal) lo = mid; else hi = mid - 1;
    }
    const frac = (sVal - tr.cumS[lo]) / Math.max(1e-6, tr.segLens[lo]);
    return [
      tr.pts[lo][0] + tr.diffs[lo][0] * frac + tr.normals[lo][0] * lat,
      tr.pts[lo][1] + tr.diffs[lo][1] * frac + tr.normals[lo][1] * lat,
      lo
    ];
  }

  function sampleTrack(tr, x, z) {
    let best = 0, bestD = 1e18;
    for (let i = 0; i < tr.pts.length; i++) {
      const dx = tr.pts[i][0] - x, dz = tr.pts[i][1] - z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    const rx = x - tr.pts[best][0], rz = z - tr.pts[best][1];
    const proj = Math.max(0, Math.min(tr.segLens[best], rx * tr.tangents[best][0] + rz * tr.tangents[best][1]));
    return { idx: best, along: tr.cumS[best] + proj, lat: rx * tr.normals[best][0] + rz * tr.normals[best][1], tyaw: tr.yaws[best] };
  }

  const mainCvs = document.getElementById('mainCanvas');
  const mainCtx = mainCvs.getContext('2d');
  const camCvs = document.getElementById('camCanvas');
  const camCtx = camCvs.getContext('2d', { willReadFrequently: true });
  const ipmCvs = document.getElementById('ipmCanvas');
  const ipmCtx = ipmCvs.getContext('2d');
  const bevCvs = document.getElementById('bevCanvas');
  const bevCtx = bevCvs.getContext('2d');
  const driverBtn = document.getElementById('driverBtn');

  let sim = null, weather = 'daylight', paused = false, useOnnx = true;
  let ortSession = null, ortH = null, ortBusy = false, ortOut = null, ortMs = 0, lastOrtTs = 0;
  let lastSteer = 0, lastThr = 0, lastBrk = 0;

  function syncDriverUI() {
    const onnxActive = Boolean(ortSession && useOnnx);
    driverBtn.textContent = onnxActive ? 'القيادة: ONNX V7' : 'القيادة: Oracle';
    driverBtn.className = onnxActive ? 'mode-onnx' : 'mode-oracle';
    document.getElementById('hudStatus').textContent = onnxActive
      ? 'القيادة العصبية (ONNX V7 MobileBEV)'
      : 'القيادة المرجعية (Oracle + التجاوز الذكي)';
  }

  function resetSim() {
    const tr = buildTrack(document.getElementById('trackSel').value);
    const [sx, sz] = pointAtS(tr, 0, 2.45);
    sim = { tr, x: sx, z: sz, yaw: tr.yaws[0], speed: 8.0, timeS: 0, prevS: 0, unwrappedS: 0, cols: 0, lastColT: -9, wps: [], signId: 0 };
    ortOut = null;
    lastOrtTs = 0;
    if (typeof ort !== 'undefined' && ortSession) {
      ortH = new ort.Tensor('float32', new Float32Array(48 * 24 * 24), [1, 48, 24, 24]);
    }
    syncDriverUI();
  }

  async function runOnnxStep() {
    if (!ortSession || ortBusy || !sim || !useOnnx) return;
    ortBusy = true;
    try {
      renderScene(camCtx, 128, 72, true);
      const rgba = camCtx.getImageData(0, 0, 128, 72).data;
      const plane = 72 * 128;
      const chw = new Float32Array(3 * plane);
      // Match OpenCV BGR channel order used during V7 training (render_camera_v5)
      for (let i = 0; i < plane; i++) {
        chw[i] = rgba[i * 4 + 2] / 255.0;
        chw[plane + i] = rgba[i * 4 + 1] / 255.0;
        chw[2 * plane + i] = rgba[i * 4] / 255.0;
      }
      const imgT = new ort.Tensor('float32', chw, [1, 3, 72, 128]);
      const spdT = new ort.Tensor('float32', new Float32Array([sim.speed]), [1, 1]);
      const t0 = performance.now();
      const res = await ortSession.run({ img: imgT, speed_mps: spdT, h_prev: ortH });
      ortMs = performance.now() - t0;
      ortH = new ort.Tensor('float32', new Float32Array(res.h_next.data), [1, 48, 24, 24]);

      const mProbs = res.mode_probs.data;
      let bestM = 0;
      if (mProbs[1] > mProbs[bestM]) bestM = 1;
      if (mProbs[2] > mProbs[bestM]) bestM = 2;

      const wpRaw = res.wp_modes.data;
      const wps = [];
      for (let k = 0; k < 6; k++) {
        wps.push([wpRaw[bestM * 12 + k * 2], wpRaw[bestM * 12 + k * 2 + 1]]);
      }

      const sProbs = res.sign_probs.data;
      let bestS = 0;
      for (let s = 1; s < 4; s++) if (sProbs[s] > sProbs[bestS]) bestS = s;

      ortOut = {
        wps,
        bevProbs: res.bev_probs.data,
        signId: bestS,
        targetSpeed: res.target_speed_mps.data[0],
      };
      document.getElementById('inferLbl').textContent = `ONNX ${ortMs.toFixed(1)} ms`;
    } catch (err) {
      console.error('ONNX step error:', err);
    } finally {
      ortBusy = false;
    }
  }

  // 60Hz Pure-Pursuit + Safety Shield (uses ONNX outputs when active, or Oracle fallback)
  function computeV7Control() {
    if (ortSession && useOnnx && ortOut) {
      sim.wps = ortOut.wps;
      sim.signId = ortOut.signId;
      const lookahead = Math.max(4.0, Math.min(11.5, 3.6 + 0.35 * sim.speed));
      let tgt = sim.wps[sim.wps.length - 1];
      for (const wp of sim.wps) {
        if (Math.hypot(wp[0], wp[1]) >= lookahead) {
          tgt = wp;
          break;
        }
      }
      const dist = Math.max(2.5, Math.hypot(tgt[0], tgt[1]));
      const delta = Math.atan2(2.0 * 2.6 * Math.sin(Math.atan2(tgt[0], Math.max(0.5, tgt[1]))), dist);
      const steer = Math.max(-1, Math.min(1, 1.35 * delta / 0.52));

      let safeSpeed = ortOut.targetSpeed;
      let hazard = 0;
      const bev = ortOut.bevProbs;
      for (let r = 14; r <= 22; r++) {
        for (let c = 10; c <= 13; c++) {
          const idx = r * 24 + c;
          const statOcc = r >= 15 ? bev[576 + idx] : 0;
          hazard = Math.max(hazard, statOcc, bev[1152 + idx]);
        }
      }
      if (hazard > 0.65) safeSpeed = Math.min(safeSpeed, 3.5);
      else if (hazard > 0.45) safeSpeed = Math.min(safeSpeed, 7.5);

      const errV = safeSpeed - sim.speed;
      const thr = errV >= 0 ? Math.min(1, 0.35 + 0.14 * errV) : 0;
      const brk = errV < 0 ? Math.max(0, Math.min(1, (-errV - 0.25) * 0.25)) : 0;
      return [steer, thr, brk];
    }

    const tr = sim.tr, st = sampleTrack(tr, sim.x, sim.z), L = tr.totalLen;
    let activeSign = 0, signCap = 18.0;
    for (const sg of tr.signs) {
      const ds = ((sg.s - st.along + L * 0.5) % L + L) % L - L * 0.5;
      if (ds > 0.5 && ds < 28.0) {
        activeSign = sg.id;
        if (sg.id === 1) signCap = 11.1;
        else if (sg.id === 2) signCap = 10.5;
        else if (sg.id === 3) signCap = 12.0;
      }
    }
    sim.signId = activeSign;

    let targetLat = 2.45;
    for (const c of tr.cars) {
      const ds = ((c.s - st.along + L * 0.5) % L + L) % L - L * 0.5;
      if (ds > 0 && ds < 26.0 && Math.abs(c.lat - 2.45) < 1.4) {
        targetLat = -2.45;
        break;
      }
    }

    const wps = [];
    const vPlan = Math.max(4.0, sim.speed);
    const sy = Math.sin(sim.yaw), cy = Math.cos(sim.yaw);
    for (let k = 1; k <= 6; k++) {
      const t = k * 0.30;
      const latK = st.lat + (targetLat - st.lat) * Math.min(1, t / 1.0);
      const [wx, wz] = pointAtS(tr, st.along + vPlan * t, latK);
      const dx = wx - sim.x, dz = wz - sim.z;
      wps.push([dx * cy - dz * sy, dx * sy + dz * cy]);
    }
    sim.wps = wps;

    const tgt = wps[2];
    const dist = Math.max(2.5, Math.hypot(tgt[0], tgt[1]));
    const delta = Math.atan2(2.0 * 2.6 * Math.sin(Math.atan2(tgt[0], tgt[1])), dist);
    const steer = Math.max(-1, Math.min(1, 1.35 * delta / 0.52));
    const errV = signCap - sim.speed;
    return [steer, errV >= 0 ? Math.min(1, 0.35 + 0.14 * errV) : 0, errV < 0 ? Math.min(1, -errV * 0.25) : 0];
  }

  function drawPoly(ctx, pts, fillStyle, strokeStyle = null, lw = 1) {
    for (let i = 0; i < pts.length; i++) if (!pts[i]) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
    if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function renderBackdrop(ctx, W, H, hy, wp) {
    const sg = ctx.createLinearGradient(0, 0, 0, hy);
    if (weather === 'daylight') {
      sg.addColorStop(0, '#3b74b8');
      sg.addColorStop(0.65, '#8db9e2');
      sg.addColorStop(1, '#cfe4f2');
    } else if (weather === 'night') {
      sg.addColorStop(0, '#040814');
      sg.addColorStop(0.65, '#0b1428');
      sg.addColorStop(1, '#162238');
    } else {
      sg.addColorStop(0, '#161922');
      sg.addColorStop(1, '#3b383d');
    }
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, hy);

    if (weather === 'daylight') {
      const sunX = W * 0.78, sunY = hy * 0.34;
      const sunG = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 76);
      sunG.addColorStop(0, 'rgba(255,252,230,0.95)');
      sunG.addColorStop(0.22, 'rgba(253,230,138,0.45)');
      sunG.addColorStop(1, 'rgba(253,230,138,0)');
      ctx.fillStyle = sunG;
      ctx.beginPath(); ctx.arc(sunX, sunY, 76, 0, Math.PI * 2); ctx.fill();
    } else if (weather === 'night') {
      ctx.fillStyle = 'rgba(226,232,240,0.72)';
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 197 + 31) % 997) / 997 * W;
        const sy = ((i * 131 + 17) % 499) / 499 * hy * 0.78;
        ctx.fillRect(sx, sy, (i % 3 === 0) ? 2 : 1.2, (i % 3 === 0) ? 2 : 1.2);
      }
      const mX = W * 0.22, mY = hy * 0.3;
      const mG = ctx.createRadialGradient(mX, mY, 6, mX, mY, 44);
      mG.addColorStop(0, 'rgba(226,232,240,0.9)');
      mG.addColorStop(0.3, 'rgba(148,163,184,0.25)');
      mG.addColorStop(1, 'rgba(148,163,184,0)');
      ctx.fillStyle = mG;
      ctx.beginPath(); ctx.arc(mX, mY, 44, 0, Math.PI * 2); ctx.fill();
    }

    // Distant rolling hills silhouette along horizon
    ctx.fillStyle = weather === 'daylight' ? 'rgba(62,92,88,0.42)' : 'rgba(10,16,28,0.65)';
    ctx.beginPath();
    ctx.moveTo(0, hy);
    const shift = ((sim.yaw * 120) % W + W) % W;
    for (let x = 0; x <= W; x += 24) {
      const h = 10 + 12 * Math.sin((x + shift) * 0.012) + 7 * Math.cos((x + shift) * 0.027);
      ctx.lineTo(x, hy - Math.max(2, h));
    }
    ctx.lineTo(W, hy);
    ctx.closePath();
    ctx.fill();

    const gg = ctx.createLinearGradient(0, hy, 0, H);
    gg.addColorStop(0, `rgb(${Math.round(wp.ground[0] * 0.85)},${Math.round(wp.ground[1] * 0.85)},${Math.round(wp.ground[2] * 0.85)})`);
    gg.addColorStop(1, `rgb(${Math.round(wp.ground[0] * 0.55)},${Math.round(wp.ground[1] * 0.55)},${Math.round(wp.ground[2] * 0.55)})`);
    ctx.fillStyle = gg;
    ctx.fillRect(0, hy, W, H - hy);
  }

  function renderScene(ctx, W, H, isCam) {
    const wp = WEATHERS[weather];
    const hy = Math.floor(H * 0.42);
    if (!isCam) {
      renderBackdrop(ctx, W, H, hy, wp);
    } else {
      ctx.fillStyle = `rgb(${wp.sky[0]},${wp.sky[1]},${wp.sky[2]})`;
      ctx.fillRect(0, 0, W, hy);
      ctx.fillStyle = `rgb(${wp.ground[0]},${wp.ground[1]},${wp.ground[2]})`;
      ctx.fillRect(0, hy, W, H - hy);
    }

    const camBack = isCam ? 0.0 : 6.2;
    const camH = isCam ? 1.45 : 3.05;
    const pitch = isCam ? 0.10 : 0.22;
    const fx = W * 0.68, fy = fx, cx = W * 0.5, cy = H * 0.42;
    const sy = Math.sin(sim.yaw), cyaw = Math.cos(sim.yaw);
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    const camX = sim.x - sy * camBack, camZ = sim.z - cyaw * camBack;

    function proj(wx, wy, wz) {
      const dx = wx - camX, dy = wy - camH, dz = wz - camZ;
      const xc = dx * cyaw - dz * sy, zc = dx * sy + dz * cyaw;
      const yp = dy * cp + zc * sp, zp = -dy * sp + zc * cp;
      if (zp < 0.6) return null;
      return [cx + fx * (xc / zp), cy - fy * (yp / zp), zp];
    }

    function fog(col, z) {
      const t = Math.exp(-wp.beta * z);
      const a = wp.amb + (wp.hl > 0 ? wp.hl / (1 + 0.005 * z * z) * 0.6 : 0);
      return `rgb(${Math.min(255, Math.round(t * col[0] * a + (1 - t) * wp.fog[0]))},${Math.min(255, Math.round(t * col[1] * a + (1 - t) * wp.fog[1]))},${Math.min(255, Math.round(t * col[2] * a + (1 - t) * wp.fog[2]))})`;
    }

    const tr = sim.tr, st = sampleTrack(tr, sim.x, sim.z), halfW = tr.width * 0.5;
    const kMax = isCam ? 45 : 68;
    const stepM = isCam ? 1.8 : 1.5;
    for (let k = kMax; k > 0; k--) {
      const s0 = st.along + (k - 2) * stepM, s1 = st.along + (k - 1) * stepM;
      const [l0x, l0z] = pointAtS(tr, s0, -halfW), [r0x, r0z] = pointAtS(tr, s0, halfW);
      const [l1x, l1z] = pointAtS(tr, s1, -halfW), [r1x, r1z] = pointAtS(tr, s1, halfW);
      const p0l = proj(l0x, 0, l0z), p0r = proj(r0x, 0, r0z), p1r = proj(r1x, 0, r1z), p1l = proj(l1x, 0, l1z);
      if (!p0l || !p0r || !p1r || !p1l) continue;
      const z = 0.5 * (p0l[2] + p1l[2]);
      const sMod = ((s0 % tr.totalLen) + tr.totalLen) % tr.totalLen;

      drawPoly(ctx, [p0l, p0r, p1r, p1l], fog(wp.road, z));

      if (!isCam) {
        const cRGB = (Math.floor(sMod / 4) % 2 === 0) ? [225, 62, 54] : [238, 240, 244];
        const cCol = fog(cRGB, z);
        const cOut = halfW + 0.45;
        const [cl0x, cl0z] = pointAtS(tr, s0, -cOut), [cr0x, cr0z] = pointAtS(tr, s0, cOut);
        const [cl1x, cl1z] = pointAtS(tr, s1, -cOut), [cr1x, cr1z] = pointAtS(tr, s1, cOut);
        const p0li = proj(l0x, 0.08, l0z), p1li = proj(l1x, 0.08, l1z);
        const p0ri = proj(r0x, 0.08, r0z), p1ri = proj(r1x, 0.08, r1z);
        drawPoly(ctx, [proj(cl0x, 0.11, cl0z), p0li, p1li, proj(cl1x, 0.11, cl1z)], cCol);
        drawPoly(ctx, [p0ri, proj(cr0x, 0.11, cr0z), proj(cr1x, 0.11, cr1z), p1ri], cCol);

        if (z < 85) {
          const eCol = fog([228, 234, 240], z);
          for (const eLat of [-4.65, 4.65]) {
            const [e0lx, e0lz] = pointAtS(tr, s0, eLat - 0.07), [e0rx, e0rz] = pointAtS(tr, s0, eLat + 0.07);
            const [e1lx, e1lz] = pointAtS(tr, s1, eLat - 0.07), [e1rx, e1rz] = pointAtS(tr, s1, eLat + 0.07);
            drawPoly(ctx, [proj(e0lx, 0.01, e0lz), proj(e0rx, 0.01, e0rz), proj(e1rx, 0.01, e1rz), proj(e1lx, 0.01, e1lz)], eCol);
          }
        }
        if ((sMod % 6.0) < 3.0 && z < 85) {
          const [c0lx, c0lz] = pointAtS(tr, s0, -0.09), [c0rx, c0rz] = pointAtS(tr, s0, 0.09);
          const [c1lx, c1lz] = pointAtS(tr, s1, -0.09), [c1rx, c1rz] = pointAtS(tr, s1, 0.09);
          drawPoly(ctx, [proj(c0lx, 0.012, c0lz), proj(c0rx, 0.012, c0rz), proj(c1rx, 0.012, c1rz), proj(c1lx, 0.012, c1lz)], fog([240, 244, 248], z));
        }
        const segIdx = Math.floor(sMod / stepM);
        if (segIdx % 12 === 0 && z < 75) {
          for (const side of [-1, 1]) {
            const [lx, lz] = pointAtS(tr, s0, side * (halfW + 1.6));
            const [ax, az] = pointAtS(tr, s0, side * (halfW + 0.4));
            const pb = proj(lx, 0, lz), pt = proj(lx, 4.4, lz), pa = proj(ax, 4.3, az);
            if (pb && pt && pa) {
              ctx.strokeStyle = fog([100, 116, 139], pb[2]); ctx.lineWidth = Math.max(1.5, fx * 0.1 / pb[2]);
              ctx.beginPath(); ctx.moveTo(pb[0], pb[1]); ctx.lineTo(pt[0], pt[1]); ctx.lineTo(pa[0], pa[1]); ctx.stroke();
              if (wp.hl > 0.3) {
                const lr = Math.max(6, fx * 0.9 / pa[2]);
                const lg = ctx.createRadialGradient(pa[0], pa[1], 1, pa[0], pa[1], lr);
                lg.addColorStop(0, 'rgba(254,240,138,0.8)');
                lg.addColorStop(1, 'rgba(254,240,138,0)');
                ctx.fillStyle = lg;
                ctx.beginPath(); ctx.arc(pa[0], pa[1], lr, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
        }
      } else {
        ctx.strokeStyle = fog((Math.floor(sMod / 4) % 2 === 0) ? [220, 65, 55] : [235, 235, 235], z);
        ctx.lineWidth = Math.max(1.5, W / 64);
        ctx.beginPath(); ctx.moveTo(p0l[0], p0l[1]); ctx.lineTo(p1l[0], p1l[1]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p0r[0], p0r[1]); ctx.lineTo(p1r[0], p1r[1]); ctx.stroke();
        if (Math.floor(sMod / 5) % 2 === 0) {
          const [c0x, c0z] = pointAtS(tr, s0, 0), [c1x, c1z] = pointAtS(tr, s1, 0);
          const pc0 = proj(c0x, 0.01, c0z), pc1 = proj(c1x, 0.01, c1z);
          if (pc0 && pc1) {
            ctx.strokeStyle = fog([210, 230, 230], z); ctx.lineWidth = Math.max(1, W / 96);
            ctx.beginPath(); ctx.moveTo(pc0[0], pc0[1]); ctx.lineTo(pc1[0], pc1[1]); ctx.stroke();
          }
        }
      }
    }

    if (!isCam && wp.hl > 0.4) {
      for (const side of [-0.7, 0.7]) {
        const pN = proj(sim.x + side * cyaw + 1.9 * sy, 0.03, sim.z - side * sy + 1.9 * cyaw);
        const pL = proj(sim.x + (side - 2.6) * cyaw + 30 * sy, 0.03, sim.z - (side - 2.6) * sy + 30 * cyaw);
        const pR = proj(sim.x + (side + 2.6) * cyaw + 30 * sy, 0.03, sim.z - (side + 2.6) * sy + 30 * cyaw);
        if (pN && pL && pR) {
          const g = ctx.createLinearGradient(pN[0], pN[1], 0.5 * (pL[0] + pR[0]), pL[1]);
          g.addColorStop(0, 'rgba(255,250,225,0.36)'); g.addColorStop(1, 'rgba(255,250,225,0)');
          drawPoly(ctx, [pN, pL, pR], g);
        }
      }
    }

    // Roadside 3D Traffic Signs
    for (const sg of tr.signs) {
      const pb = proj(sg.x, 0, sg.z), pt = proj(sg.x, 2.45, sg.z);
      if (pb && pt && pb[2] < 58) {
        const pw = Math.max(2, fx * 0.85 / pb[2]);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(1.5, pw * 0.16);
        ctx.beginPath(); ctx.moveTo(pb[0], pb[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke();
        if (!isCam) {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(pt[0], pt[1], pw * 1.15, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = SIGN_COLORS[sg.id]; ctx.lineWidth = Math.max(2, pw * 0.25);
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.font = `bold ${Math.max(8, Math.round(pw * 0.9))}px ui-monospace, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(sg.id === 1 ? '40' : sg.id === 2 ? '↱' : '⚠', pt[0], pt[1] + 1);
        } else {
          ctx.fillStyle = SIGN_COLORS[sg.id];
          ctx.fillRect(pt[0] - pw, pt[1] - pw, pw * 2, pw * 2);
          ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1;
          ctx.strokeRect(pt[0] - pw, pt[1] - pw, pw * 2, pw * 2);
        }
      }
    }

    // Traffic Cars
    for (const c of tr.cars) {
      const pb = proj(c.x, 0, c.z), pt = proj(c.x, 1.45, c.z);
      if (!pb || !pt || pb[2] > 70) continue;
      if (!isCam) {
        const csy = Math.sin(c.yaw), ccy = Math.cos(c.yaw);
        const P = (lx, ly, lz) => proj(c.x + lx * ccy + lz * csy, ly, c.z - lx * csy + lz * ccy);
        const hw = 0.98, hl = 1.9;
        drawPoly(ctx, [P(-hw * 1.15, 0.01, -hl), P(hw * 1.15, 0.01, -hl), P(hw * 1.15, 0.01, hl), P(-hw * 1.15, 0.01, hl)], 'rgba(2,6,12,0.55)');
        drawPoly(ctx, [P(-0.74, 1.38, -0.75), P(0.74, 1.38, -0.75), P(0.74, 1.38, 0.65), P(-0.74, 1.38, 0.65)], c.col);
        drawPoly(ctx, [P(-hw, 0.78, -hl), P(hw, 0.78, -hl), P(hw * 0.76, 1.38, -0.75), P(-hw * 0.76, 1.38, -0.75)], '#0f172a');
        drawPoly(ctx, [P(-hw, 0.16, -hl), P(hw, 0.16, -hl), P(hw, 0.78, -hl), P(-hw, 0.78, -hl)], c.col);
        drawPoly(ctx, [P(-hw * 0.9, 0.56, -hl - 0.02), P(-hw * 0.5, 0.56, -hl - 0.02), P(-hw * 0.5, 0.68, -hl - 0.02), P(-hw * 0.9, 0.68, -hl - 0.02)], '#ff2a2a');
        drawPoly(ctx, [P(hw * 0.5, 0.56, -hl - 0.02), P(hw * 0.9, 0.56, -hl - 0.02), P(hw * 0.9, 0.68, -hl - 0.02), P(hw * 0.5, 0.68, -hl - 0.02)], '#ff2a2a');
      } else {
        const ph = Math.max(2, pb[1] - pt[1]), pw = Math.max(2, fx * 2.05 / pb[2]);
        const x1 = pb[0] - pw * 0.5, y1 = pt[1], cabY = y1 + ph * 0.4;
        ctx.fillStyle = c.col;
        ctx.fillRect(x1, cabY, pw, ph * 0.6);
        ctx.fillRect(pb[0] - pw * 0.36, y1, pw * 0.72, ph * 0.4 + 1);
        ctx.fillStyle = '#26282d';
        ctx.fillRect(pb[0] - pw * 0.28, y1 + ph * 0.1, pw * 0.56, ph * 0.28);
        ctx.fillStyle = '#ff2820';
        ctx.fillRect(x1 + 1, cabY + ph * 0.1, Math.max(1, pw * 0.16), Math.max(1, ph * 0.14));
        ctx.fillRect(x1 + pw - 1 - Math.max(1, pw * 0.16), cabY + ph * 0.1, Math.max(1, pw * 0.16), Math.max(1, ph * 0.14));
      }
    }

    if (!isCam) {
      // Glowing AR Predicted Trajectory Ribbon
      const pts2d = [];
      const p0 = proj(sim.x + 1.9 * sy, 0.05, sim.z + 1.9 * cyaw);
      if (p0) pts2d.push(p0);
      for (const [wx, wz] of sim.wps) {
        if (wz < 1.8) continue;
        const p = proj(sim.x + wx * cyaw + wz * sy, 0.05, sim.z - wx * sy + wz * cyaw);
        if (p) pts2d.push(p);
      }
      if (pts2d.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(pts2d[0][0], pts2d[0][1]);
        for (let i = 1; i < pts2d.length; i++) ctx.lineTo(pts2d[i][0], pts2d[i][1]);
        ctx.stroke();

        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#ecfeff';
        for (let i = 1; i < pts2d.length; i++) {
          ctx.beginPath(); ctx.arc(pts2d[i][0], pts2d[i][1], 3.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Detailed 3D Ego Car
      const P = (lx, ly, lz) => proj(sim.x + lx * cyaw + lz * sy, ly, sim.z - lx * sy + lz * cyaw);
      const hw = 0.98, hl = 1.95;
      const tailCol = lastBrk > 0.1 ? '#ff4d4d' : '#dc2626';
      drawPoly(ctx, [P(-hw * 1.15, 0.01, -hl), P(hw * 1.15, 0.01, -hl), P(hw * 1.15, 0.01, hl), P(-hw * 1.15, 0.01, hl)], 'rgba(2,6,12,0.62)');
      drawPoly(ctx, [P(-0.74, 1.32, -0.85), P(0.74, 1.32, -0.85), P(0.74, 1.32, 0.65), P(-0.74, 1.32, 0.65)], '#0ea5e9');
      drawPoly(ctx, [P(-0.24, 1.32, -0.28), P(0.24, 1.32, -0.28), P(0.24, 1.43, -0.28), P(-0.24, 1.43, -0.28)], '#0f172a');
      drawPoly(ctx, [P(-0.15, 1.36, -0.29), P(0.15, 1.36, -0.29), P(0.15, 1.40, -0.29), P(-0.15, 1.40, -0.29)], '#22d3ee');
      drawPoly(ctx, [P(-hw * 0.85, 0.78, -1.05), P(hw * 0.85, 0.78, -1.05), P(0.74, 1.32, -0.85), P(-0.74, 1.32, -0.85)], '#0b1322');
      drawPoly(ctx, [P(-hw, 0.18, -hl), P(hw, 0.18, -hl), P(hw, 0.78, -hl), P(-hw, 0.78, -hl)], '#0284c7');
      drawPoly(ctx, [P(-hw * 0.9, 0.16, -hl - 0.01), P(hw * 0.9, 0.16, -hl - 0.01), P(hw * 0.9, 0.30, -hl - 0.01), P(-hw * 0.9, 0.30, -hl - 0.01)], '#0f172a');
      drawPoly(ctx, [P(-hw * 0.84, 0.78, -hl - 0.03), P(hw * 0.84, 0.78, -hl - 0.03), P(hw * 0.84, 0.86, -hl - 0.03), P(-hw * 0.84, 0.86, -hl - 0.03)], '#0f172a');
      drawPoly(ctx, [P(-hw * 0.92, 0.56, -hl - 0.02), P(-hw * 0.50, 0.56, -hl - 0.02), P(-hw * 0.50, 0.68, -hl - 0.02), P(-hw * 0.92, 0.68, -hl - 0.02)], tailCol);
      drawPoly(ctx, [P(hw * 0.50, 0.56, -hl - 0.02), P(hw * 0.92, 0.56, -hl - 0.02), P(hw * 0.92, 0.68, -hl - 0.02), P(hw * 0.50, 0.68, -hl - 0.02)], tailCol);
    }
  }

  function updateSidePanels() {
    renderScene(camCtx, 128, 72, true);
    const id = camCtx.getImageData(0, 0, 128, 72).data;
    const ipmImg = ipmCtx.createImageData(24, 24);
    const fx = 128 * 0.68, cx = 64, cy = 72 * 0.42, sp = Math.sin(0.1), cp = Math.cos(0.1);
    for (let r = 0; r < 24; r++) {
      const z = (1 - (r + 0.5) / 24) * 38;
      for (let c = 0; c < 24; c++) {
        const x = ((c + 0.5) / 24) * 24 - 12;
        const o = (r * 24 + c) * 4;
        const u = cx + fx * (x / (-(-1.45) * sp + z * cp));
        const v = cy - fx * ((-1.45 * cp + z * sp) / (-(-1.45) * sp + z * cp));
        if (z < 1.8 || u < 1 || u >= 127 || v < 30 || v >= 71) {
          ipmImg.data[o] = 15; ipmImg.data[o + 1] = 23; ipmImg.data[o + 2] = 42; ipmImg.data[o + 3] = 255;
        } else {
          const p = ((v | 0) * 128 + (u | 0)) * 4;
          ipmImg.data[o] = id[p]; ipmImg.data[o + 1] = id[p + 1]; ipmImg.data[o + 2] = id[p + 2]; ipmImg.data[o + 3] = 255;
        }
      }
    }
    const tmp = document.createElement('canvas'); tmp.width = 24; tmp.height = 24;
    tmp.getContext('2d').putImageData(ipmImg, 0, 0);
    ipmCtx.imageSmoothingEnabled = false;
    ipmCtx.drawImage(tmp, 0, 0, 96, 96);

    if (ortSession && useOnnx && ortOut && ortOut.bevProbs) {
      const bImg = bevCtx.createImageData(24, 24);
      const bev = ortOut.bevProbs;
      for (let i = 0; i < 576; i++) {
        const pR = bev[i], pS = bev[576 + i], pD = bev[1152 + i];
        let R = 15, G = 23, B = 42;
        if (pD > 0.4) { R = 239; G = 68; B = 68; }
        else if (pS > 0.4) { R = 245; G = 158; B = 11; }
        else if (pR > 0.45) { R = 71; G = 85; B = 105; }
        const o = i * 4;
        bImg.data[o] = R; bImg.data[o + 1] = G; bImg.data[o + 2] = B; bImg.data[o + 3] = 255;
      }
      const bTmp = document.createElement('canvas'); bTmp.width = 24; bTmp.height = 24;
      bTmp.getContext('2d').putImageData(bImg, 0, 0);
      bevCtx.imageSmoothingEnabled = false;
      bevCtx.drawImage(bTmp, 0, 0, 96, 96);
    } else {
      bevCtx.fillStyle = '#0f172a'; bevCtx.fillRect(0, 0, 96, 96);
      bevCtx.fillStyle = '#334155'; bevCtx.fillRect(26, 0, 44, 96);
    }
    bevCtx.strokeStyle = '#22c55e'; bevCtx.lineWidth = 2;
    bevCtx.beginPath(); bevCtx.moveTo(48, 92);
    for (const [wx, wz] of sim.wps) bevCtx.lineTo((wx + 12) / 24 * 96, (1 - wz / 38) * 96);
    bevCtx.stroke();
  }

  let lastTs = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!sim) return;
    const dt = Math.min(0.035, lastTs ? (ts - lastTs) / 1000 : 0.0167);
    lastTs = ts;

    if (!paused) {
      for (const c of sim.tr.cars) {
        c.s = (c.s + c.vS * dt) % sim.tr.totalLen;
        const [cx, cz, idx] = pointAtS(sim.tr, c.s, c.lat);
        c.x = cx; c.z = cz; c.yaw = sim.tr.yaws[idx];
      }
      if (ortSession && useOnnx && !ortBusy && ts - lastOrtTs >= 50) {
        lastOrtTs = ts;
        runOnnxStep();
      }
      const [steer, thr, brk] = computeV7Control();
      lastSteer = steer; lastThr = thr; lastBrk = brk;
      const accel = 7.5 * thr - 16.0 * brk - (0.25 + 0.025 * sim.speed);
      sim.speed = Math.max(0, Math.min(22, sim.speed + accel * dt));
      const yr = (sim.speed / 2.6) * Math.tan(0.52 * steer);
      const midYaw = sim.yaw + 0.5 * yr * dt;
      sim.yaw = wrapAngle(sim.yaw + yr * dt);
      sim.x += Math.sin(midYaw) * sim.speed * dt;
      sim.z += Math.cos(midYaw) * sim.speed * dt;
      sim.timeS += dt;

      let st = sampleTrack(sim.tr, sim.x, sim.z);
      const halfW = sim.tr.width * 0.5 - 0.85;
      let hit = false;
      if (Math.abs(st.lat) > halfW + 0.6) {
        hit = true;
        const n = sim.tr.normals[st.idx];
        const excess = Math.abs(st.lat) - (halfW + 0.5);
        sim.x -= Math.sign(st.lat) * excess * n[0];
        sim.z -= Math.sign(st.lat) * excess * n[1];
        sim.speed *= 0.65;
        st = sampleTrack(sim.tr, sim.x, sim.z);
      }

      for (const c of sim.tr.cars) {
        if (Math.hypot(sim.x - c.x, sim.z - c.z) < c.radius + 0.80) {
          hit = true;
          sim.speed *= 0.45;
          break;
        }
      }

      if (hit && sim.timeS - sim.lastColT > 0.75) {
        sim.cols += 1;
        sim.lastColT = sim.timeS;
      }

      const L = sim.tr.totalLen;
      sim.unwrappedS += ((st.along - sim.prevS + L * 0.5) % L + L) % L - L * 0.5;
      sim.prevS = st.along;

      document.getElementById('kSpd').textContent = `${sim.speed.toFixed(1)} m/s`;
      document.getElementById('kLat').textContent = `${st.lat >= 0 ? '+' : ''}${st.lat.toFixed(2)} m`;
      document.getElementById('kProg').textContent = `${Math.min(100, (sim.unwrappedS / L) * 100).toFixed(1)}%`;
      document.getElementById('kCol').textContent = String(sim.cols);
      document.getElementById('hudSign').textContent = `لافتة: ${SIGN_LABELS[sim.signId]}`;
      document.getElementById('hudKmh').textContent = String(Math.round(sim.speed * 3.6));
      document.getElementById('steerNeedle').style.transform = `rotate(${(steer * 48).toFixed(1)}deg)`;
      document.getElementById('barThr').style.width = `${Math.round(thr * 100)}%`;
      document.getElementById('barBrk').style.width = `${Math.round(brk * 100)}%`;
      document.getElementById('hudLane').textContent = st.lat >= 0 ? `الحارة اليمنى (+${st.lat.toFixed(2)}m)` : `التجاوز / اليسرى (${st.lat.toFixed(2)}m)`;
      updateSidePanels();
    }

    const r = mainCvs.getBoundingClientRect();
    if (mainCvs.width !== Math.round(r.width) || mainCvs.height !== Math.round(r.height)) {
      mainCvs.width = Math.round(r.width); mainCvs.height = Math.round(r.height);
    }
    if (mainCvs.width > 0 && mainCvs.height > 0) renderScene(mainCtx, mainCvs.width, mainCvs.height, false);
  }

  driverBtn.onclick = () => {
    if (!ortSession) return;
    useOnnx = !useOnnx;
    syncDriverUI();
  };
  document.getElementById('trackSel').onchange = resetSim;
  document.getElementById('weatherSel').onchange = e => { weather = e.target.value; };
  document.getElementById('pauseBtn').onclick = () => {
    paused = !paused;
    document.getElementById('pauseBtn').textContent = paused ? 'استئناف' : 'إيقاف';
  };
  document.getElementById('resetBtn').onclick = resetSim;

  document.getElementById('onnxFile').onchange = async e => {
    const file = e.target.files[0];
    if (!file || typeof ort === 'undefined') return;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.simd = true;
    const buf = await file.arrayBuffer();
    ortSession = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'] });
    ortH = new ort.Tensor('float32', new Float32Array(48 * 24 * 24), [1, 48, 24, 24]);
    useOnnx = true;
    document.getElementById('engineBadge').textContent = `ONNX Runtime Web (${file.name})`;
    syncDriverUI();
  };

  async function tryAutoLoadOnnx() {
    if (typeof ort === 'undefined') return;
    try {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;
      const resp = await fetch('../../checkpoints/v7/masar60_v7_mobilebev.onnx');
      if (!resp.ok) return;
      const buf = await resp.arrayBuffer();
      ortSession = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'] });
      ortH = new ort.Tensor('float32', new Float32Array(48 * 24 * 24), [1, 48, 24, 24]);
      useOnnx = true;
      document.getElementById('engineBadge').textContent = 'ONNX Runtime Web (V7 MobileBEV)';
      syncDriverUI();
    } catch (e) {
      console.warn('ONNX auto-load failed:', e);
    }
  }

  resetSim();
  tryAutoLoadOnnx();
  requestAnimationFrame(loop);
})();
