
    function decodeF32Base64(b64) {
      let bytes;
      if (typeof Buffer !== 'undefined') {
        bytes = Buffer.from(b64, 'base64');
        return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
      }
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return new Float32Array(u8.buffer);
    }

    class Masar60V51Brain {
      constructor() {
        const all = decodeF32Base64(V51_WEIGHTS_B64);
        this.W = {};
        for (const [k, [off, sz]] of Object.entries(V51_META)) {
          this.W[k] = all.subarray(off, off + sz);
        }
        this.h = new Float32Array(48 * 24 * 24);
      }
      reset() {
        this.h.fill(0);
      }
      conv2d(inp, C, H, W, w, b, Co, k, stride, pad, relu) {
        const Ho = Math.floor((H + 2 * pad - k) / stride) + 1;
        const Wo = Math.floor((W + 2 * pad - k) / stride) + 1;
        const out = new Float32Array(Co * Ho * Wo);
        if (k === 1 && stride === 1 && pad === 0) {
          const HW = H * W;
          for (let co = 0; co < Co; co++) {
            const bv = b[co], wCo = co * C, oCo = co * HW;
            out.fill(bv, oCo, oCo + HW);
            for (let ci = 0; ci < C; ci++) {
              const wv = w[wCo + ci], iCo = ci * HW;
              for (let i = 0; i < HW; i++) out[oCo + i] += inp[iCo + i] * wv;
            }
            if (relu) { for (let i = 0; i < HW; i++) if (out[oCo + i] < 0) out[oCo + i] = 0; }
          }
          return out;
        }
        if (k === 3 && pad === 1) {
          const Hp = H + 2, Wp = W + 2, pHW = Hp * Wp;
          const padded = new Float32Array(C * pHW);
          for (let ci = 0; ci < C; ci++) {
            const iBase = ci * H * W, pBase = ci * pHW;
            for (let r = 0; r < H; r++) padded.set(inp.subarray(iBase + r * W, iBase + (r + 1) * W), pBase + (r + 1) * Wp + 1);
          }
          const oHW = Ho * Wo;
          for (let co = 0; co < Co; co++) {
            const bv = b[co], wCo = co * C * 9, oCo = co * oHW;
            out.fill(bv, oCo, oCo + oHW);
            for (let ci = 0; ci < C; ci++) {
              const wCi = wCo + ci * 9, pCi = ci * pHW;
              const w0 = w[wCi], w1 = w[wCi + 1], w2 = w[wCi + 2], w3 = w[wCi + 3], w4 = w[wCi + 4], w5 = w[wCi + 5], w6 = w[wCi + 6], w7 = w[wCi + 7], w8 = w[wCi + 8];
              for (let oh = 0; oh < Ho; oh++) {
                const r0 = pCi + (oh * stride) * Wp;
                const r1 = r0 + Wp, r2 = r1 + Wp, oRow = oCo + oh * Wo;
                if (stride === 1) {
                  for (let ow = 0; ow < Wo; ow++) {
                    out[oRow + ow] +=
                      padded[r0 + ow] * w0 + padded[r0 + ow + 1] * w1 + padded[r0 + ow + 2] * w2 +
                      padded[r1 + ow] * w3 + padded[r1 + ow + 1] * w4 + padded[r1 + ow + 2] * w5 +
                      padded[r2 + ow] * w6 + padded[r2 + ow + 1] * w7 + padded[r2 + ow + 2] * w8;
                  }
                } else {
                  for (let ow = 0; ow < Wo; ow++) {
                    const c0 = ow * stride;
                    out[oRow + ow] +=
                      padded[r0 + c0] * w0 + padded[r0 + c0 + 1] * w1 + padded[r0 + c0 + 2] * w2 +
                      padded[r1 + c0] * w3 + padded[r1 + c0 + 1] * w4 + padded[r1 + c0 + 2] * w5 +
                      padded[r2 + c0] * w6 + padded[r2 + c0 + 1] * w7 + padded[r2 + c0 + 2] * w8;
                  }
                }
              }
            }
            if (relu) { for (let i = 0; i < oHW; i++) if (out[oCo + i] < 0) out[oCo + i] = 0; }
          }
          return out;
        }
        const kk = k * k;
        for (let co = 0; co < Co; co++) {
          const bv = b[co], wCo = co * C * kk, oCo = co * Ho * Wo;
          for (let oh = 0; oh < Ho; oh++) {
            const ih0 = oh * stride - pad;
            for (let ow = 0; ow < Wo; ow++) {
              const iw0 = ow * stride - pad;
              let sum = bv;
              for (let ci = 0; ci < C; ci++) {
                const wCi = wCo + ci * kk, iCi = ci * H * W;
                for (let kh = 0; kh < k; kh++) {
                  const ih = ih0 + kh;
                  if (ih < 0 || ih >= H) continue;
                  const iRow = iCi + ih * W, wRow = wCi + kh * k;
                  for (let kw = 0; kw < k; kw++) {
                    const iw = iw0 + kw;
                    if (iw < 0 || iw >= W) continue;
                    sum += inp[iRow + iw] * w[wRow + kw];
                  }
                }
              }
              out[oCo + oh * Wo + ow] = (relu && sum < 0) ? 0 : sum;
            }
          }
        }
        return out;
      }
      groupNorm8(x, C, HW, gamma, beta, relu) {
        const G = 8, cpg = C / G;
        const out = new Float32Array(C * HW);
        for (let g = 0; g < G; g++) {
          const c0 = g * cpg, n = cpg * HW;
          let mean = 0;
          for (let c = c0; c < c0 + cpg; c++) {
            const base = c * HW;
            for (let i = 0; i < HW; i++) mean += x[base + i];
          }
          mean /= n;
          let v = 0;
          for (let c = c0; c < c0 + cpg; c++) {
            const base = c * HW;
            for (let i = 0; i < HW; i++) { const d = x[base + i] - mean; v += d * d; }
          }
          const inv = 1.0 / Math.sqrt(v / n + 1e-5);
          for (let c = c0; c < c0 + cpg; c++) {
            const base = c * HW, gw = gamma[c], gb = beta[c];
            for (let i = 0; i < HW; i++) {
              let val = (x[base + i] - mean) * inv * gw + gb;
              if (relu && val < 0) val = 0;
              out[base + i] = val;
            }
          }
        }
        return out;
      }
      linear(inp, w, b, Co, Ci, act) {
        const out = new Float32Array(Co);
        for (let co = 0; co < Co; co++) {
          let s = b[co];
          const off = co * Ci;
          for (let ci = 0; ci < Ci; ci++) s += inp[ci] * w[off + ci];
          if (act === 'relu') out[co] = s > 0 ? s : 0;
          else if (act === 'tanh') out[co] = Math.tanh(s);
          else out[co] = s;
        }
        return out;
      }
      step(imgCHW, speedNorm) {
        const W = this.W;
        // 1. Visual Encoder: 3x54x96 -> 24x27x48 -> 48x14x24 -> 64x7x12 -> 64x7x12
        let x = this.conv2d(imgCHW, 3, 54, 96, W.enc0_w, W.enc0_b, 24, 5, 2, 2, true);
        x = this.conv2d(x, 24, 27, 48, W.enc1_w, W.enc1_b, 48, 3, 2, 1, true);
        x = this.conv2d(x, 48, 14, 24, W.enc2_w, W.enc2_b, 64, 3, 2, 1, true);
        x = this.conv2d(x, 64, 7, 12, W.enc3_w, W.enc3_b, 64, 3, 1, 1, true);

        // 2. Depth probs [12, 7, 12] + Context [32, 7, 12] + Expected Depth [7, 12]
        const dLog = this.conv2d(x, 64, 7, 12, W.dep_w, W.dep_b, 12, 1, 1, 0, false);
        const ctx = this.conv2d(x, 64, 7, 12, W.ctx_w, W.ctx_b, 32, 1, 1, 0, false);
        const dProb = new Float32Array(12 * 84);
        const depthPred = new Float32Array(84);
        const dbins = W.dbins;
        for (let hw = 0; hw < 84; hw++) {
          let mx = -1e9;
          for (let d = 0; d < 12; d++) { const v = dLog[d * 84 + hw]; if (v > mx) mx = v; }
          let se = 0;
          for (let d = 0; d < 12; d++) { const e = Math.exp(dLog[d * 84 + hw] - mx); dProb[d * 84 + hw] = e; se += e; }
          let expD = 0;
          for (let d = 0; d < 12; d++) { const p = dProb[d * 84 + hw] / se; dProb[d * 84 + hw] = p; expD += p * dbins[d]; }
          depthPred[hw] = expD;
        }

        // 3. Sparse Pinhole K^-1 Lift-Splat -> bevRaw [32, 24, 24]
        const bevRaw = new Float32Array(32 * 576);
        const nSp = V51_SPARSE_W.length;
        for (let s = 0; s < nSp; s++) {
          const fIdx = V51_SPARSE_F[s];
          const bIdx = V51_SPARSE_B[s];
          const sw = V51_SPARSE_W[s];
          const hw = fIdx % 84;
          const pw = dProb[fIdx] * sw;
          for (let c = 0; c < 32; c++) {
            bevRaw[c * 576 + bIdx] += ctx[c * 84 + hw] * pw;
          }
        }

        // 4. BEV Pre + GroupNorm8 + ReLU -> ConvGRUCell(48, 48)
        let bevIn = this.conv2d(bevRaw, 32, 24, 24, W.bpre_w, W.bpre_b, 48, 3, 1, 1, false);
        bevIn = this.groupNorm8(bevIn, 48, 576, W.gn1_w, W.gn1_b, true);

        const xh = new Float32Array(96 * 576);
        xh.set(bevIn, 0);
        xh.set(this.h, 48 * 576);
        const zr = this.conv2d(xh, 96, 24, 24, W.gru_gw, W.gru_gb, 96, 3, 1, 1, false);
        const zGate = new Float32Array(48 * 576);
        const xrh = new Float32Array(96 * 576);
        xrh.set(bevIn, 0);
        for (let i = 0; i < 48 * 576; i++) {
          zGate[i] = 1.0 / (1.0 + Math.exp(-zr[i]));
          const r = 1.0 / (1.0 + Math.exp(-zr[48 * 576 + i]));
          xrh[48 * 576 + i] = r * this.h[i];
        }
        let cand = this.conv2d(xrh, 96, 24, 24, W.gru_cw, W.gru_cb, 48, 3, 1, 1, false);
        cand = this.groupNorm8(cand, 48, 576, W.gn2_w, W.gn2_b, false);
        const hNext = new Float32Array(48 * 576);
        for (let i = 0; i < 48 * 576; i++) {
          const ht = Math.tanh(cand[i]);
          const z = zGate[i];
          hNext[i] = (1.0 - z) * this.h[i] + z * ht;
        }
        this.h = hNext;

        // 5. BEV Decoder -> 5x24x24 probs [road, static, dynamic, fut0.5s, fut1.0s]
        let bd = this.conv2d(hNext, 48, 24, 24, W.bdec0_w, W.bdec0_b, 32, 3, 1, 1, true);
        bd = this.conv2d(bd, 32, 24, 24, W.bdec2_w, W.bdec2_b, 5, 1, 1, 0, false);
        const bevProbs = new Float32Array(5 * 576);
        for (let i = 0; i < 5 * 576; i++) bevProbs[i] = 1.0 / (1.0 + Math.exp(-bd[i]));

        // 6. BEV Pool -> 128 + speed -> Planner MLP (96) -> Waypoints + Modes + Signed Control
        let bp = this.conv2d(hNext, 48, 24, 24, W.bp0_w, W.bp0_b, 48, 3, 2, 1, true);
        bp = this.conv2d(bp, 48, 12, 12, W.bp2_w, W.bp2_b, 64, 3, 2, 1, true);
        bp = this.conv2d(bp, 64, 6, 6, W.bp4_w, W.bp4_b, 64, 3, 2, 1, true);
        const zBev = this.linear(bp, W.bp7_w, W.bp7_b, 128, 576, 'relu');
        const zFuse = new Float32Array(129);
        zFuse.set(zBev, 0);
        zFuse[128] = speedNorm;
        const pFeat = this.linear(zFuse, W.pmlp_w, W.pmlp_b, 96, 129, 'relu');

        const wpModes = this.linear(pFeat, W.wp_w, W.wp_b, 36, 96, 'none');
        const modeLog = this.linear(pFeat, W.mode_w, W.mode_b, 3, 96, 'none');
        let mMax = Math.max(modeLog[0], modeLog[1], modeLog[2]);
        let mSum = Math.exp(modeLog[0] - mMax) + Math.exp(modeLog[1] - mMax) + Math.exp(modeLog[2] - mMax);
        const modeProbs = new Float32Array([
          Math.exp(modeLog[0] - mMax) / mSum, Math.exp(modeLog[1] - mMax) / mSum, Math.exp(modeLog[2] - mMax) / mSum
        ]);

        const sa = this.linear(pFeat, W.ctrl_w, W.ctrl_b, 2, 96, 'tanh');
        const ctrl = new Float32Array([sa[0], sa[1] > 0 ? sa[1] : 0, sa[1] < 0 ? -sa[1] : 0]);
        return { ctrl, wpModes, modeProbs, bevProbs, depthPred, hNext };
      }
    }

    // =========================================================================
    // Exact Masar60 V5 Dynamic Track, Weather & Pinhole 3D Renderer + Pro Visuals
    // =========================================================================
    const TRACK_PRESETS = {
      train_chicane: [75.0, 58.0, [[2, 0.16, 0.3], [3, 0.14, 1.1], [4, 0.08, 2.0]]],
      train_serpent: [82.0, 54.0, [[2, 0.12, 1.2], [3, 0.18, 0.4], [5, 0.07, 0.8]]],
      train_clover: [72.0, 68.0, [[3, 0.17, 0.0], [4, 0.12, 0.9], [2, 0.09, 2.2]]],
      train_switchback: [86.0, 60.0, [[2, 0.18, 0.7], [4, 0.13, 1.5], [5, 0.06, 2.5]]],
      test_gauntlet: [78.0, 62.0, [[2, 0.15, 2.1], [3, 0.16, 1.8], [4, 0.10, 0.5]]],
      test_s_ridge: [84.0, 56.0, [[2, 0.14, 0.2], [3, 0.15, 2.4], [5, 0.08, 1.4]]],
    };

    const WEATHER_PROFILES = {
      daylight: { sky: [175, 205, 228], skyTop: [110, 162, 210], ground: [86, 128, 82], groundFar: [70, 104, 70], road: [64, 68, 72], fog: [205, 210, 215], beta: 0.002, amb: 1.02, hl: 0.0, noise: 1.5 },
      sunset: { sky: [225, 145, 115], skyTop: [92, 72, 118], ground: [96, 92, 58], groundFar: [74, 66, 46], road: [72, 58, 62], fog: [215, 155, 130], beta: 0.012, amb: 0.88, hl: 0.25, noise: 2.0 },
      overcast_fog: { sky: [200, 198, 195], skyTop: [162, 166, 170], ground: [88, 108, 86], groundFar: [135, 142, 135], road: [80, 78, 78], fog: [200, 198, 195], beta: 0.032, amb: 0.90, hl: 0.15, noise: 2.5 },
      night: { sky: [18, 22, 32], skyTop: [5, 8, 16], ground: [24, 32, 22], groundFar: [14, 18, 16], road: [30, 30, 32], fog: [22, 24, 28], beta: 0.010, amb: 0.36, hl: 1.65, noise: 3.5 },
      night_fog: { sky: [46, 42, 44], skyTop: [24, 22, 28], ground: [28, 34, 26], groundFar: [40, 38, 38], road: [38, 36, 36], fog: [66, 60, 58], beta: 0.032, amb: 0.38, hl: 1.65, noise: 4.5 },
    };

    const TRACK_LABELS = {
      test_gauntlet: 'Test Gauntlet',
      test_s_ridge: 'Test S-Ridge',
      train_chicane: 'Train Chicane',
      train_serpent: 'Train Serpent',
      train_clover: 'Train Clover',
      train_switchback: 'Train Switchback'
    };

    const WEATHER_LABELS = {
      daylight: 'Daylight',
      sunset: 'Sunset',
      overcast_fog: 'Physical Fog',
      night: 'Night + Beams',
      night_fog: 'OOD Night Fog'
    };

    const NIGHT_STARS = Array.from({ length: 42 }, (_, i) => ({
      u: ((i * 73 + 19) % 97) / 97,
      v: ((i * 41 + 7) % 83) / 83,
      r: (i % 3 === 0) ? 1.4 : 0.9,
      a: 0.35 + ((i * 29) % 10) * 0.055
    }));

    function mulberry32(a) {
      return function () {
        let t = a += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function wrapAngle(a) { return ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; }

    function makeTrack(name, seed = 77) {
      const rng = mulberry32(seed * 997 + 13);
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
      const tr = { name, pts, diffs, segLens, cumS, totalLen, tangents, normals, yaws, width, staticObs: [], dynAgents: [] };

      const kinds = ['cone', 'barrier', 'barrel'];
      const lanes = [-2.9, -1.9, 1.9, 2.9];
      const staticS = [];
      for (let i = 0; i < 10; i++) {
        const sAt = totalLen * (0.08 + 0.84 * (i + 0.5) / 10);
        staticS.push(sAt);
        const lane = lanes[(i + (rng() > 0.5 ? 1 : 0)) % lanes.length];
        const [ox, oz, idx] = pointAtS(tr, sAt, lane);
        const kind = kinds[Math.floor(rng() * 3)];
        tr.staticObs.push({ kind, isDyn: false, x: ox, z: oz, s: sAt, lat: lane, radius: kind === 'barrier' ? 1.0 : 0.62, yaw: yaws[idx] });
      }

      const carCols = [[210, 80, 40], [35, 140, 210], [90, 185, 50], [205, 195, 190], [230, 165, 35]];
      for (let i = 0; i < 5; i++) {
        const s0 = totalLen * (0.10 + 0.80 * (i + 0.5) / 5);
        const lane = (i % 2 === 0) ? -2.45 : 2.45;
        const vS = 4.2 + rng() * 3.0;
        const [ox, oz, idx] = pointAtS(tr, s0, lane);
        tr.dynAgents.push({ kind: 'traffic_car', isDyn: true, s0, s: s0, vS, lat0: lane, lat: lane, amp: 0, omega: 0, phase: 0, x: ox, z: oz, yaw: yaws[idx], radius: 1.15, col: carCols[i] });
      }

      for (let j = 0; j < 3; j++) {
        let sAt = totalLen * (0.16 + 0.70 * (j + 0.5) / 3);
        for (let k = 0; k < 12; k++) {
          let minD = 999;
          for (const ss of staticS) minD = Math.min(minD, Math.abs(((sAt - ss + totalLen / 2) % totalLen + totalLen) % totalLen - totalLen / 2));
          if (minD >= 18.0) break;
          sAt = (sAt + 11.0) % totalLen;
        }
        const amp = 1.05 + rng() * 0.30, omega = 0.50 + rng() * 0.30, phase = rng() * Math.PI * 2;
        const latInit = amp * Math.sin(phase);
        const [ox, oz, idx] = pointAtS(tr, sAt, latInit);
        tr.dynAgents.push({ kind: 'crossing_agent', isDyn: true, s0: sAt, s: sAt, vS: 0, lat0: 0, lat: latInit, amp, omega, phase, x: ox, z: oz, yaw: yaws[idx], radius: 0.72, col: [255, 215, 20] });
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
      const idx = lo;
      const frac = (sVal - tr.cumS[idx]) / Math.max(1e-6, tr.segLens[idx]);
      const x = tr.pts[idx][0] + tr.diffs[idx][0] * frac + tr.normals[idx][0] * lat;
      const z = tr.pts[idx][1] + tr.diffs[idx][1] * frac + tr.normals[idx][1] * lat;
      return [x, z, idx];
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
      const along = tr.cumS[best] + proj;
      const lat = rx * tr.normals[best][0] + rz * tr.normals[best][1];
      return { idx: best, along, lat, tyaw: tr.yaws[best] };
    }

    // --- Cached DOM References ---
    const DOM = {
      trackSel: document.getElementById('trackSel'),
      weatherSel: document.getElementById('weatherSel'),
      camSel: document.getElementById('camSel'),
      modeBtn: document.getElementById('modeBtn'),
      modeBtnText: document.getElementById('modeBtnText'),
      blindBtn: document.getElementById('blindBtn'),
      blindBanner: document.getElementById('blindBanner'),
      disengageBanner: document.getElementById('disengageBanner'),
      recoverBtn: document.getElementById('recoverBtn'),
      pauseBtn: document.getElementById('pauseBtn'),
      pauseBtnText: document.getElementById('pauseBtnText'),
      pauseIcon: document.getElementById('pauseIcon'),
      stepBtn: document.getElementById('stepBtn'),
      resetBtn: document.getElementById('resetBtn'),
      focusBtn: document.getElementById('focusBtn'),
      focusIcon: document.getElementById('focusIcon'),
      arBtn: document.getElementById('arBtn'),
      heatToggleBtn: document.getElementById('heatToggleBtn'),
      statusDot: document.getElementById('statusDot'),
      hudModeText: document.getElementById('hudModeText'),
      hudTrackLbl: document.getElementById('hudTrackLbl'),
      hudWeatherLbl: document.getElementById('hudWeatherLbl'),
      hudLapNum: document.getElementById('hudLapNum'),
      hudLapTime: document.getElementById('hudLapTime'),
      hudBestLap: document.getElementById('hudBestLap'),
      hudTtc: document.getElementById('hudTtc'),
      hudSpeedNum: document.getElementById('hudSpeedNum'),
      hudKmh: document.getElementById('hudKmh'),
      hudProgText: document.getElementById('hudProgText'),
      hudProgFill: document.getElementById('hudProgFill'),
      lapToast: document.getElementById('lapToast'),
      lapToastTitle: document.getElementById('lapToastTitle'),
      lapToastBody: document.getElementById('lapToastBody'),
      touchPad: document.getElementById('touchPad'),
      ctrlModeLbl: document.getElementById('ctrlModeLbl'),
      kSpeed: document.getElementById('kSpeed'),
      kProg: document.getElementById('kProg'),
      kCol: document.getElementById('kCol'),
      kLat: document.getElementById('kLat'),
      kMode: document.getElementById('kMode'),
      kMs: document.getElementById('kMs'),
      bSteer: document.getElementById('bSteer'),
      vSteer: document.getElementById('vSteer'),
      bThr: document.getElementById('bThr'),
      vThr: document.getElementById('vThr'),
      bBrk: document.getElementById('bBrk'),
      vBrk: document.getElementById('vBrk'),
      mainCanvas: document.getElementById('mainCanvas'),
      bevCanvas: document.getElementById('bevCanvas'),
      futCanvas: document.getElementById('futCanvas'),
      sensorCanvas: document.getElementById('sensorCanvas'),
      depthCanvas: document.getElementById('depthCanvas'),
      mapCanvas: document.getElementById('mapCanvas'),
      sparkCanvas: document.getElementById('sparkCanvas'),
      sparkStats: document.getElementById('sparkStats'),
      viewportWrap: document.querySelector('.viewport-wrap'),
      mAvgSpd: document.getElementById('mAvgSpd'),
      mMaxLat: document.getElementById('mMaxLat'),
      mMinTtc: document.getElementById('mMinTtc'),
      mAvgMs: document.getElementById('mAvgMs'),
      logCountLbl: document.getElementById('logCountLbl'),
      exportCsvBtn: document.getElementById('exportCsvBtn'),
      exportJsonBtn: document.getElementById('exportJsonBtn'),
      hoverVal: document.getElementById('hoverVal'),
      zoomModal: document.getElementById('zoomModal'),
      zoomTitle: document.getElementById('zoomTitle'),
      zoomCanvas: document.getElementById('zoomCanvas'),
      zoomCloseBtn: document.getElementById('zoomCloseBtn'),
    };

    // --- Simulator State & Background Web Worker Brain ---
    let syncBrain = null, brainWorker = null, workerReady = false, workerPending = 0, brainEpoch = 0;
    function getSyncBrain() {
      if (!syncBrain) syncBrain = new Masar60V51Brain();
      return syncBrain;
    }
    function resetBrain() {
      brainEpoch += 1;
      if (brainWorker) brainWorker.postMessage({ type: 'reset' });
      if (syncBrain) syncBrain.reset();
    }

    let sim = null, weatherKey = 'daylight', camMode = 'chase';
    let autoMode = true, blindfold = false, paused = false;
    let arOverlay = true, heatmapMode = false, simSpeed = 1;
    let lastSteer = 0, lastThr = 0, lastBrk = 0, lastMs = 0, lastOut = null, lastTtc = Infinity;
    let manSteer = 0, manThr = 0, manBrk = 0;
    let toastTimer = null, zoomTargetId = null, needsRender = true;
    const keys = {};

    function clearKeys() {
      for (const k of Object.keys(keys)) keys[k] = false;
      document.querySelectorAll('.touch-btn.pressed').forEach(b => b.classList.remove('pressed'));
    }
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearKeys(); });

    function fmtLapTime(sec) {
      const m = Math.floor(sec / 60);
      const s = (sec % 60).toFixed(1).padStart(4, '0');
      return `${String(m).padStart(2, '0')}:${s}`;
    }

    function resetSim() {
      const tr = makeTrack(DOM.trackSel.value, 77);
      sim = {
        tr, x: tr.pts[0][0], z: tr.pts[0][1], yaw: tr.yaws[0], speed: 6.0,
        timeS: 0, prevS: 0, unwrappedS: 0, collisions: 0, steps: 0, lastHit: -999, lastHitTime: -999,
        lap: 1, lapStartTime: 0, lapStartCols: 0, bestLapTime: null,
        latSum: 0, latCount: 0, historyLat: [], historySpd: [],
        lastSampleTime: -999, lastDraw2dTime: -999,
        disengageSteps: 0, disengaged: false,
        telemetryLog: [], sumSpeed: 0, maxAbsLat: 0, minTtc: Infinity, sumInferMs: 0, inferCount: 0,
      };
      updateDynAgents(0);
      resetBrain();
      lastSteer = lastThr = lastBrk = 0;
      manSteer = manThr = manBrk = 0;
      lastOut = null;
      lastTtc = Infinity;
      needsRender = true;
      DOM.hudBestLap.textContent = '';
      DOM.lapToast.classList.remove('show');
      DOM.lapToast.setAttribute('aria-hidden', 'true');
      DOM.viewportWrap.classList.remove('ttc-danger-ring');
      DOM.mAvgSpd.textContent = '0.0 m/s';
      DOM.mMaxLat.textContent = '0.00 m';
      DOM.mMinTtc.textContent = '∞';
      DOM.mAvgMs.textContent = '0 ms';
      DOM.logCountLbl.textContent = '0 إطار مسجّل';
    }

    function updateDynAgents(tS) {
      const tr = sim.tr;
      for (const a of tr.dynAgents) {
        const sVal = ((a.s0 + a.vS * tS) % tr.totalLen + tr.totalLen) % tr.totalLen;
        const latVal = a.lat0 + a.amp * Math.sin(a.omega * tS + a.phase);
        const [ax, az, idx] = pointAtS(tr, sVal, latVal);
        a.x = ax; a.z = az; a.s = sVal; a.lat = latVal; a.yaw = tr.yaws[idx];
      }
    }

    function showLapToast(lapNum, lapSec, lapCols, avgLat) {
      DOM.lapToastTitle.textContent = `اكتملت اللفة ${lapNum}`;
      DOM.lapToastBody.textContent = `${fmtLapTime(lapSec)}  •  Col: ${lapCols}  •  AvgLat: ${avgLat.toFixed(2)}m`;
      DOM.lapToast.setAttribute('aria-hidden', 'false');
      DOM.lapToast.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        DOM.lapToast.classList.remove('show');
        DOM.lapToast.setAttribute('aria-hidden', 'true');
      }, 4500);
    }

    function computeMinTTC() {
      const sy = Math.sin(sim.yaw), cyaw = Math.cos(sim.yaw);
      let minTtc = Infinity;
      for (const o of sim.tr.staticObs.concat(sim.tr.dynAgents)) {
        const dx = o.x - sim.x, dz = o.z - sim.z;
        const xc = dx * cyaw - dz * sy;
        const zc = dx * sy + dz * cyaw;
        if (zc > 1.2 && zc < 38.0 && Math.abs(xc) < (o.radius + 1.05)) {
          const relV = sim.speed - (o.vS || 0);
          if (relV > 0.4) {
            const ttc = (zc - o.radius - 1.0) / relV;
            if (ttc > 0 && ttc < minTtc) minTtc = ttc;
          }
        }
      }
      return minTtc;
    }

    function stepPhysics(steer, thr, brk, dt = 0.05) {
      steer = Math.max(-1, Math.min(1, steer));
      thr = Math.max(0, Math.min(1, thr));
      brk = Math.max(0, Math.min(1, brk));
      const drag = 0.25 + 0.025 * sim.speed;
      const accel = 7.5 * thr - 16.0 * brk - drag;
      sim.speed = Math.max(0, Math.min(22.0, sim.speed + accel * dt));
      const yawRate = (sim.speed / 2.6) * Math.tan(0.52 * steer);
      const midYaw = sim.yaw + 0.5 * yawRate * dt;
      sim.yaw = wrapAngle(sim.yaw + yawRate * dt);
      sim.x += Math.sin(midYaw) * sim.speed * dt;
      sim.z += Math.cos(midYaw) * sim.speed * dt;
      sim.timeS += dt; sim.steps += 1;
      updateDynAgents(sim.timeS);

      const st = sampleTrack(sim.tr, sim.x, sim.z);
      const L = sim.tr.totalLen;
      const ds = ((st.along - sim.prevS + L / 2) % L + L) % L - L / 2;
      sim.unwrappedS += ds; sim.prevS = st.along;

      sim.latSum += Math.abs(st.lat);
      sim.latCount += 1;

      let hit = false;
      const halfW = sim.tr.width * 0.5 - 0.85;
      if (Math.abs(st.lat) > halfW + 0.6) {
        hit = true;
        const n = sim.tr.normals[st.idx];
        const ex = Math.abs(st.lat) - (halfW + 0.5);
        const sgn = st.lat >= 0 ? 1 : -1;
        sim.x -= sgn * ex * n[0]; sim.z -= sgn * ex * n[1];
        sim.speed *= 0.65;
      }
      for (const o of sim.tr.staticObs.concat(sim.tr.dynAgents)) {
        const dx = sim.x - o.x, dz = sim.z - o.z;
        if (dx * dx + dz * dz < (o.radius + 0.80) ** 2) { hit = true; sim.speed *= 0.45; break; }
      }
      if (hit && (sim.timeS - sim.lastHitTime) > 0.75) {
        sim.collisions += 1;
        sim.lastHit = sim.steps;
        sim.lastHitTime = sim.timeS;
      }

      // Check lap completion
      const completedLap = Math.floor(sim.unwrappedS / L) + 1;
      if (completedLap > sim.lap) {
        const lapDur = sim.timeS - sim.lapStartTime;
        const lapCols = sim.collisions - sim.lapStartCols;
        const avgLat = sim.latSum / Math.max(1, sim.latCount);
        if (sim.bestLapTime === null || lapDur < sim.bestLapTime) {
          sim.bestLapTime = lapDur;
          DOM.hudBestLap.textContent = `(أفضل ${fmtLapTime(lapDur)})`;
        }
        showLapToast(sim.lap, lapDur, lapCols, avgLat);
        sim.lap = completedLap;
        sim.lapStartTime = sim.timeS;
        sim.lapStartCols = sim.collisions;
        sim.latSum = 0;
        sim.latCount = 0;
      }

      // Record history for sparkline (~20 Hz cadence regardless of 60 FPS manual physics)
      if ((sim.timeS - sim.lastSampleTime) >= 0.048) {
        sim.lastSampleTime = sim.timeS;
        sim.historyLat.push(Math.abs(st.lat));
        sim.historySpd.push(sim.speed);
        if (sim.historyLat.length > 90) {
          sim.historyLat.shift();
          sim.historySpd.shift();
        }
      }

      return st;
    }

    // --- Exact 96x54 Sensor Renderer + Display-Only Visual & AR Upgrades ---
    const offCvs = document.createElement('canvas');
    offCvs.width = 96; offCvs.height = 54;
    const offCtx = offCvs.getContext('2d', { willReadFrequently: true });

    function rgbStr(c) { return `rgb(${c[0]},${c[1]},${c[2]})`; }

    function shadeRGB(c, factor, add = 0) {
      return [
        Math.min(255, Math.max(0, Math.round(c[0] * factor + add))),
        Math.min(255, Math.max(0, Math.round(c[1] * factor + add))),
        Math.min(255, Math.max(0, Math.round(c[2] * factor + add))),
      ];
    }

    function drawDisplaySkyAndHorizon(ctx, W, H, hy, wp, weatherKey, simYaw) {
      // Multi-stop atmospheric sky gradient
      const skyGrad = ctx.createLinearGradient(0, -10, 0, hy + 6);
      skyGrad.addColorStop(0, rgbStr(wp.skyTop));
      const midSky = [
        Math.round(wp.skyTop[0] * 0.45 + wp.sky[0] * 0.55),
        Math.round(wp.skyTop[1] * 0.45 + wp.sky[1] * 0.55),
        Math.round(wp.skyTop[2] * 0.45 + wp.sky[2] * 0.55),
      ];
      skyGrad.addColorStop(0.62, rgbStr(midSky));
      skyGrad.addColorStop(1, rgbStr(wp.sky));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-20, -20, W + 40, hy + 26);

      const yawOff = ((simYaw / (2 * Math.PI)) % 1 + 1) % 1;
      const mShift = -yawOff * W;

      if (weatherKey === 'daylight') {
        const sunX = W * 0.76, sunY = hy * 0.34;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, W * 0.22);
        sunGlow.addColorStop(0, 'rgba(255, 252, 235, 0.85)');
        sunGlow.addColorStop(0.25, 'rgba(254, 240, 199, 0.32)');
        sunGlow.addColorStop(1, 'rgba(254, 240, 199, 0.0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, 0, W, hy);
        // Subtle parallax clouds
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        const clouds = [[0.14, 0.26, 0.14], [0.42, 0.19, 0.18], [0.68, 0.29, 0.12], [0.89, 0.22, 0.15]];
        for (const rep of [0, W]) {
          for (const [cu, cv, cw] of clouds) {
            const cxp = mShift * 0.45 + rep + cu * W;
            const cyp = hy * cv;
            ctx.beginPath();
            ctx.ellipse(cxp, cyp, W * cw * 0.5, 10, 0, 0, Math.PI * 2);
            ctx.ellipse(cxp - W * cw * 0.18, cyp + 3, W * cw * 0.32, 7, 0, 0, Math.PI * 2);
            ctx.ellipse(cxp + W * cw * 0.20, cyp + 2, W * cw * 0.30, 8, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (weatherKey === 'sunset') {
        const sunX = W * 0.72, sunY = hy - 10;
        const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, W * 0.34);
        sunGrad.addColorStop(0, 'rgba(255, 245, 200, 0.92)');
        sunGrad.addColorStop(0.18, 'rgba(253, 186, 116, 0.55)');
        sunGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.26)');
        sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0.0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, W, hy + 8);

        // Warm horizon band
        const hBand = ctx.createLinearGradient(0, hy - 26, 0, hy + 4);
        hBand.addColorStop(0, 'rgba(251, 146, 60, 0.0)');
        hBand.addColorStop(1, 'rgba(251, 146, 60, 0.28)');
        ctx.fillStyle = hBand;
        ctx.fillRect(-20, hy - 26, W + 40, 30);
      } else if (weatherKey === 'night' || weatherKey === 'night_fog') {
        const starAlpha = weatherKey === 'night_fog' ? 0.35 : 1.0;
        for (const s of NIGHT_STARS) {
          ctx.fillStyle = `rgba(226,232,240,${(s.a * starAlpha).toFixed(2)})`;
          ctx.fillRect(s.u * W, s.v * (hy * 0.85), s.r, s.r);
        }
        if (weatherKey === 'night') {
          const mx = W * 0.16, my = hy * 0.28;
          const mHalo = ctx.createRadialGradient(mx, my, 4, mx, my, 36);
          mHalo.addColorStop(0, 'rgba(226, 232, 240, 0.28)');
          mHalo.addColorStop(1, 'rgba(226, 232, 240, 0.0)');
          ctx.fillStyle = mHalo;
          ctx.beginPath(); ctx.arc(mx, my, 36, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(226,232,240,0.9)';
          ctx.beginPath(); ctx.arc(mx, my, 8.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rgbStr(wp.skyTop);
          ctx.beginPath(); ctx.arc(mx + 3.6, my - 2.1, 7.6, 0, Math.PI * 2); ctx.fill();
        }
        // Subtle horizon ambient glow
        const nGlow = ctx.createLinearGradient(0, hy - 22, 0, hy + 4);
        nGlow.addColorStop(0, 'rgba(30, 58, 138, 0.0)');
        nGlow.addColorStop(1, 'rgba(56, 189, 248, 0.10)');
        ctx.fillStyle = nGlow;
        ctx.fillRect(-20, hy - 22, W + 40, 26);
      }

      // Ground depth gradient
      const gndGrad = ctx.createLinearGradient(0, hy, 0, H + 20);
      gndGrad.addColorStop(0, rgbStr(wp.groundFar));
      gndGrad.addColorStop(1, rgbStr(wp.ground));
      ctx.fillStyle = gndGrad;
      ctx.fillRect(-20, hy, W + 40, H - hy + 30);

      // Two-layer parallax mountain ridge along horizon
      const farCol = [
        Math.round(wp.fog[0] * 0.78 + wp.groundFar[0] * 0.22),
        Math.round(wp.fog[1] * 0.78 + wp.groundFar[1] * 0.22),
        Math.round(wp.fog[2] * 0.78 + wp.groundFar[2] * 0.22),
      ];
      ctx.fillStyle = `rgba(${farCol[0]},${farCol[1]},${farCol[2]},0.52)`;
      const farPeaks = [0, 0.11, 0.22, 0.34, 0.45, 0.58, 0.69, 0.81, 0.93, 1.0];
      const farH = [14, 34, 22, 42, 20, 38, 24, 44, 21, 14];
      for (const rep of [0, W]) {
        ctx.beginPath();
        ctx.moveTo(mShift * 0.65 + rep - 20, hy + 2);
        for (let i = 0; i < farPeaks.length; i++) {
          ctx.lineTo(mShift * 0.65 + rep + farPeaks[i] * W, hy - farH[i]);
        }
        ctx.lineTo(mShift * 0.65 + rep + W + 20, hy + 2);
        ctx.closePath();
        ctx.fill();
      }

      const mCol = [
        Math.round(wp.fog[0] * 0.62 + wp.groundFar[0] * 0.38),
        Math.round(wp.fog[1] * 0.62 + wp.groundFar[1] * 0.38),
        Math.round(wp.fog[2] * 0.62 + wp.groundFar[2] * 0.38),
      ];
      ctx.fillStyle = `rgba(${mCol[0]},${mCol[1]},${mCol[2]},0.76)`;
      const peaks = [0, 0.08, 0.17, 0.26, 0.36, 0.48, 0.59, 0.71, 0.83, 0.92, 1.0];
      const heights = [10, 24, 15, 31, 13, 27, 17, 34, 14, 22, 10];
      for (const rep of [0, W]) {
        ctx.beginPath();
        ctx.moveTo(mShift + rep - 20, hy + 2);
        for (let i = 0; i < peaks.length; i++) {
          ctx.lineTo(mShift + rep + peaks[i] * W, hy - heights[i]);
        }
        ctx.lineTo(mShift + rep + W + 20, hy + 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawDisplayTrafficCar(ctx, u0, v0, x1, y1, pw, ph, o, colFn, wp, zd) {
      // Ground contact shadow
      ctx.fillStyle = 'rgba(2, 6, 12, 0.52)';
      ctx.beginPath();
      ctx.ellipse(u0, v0 + 1.5, pw * 0.54, Math.max(2.5, ph * 0.13), 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear tires & wheel arches
      const ww = Math.max(2.5, pw * 0.165), wh = Math.max(2.5, ph * 0.22);
      ctx.fillStyle = colFn([12, 16, 24]);
      ctx.beginPath();
      ctx.roundRect(x1 + pw * 0.03, v0 - wh * 0.9, ww, wh, 2);
      ctx.roundRect(x1 + pw - pw * 0.03 - ww, v0 - wh * 0.9, ww, wh, 2);
      ctx.fill();
      if (pw > 34) {
        ctx.fillStyle = colFn([71, 85, 105]);
        ctx.fillRect(x1 + pw * 0.06, v0 - wh * 0.55, ww * 0.45, wh * 0.25);
        ctx.fillRect(x1 + pw - pw * 0.06 - ww * 0.45, v0 - wh * 0.55, ww * 0.45, wh * 0.25);
      }

      const cabY = y1 + ph * 0.38;
      const bodyH = v0 - cabY - ph * 0.06;

      // Side wing mirrors
      if (pw > 26) {
        ctx.fillStyle = colFn(shadeRGB(o.col, 0.85));
        const mw = Math.max(2, pw * 0.075), mh = Math.max(2, ph * 0.09);
        ctx.fillRect(x1 - mw * 0.65, cabY - mh * 0.35, mw, mh);
        ctx.fillRect(x1 + pw - mw * 0.35, cabY - mh * 0.35, mw, mh);
      }

      // Sloped panoramic cabin / fastback roof (trapezoid)
      const roofTopW = pw * 0.58;
      const roofBotW = pw * 0.82;
      ctx.fillStyle = colFn(shadeRGB(o.col, 0.92, 12));
      ctx.beginPath();
      ctx.moveTo(u0 - roofTopW * 0.5, y1);
      ctx.lineTo(u0 + roofTopW * 0.5, y1);
      ctx.lineTo(u0 + roofBotW * 0.5, cabY + 1);
      ctx.lineTo(u0 - roofBotW * 0.5, cabY + 1);
      ctx.closePath();
      ctx.fill();

      // Rear windshield with glossy dark tint & reflection
      const winTopW = pw * 0.48, winBotW = pw * 0.68;
      ctx.fillStyle = colFn([20, 28, 40]);
      ctx.beginPath();
      ctx.moveTo(u0 - winTopW * 0.5, y1 + ph * 0.06);
      ctx.lineTo(u0 + winTopW * 0.5, y1 + ph * 0.06);
      ctx.lineTo(u0 + winBotW * 0.5, cabY - ph * 0.02);
      ctx.lineTo(u0 - winBotW * 0.5, cabY - ph * 0.02);
      ctx.closePath();
      ctx.fill();

      if (ph > 16) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
        ctx.beginPath();
        ctx.moveTo(u0 - winTopW * 0.32, y1 + ph * 0.08);
        ctx.lineTo(u0 - winTopW * 0.05, y1 + ph * 0.08);
        ctx.lineTo(u0 - winBotW * 0.22, cabY - ph * 0.04);
        ctx.lineTo(u0 - winBotW * 0.38, cabY - ph * 0.04);
        ctx.closePath();
        ctx.fill();
      }

      // Sculpted lower body with metallic gradient
      const bodyGrad = ctx.createLinearGradient(0, cabY, 0, cabY + bodyH);
      bodyGrad.addColorStop(0, colFn(shadeRGB(o.col, 1.08, 16)));
      bodyGrad.addColorStop(0.45, colFn(o.col));
      bodyGrad.addColorStop(1, colFn(shadeRGB(o.col, 0.68)));
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(x1, cabY, pw, bodyH, Math.max(2, pw * 0.06));
      ctx.fill();

      // Rear bumper / diffuser & exhausts
      if (ph > 18) {
        const diffH = Math.max(2, ph * 0.12);
        ctx.fillStyle = colFn([24, 30, 42]);
        ctx.fillRect(x1 + pw * 0.12, cabY + bodyH - diffH, pw * 0.76, diffH);
        if (pw > 38) {
          ctx.fillStyle = colFn([203, 213, 225]);
          ctx.fillRect(x1 + pw * 0.18, cabY + bodyH - diffH * 0.65, pw * 0.09, diffH * 0.4);
          ctx.fillRect(x1 + pw * 0.73, cabY + bodyH - diffH * 0.65, pw * 0.09, diffH * 0.4);
          // License plate recess
          ctx.fillStyle = colFn([226, 232, 240]);
          ctx.fillRect(u0 - pw * 0.10, cabY + ph * 0.26, pw * 0.20, Math.max(2, ph * 0.11));
        }
      }

      // Glowing LED taillights & night halo
      const tw = Math.max(2.5, pw * 0.20), th = Math.max(2, ph * 0.11);
      const tlY = cabY + ph * 0.09;
      if (wp.hl > 0.4 || zd < 22) {
        ctx.save();
        ctx.fillStyle = wp.hl > 0.4 ? 'rgba(255, 42, 35, 0.32)' : 'rgba(255, 42, 35, 0.16)';
        ctx.beginPath();
        ctx.arc(x1 + pw * 0.12, tlY + th * 0.5, Math.max(4, pw * 0.20), 0, Math.PI * 2);
        ctx.arc(x1 + pw * 0.88, tlY + th * 0.5, Math.max(4, pw * 0.20), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = 'rgb(255, 48, 40)';
      ctx.fillRect(x1 + pw * 0.03, tlY, tw, th);
      ctx.fillRect(x1 + pw * 0.97 - tw, tlY, tw, th);
      if (pw > 30) {
        ctx.fillStyle = 'rgba(255, 160, 150, 0.9)';
        ctx.fillRect(x1 + pw * 0.05, tlY + th * 0.3, tw * 0.75, Math.max(1, th * 0.35));
        ctx.fillRect(x1 + pw * 0.95 - tw * 0.75, tlY + th * 0.3, tw * 0.75, Math.max(1, th * 0.35));
        // High-mount stop lamp
        ctx.fillStyle = 'rgb(255, 65, 55)';
        ctx.fillRect(u0 - pw * 0.10, y1 + ph * 0.03, pw * 0.20, Math.max(1.5, ph * 0.03));
      }
    }

    function drawDisplayEgoCar(ctx, W, H, lastSteer, lastBrk, wp) {
      const cw = W * 0.23, ch = H * 0.17;
      const rollShift = lastSteer * 5.5;
      const cxEgo = W * 0.5 + rollShift;
      const ex = cxEgo - cw * 0.5, ey = H * 0.755;
      const braking = lastBrk > 0.08;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(2, 6, 12, 0.62)';
      ctx.beginPath();
      ctx.ellipse(cxEgo, ey + ch * 0.95, cw * 0.55, ch * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle brake light reflection on asphalt
      if (braking || wp.hl > 0.4) {
        const refGrad = ctx.createRadialGradient(cxEgo, ey + ch * 0.96, 4, cxEgo, ey + ch * 0.96, cw * 0.62);
        refGrad.addColorStop(0, braking ? 'rgba(239, 68, 68, 0.32)' : 'rgba(239, 68, 68, 0.14)');
        refGrad.addColorStop(1, 'rgba(239, 68, 68, 0.0)');
        ctx.fillStyle = refGrad;
        ctx.fillRect(ex - cw * 0.2, ey + ch * 0.78, cw * 1.4, ch * 0.35);
      }

      // Wide performance rear tires
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.roundRect(ex + cw * 0.04, ey + ch * 0.62, cw * 0.17, ch * 0.38, 4);
      ctx.roundRect(ex + cw * 0.79, ey + ch * 0.62, cw * 0.17, ch * 0.38, 4);
      ctx.fill();

      // Side wing mirrors
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.roundRect(ex + cw * 0.03 + rollShift * 0.25, ey + ch * 0.22, cw * 0.09, ch * 0.10, 3);
      ctx.roundRect(ex + cw * 0.88 + rollShift * 0.25, ey + ch * 0.22, cw * 0.09, ch * 0.10, 3);
      ctx.fill();

      // Sloped panoramic fastback greenhouse
      const cabTopX = ex + cw * 0.22 + rollShift * 0.35;
      const cabBotX = ex + cw * 0.10 + rollShift * 0.2;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(cabTopX, ey);
      ctx.lineTo(cabTopX + cw * 0.56, ey);
      ctx.lineTo(cabBotX + cw * 0.80, ey + ch * 0.35);
      ctx.lineTo(cabBotX, ey + ch * 0.35);
      ctx.closePath();
      ctx.fill();

      // Autonomous roof LiDAR/sensor pod
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(cxEgo - cw * 0.13 + rollShift * 0.35, ey - ch * 0.05, cw * 0.26, ch * 0.07, 3);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(cxEgo - cw * 0.08 + rollShift * 0.35, ey - ch * 0.025, cw * 0.16, Math.max(1.5, ch * 0.02));

      // Tinted panoramic rear glass + diagonal gloss streak
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cabTopX + cw * 0.04, ey + ch * 0.05);
      ctx.lineTo(cabTopX + cw * 0.52, ey + ch * 0.05);
      ctx.lineTo(cabBotX + cw * 0.72, ey + ch * 0.32);
      ctx.lineTo(cabBotX + cw * 0.08, ey + ch * 0.32);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.beginPath();
      ctx.moveTo(cabTopX + cw * 0.10, ey + ch * 0.06);
      ctx.lineTo(cabTopX + cw * 0.22, ey + ch * 0.06);
      ctx.lineTo(cabBotX + cw * 0.24, ey + ch * 0.30);
      ctx.lineTo(cabBotX + cw * 0.14, ey + ch * 0.30);
      ctx.closePath();
      ctx.fill();

      // Main sculpted rear body with metallic gradient
      const bodyGrad = ctx.createLinearGradient(0, ey + ch * 0.28, 0, ey + ch * 0.84);
      bodyGrad.addColorStop(0, '#38bdf8');
      bodyGrad.addColorStop(0.28, '#0284c7');
      bodyGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(ex, ey + ch * 0.29, cw, ch * 0.54, 11);
      ctx.fill();

      // Rear trunk lip spoiler
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(ex + cw * 0.08, ey + ch * 0.28, cw * 0.84, Math.max(3, ch * 0.05), 2);
      ctx.fill();

      // Rear diffuser + dual chrome exhaust tips
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(ex + cw * 0.14, ey + ch * 0.69, cw * 0.72, ch * 0.15, 4);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(ex + cw * 0.20, ey + ch * 0.73, cw * 0.08, ch * 0.06);
      ctx.fillRect(ex + cw * 0.72, ey + ch * 0.73, cw * 0.08, ch * 0.06);

      // License plate badge
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cxEgo - cw * 0.09, ey + ch * 0.50, cw * 0.18, ch * 0.11);

      // Wraparound LED taillights + full-width lightbar + brake glow
      ctx.save();
      if (braking) {
        ctx.shadowColor = '#ff2a2a';
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = braking ? '#ff2a2a' : '#991b1b';
      ctx.beginPath();
      ctx.roundRect(ex + cw * 0.05, ey + ch * 0.39, cw * 0.22, ch * 0.11, 3);
      ctx.roundRect(ex + cw * 0.73, ey + ch * 0.39, cw * 0.22, ch * 0.11, 3);
      ctx.fill();
      // Lightbar accent
      ctx.fillStyle = braking ? '#ff6b6b' : 'rgba(239, 68, 68, 0.55)';
      ctx.fillRect(ex + cw * 0.26, ey + ch * 0.42, cw * 0.48, Math.max(2, ch * 0.035));
      // Center high-mount stop lamp
      ctx.fillStyle = braking ? '#ff4d4d' : '#450a0a';
      ctx.fillRect(cxEgo - cw * 0.11 + rollShift * 0.35, ey + ch * 0.25, cw * 0.22, Math.max(2, ch * 0.04));
      ctx.restore();
    }

    function drawDisplayCockpit(ctx, W, H, lastSteer, lastBrk, sim, autoMode) {
      // Subtle windshield A-pillars at outer edges
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-20, 0); ctx.lineTo(W * 0.04, 0); ctx.lineTo(W * 0.01, H * 0.82); ctx.lineTo(-20, H * 0.82);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W + 20, 0); ctx.lineTo(W * 0.96, 0); ctx.lineTo(W * 0.99, H * 0.82); ctx.lineTo(W + 20, H * 0.82);
      ctx.closePath(); ctx.fill();

      // Top center frameless rearview mirror
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - 46, 8, 92, 22, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Sculpted dashboard cowl
      const dashY = H * 0.77;
      const dashGrad = ctx.createLinearGradient(0, dashY, 0, H + 20);
      dashGrad.addColorStop(0, '#1e293b');
      dashGrad.addColorStop(0.18, '#0f172a');
      dashGrad.addColorStop(1, '#05080f');
      ctx.fillStyle = dashGrad;
      ctx.beginPath();
      ctx.moveTo(-20, dashY + 14);
      ctx.quadraticCurveTo(W * 0.25, dashY - 6, W * 0.5, dashY - 12);
      ctx.quadraticCurveTo(W * 0.75, dashY - 6, W + 20, dashY + 14);
      ctx.lineTo(W + 20, H + 20);
      ctx.lineTo(-20, H + 20);
      ctx.closePath();
      ctx.fill();

      // Dashboard trim stitch line
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-10, dashY + 15);
      ctx.quadraticCurveTo(W * 0.25, dashY - 5, W * 0.5, dashY - 11);
      ctx.quadraticCurveTo(W * 0.75, dashY - 5, W + 10, dashY + 15);
      ctx.stroke();

      // Digital instrument cluster behind steering wheel
      const clW = 144, clH = 54;
      const clX = W * 0.5 - clW * 0.5, clY = dashY + 2;
      ctx.fillStyle = '#020617';
      ctx.beginPath(); ctx.roundRect(clX, clY, clW, clH, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const kmh = Math.round(sim.speed * 3.6);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 20px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(kmh), W * 0.5, clY + 26);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 8px ui-monospace, monospace';
      ctx.fillText('KM/H', W * 0.5, clY + 36);

      ctx.fillStyle = autoMode ? '#10b981' : '#38bdf8';
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.fillText(autoMode ? 'AUTO' : 'MANUAL', W * 0.5, clY + 48);

      // Braking / Throttle side bars in cluster
      ctx.fillStyle = lastBrk > 0.08 ? '#ef4444' : '#1e293b';
      ctx.fillRect(clX + 12, clY + 12, 8, 30);
      ctx.fillStyle = sim.speed > 1.0 ? '#22d3ee' : '#1e293b';
      ctx.fillRect(clX + clW - 20, clY + 12, 8, 30);

      // Center infotainment mini-screen
      if (W > 420) {
        const infX = W * 0.5 + 98, infY = dashY + 8, infW = 78, infH = 42;
        ctx.fillStyle = '#090d16';
        ctx.beginPath(); ctx.roundRect(infX, infY, infW, infH, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(infX + 16, infY + 32);
        ctx.quadraticCurveTo(infX + 38, infY + 18, infX + 54, infY + 10);
        ctx.stroke();
      }

      // Detailed Sport Steering Wheel
      const wheelR = Math.min(62, H * 0.13);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.89);
      ctx.rotate(lastSteer * 1.15);

      // Wheel outer shadow
      ctx.strokeStyle = 'rgba(2, 6, 12, 0.65)';
      ctx.lineWidth = 15;
      ctx.beginPath(); ctx.arc(0, 2, wheelR, 0, Math.PI * 2); ctx.stroke();

      // Wheel rim
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(0, 0, wheelR, 0, Math.PI * 2); ctx.stroke();

      // Grip bolsters at 9 & 3 o'clock
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 13.5;
      ctx.beginPath(); ctx.arc(0, 0, wheelR, -0.35, 0.35); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, wheelR, Math.PI - 0.35, Math.PI + 0.35); ctx.stroke();

      // 12-o'clock cyan racing center stripe
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 12.5;
      ctx.beginPath(); ctx.arc(0, 0, wheelR, -Math.PI * 0.5 - 0.08, -Math.PI * 0.5 + 0.08); ctx.stroke();

      // Brushed aluminum spokes
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-wheelR + 4, 0); ctx.lineTo(wheelR - 4, 0);
      ctx.moveTo(0, 0); ctx.lineTo(0, wheelR - 4);
      ctx.stroke();

      // Center airbag hub + emblem
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, 0, wheelR * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(0, 0, wheelR * 0.10, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function renderSceneToCtx(ctx, W, H, viewMode, applyPostFX, isDisplay = false) {
      const wp = WEATHER_PROFILES[weatherKey];
      const hy = Math.floor(H * 0.42);

      if (isDisplay) {
        ctx.save();
        if (viewMode === 'cockpit') {
          ctx.translate(W * 0.5, H * 0.5);
          ctx.rotate(-lastSteer * 0.025);
          ctx.translate(-W * 0.5, -H * 0.5);
        }
        drawDisplaySkyAndHorizon(ctx, W, H, hy, wp, weatherKey, sim.yaw);
      } else {
        ctx.fillStyle = rgbStr(wp.sky); ctx.fillRect(0, 0, W, hy);
        ctx.fillStyle = rgbStr(wp.ground); ctx.fillRect(0, hy, W, H - hy);
      }

      const isChase = (viewMode === 'chase');
      const camBack = isChase ? 6.2 : (viewMode === 'cockpit' ? 0.5 : 0.0);
      const camH = isChase ? 3.05 : 1.45;
      const pitch = isChase ? 0.22 : 0.10;
      const fx = W * 0.68, fy = fx, cx = W * 0.5, cy = H * 0.42;
      const sy = Math.sin(sim.yaw), cyaw = Math.cos(sim.yaw);
      const sp = Math.sin(pitch), cp = Math.cos(pitch);
      const camX = sim.x - sy * camBack, camZ = sim.z - cyaw * camBack;

      function proj(wx, wy, wz) {
        const dx = wx - camX, dy = wy - camH, dz = wz - camZ;
        const xc = dx * cyaw - dz * sy;
        const zc = dx * sy + dz * cyaw;
        const yp = dy * cp + zc * sp;
        const zp = -dy * sp + zc * cp;
        if (zp < 0.6) return null;
        return [cx + fx * (xc / zp), cy - fy * (yp / zp), zp, xc, zc];
      }

      const tr = sim.tr;
      const st = sampleTrack(tr, sim.x, sim.z);
      const halfW = tr.width * 0.5, stepM = 2.8;
      const sStart = isChase ? -2 : 1;
      const samples = [];
      for (let k = sStart; k < 24; k++) samples.push(st.along + k * stepM);

      function fogBlend(col, z) {
        const amb = wp.amb + (wp.hl > 0 ? wp.hl / (1.0 + 0.0045 * z * z) * 0.65 : 0);
        const t = Math.exp(-wp.beta * z);
        const r = Math.min(255, Math.max(0, Math.round(t * col[0] * amb + (1 - t) * wp.fog[0])));
        const g = Math.min(255, Math.max(0, Math.round(t * col[1] * amb + (1 - t) * wp.fog[1])));
        const b = Math.min(255, Math.max(0, Math.round(t * col[2] * amb + (1 - t) * wp.fog[2])));
        return `rgb(${r},${g},${b})`;
      }

      for (let k = samples.length - 1; k > 0; k--) {
        const s0 = samples[k - 1], s1 = samples[k];
        const [l0x, l0z] = pointAtS(tr, s0, -halfW), [r0x, r0z] = pointAtS(tr, s0, halfW);
        const [l1x, l1z] = pointAtS(tr, s1, -halfW), [r1x, r1z] = pointAtS(tr, s1, halfW);
        const p0l = proj(l0x, 0, l0z), p0r = proj(r0x, 0, r0z), p1r = proj(r1x, 0, r1z), p1l = proj(l1x, 0, l1z);
        if (!p0l || !p0r || !p1r || !p1l) continue;
        const zAvg = 0.5 * (p0l[2] + p1l[2]);
        const s0Mod = (s0 % tr.totalLen + tr.totalLen) % tr.totalLen;

        // Display-only sidewalks / outer shoulders
        if (isDisplay) {
          const shW = halfW + 1.85;
          const [sl0x, sl0z] = pointAtS(tr, s0, -shW), [sr0x, sr0z] = pointAtS(tr, s0, shW);
          const [sl1x, sl1z] = pointAtS(tr, s1, -shW), [sr1x, sr1z] = pointAtS(tr, s1, shW);
          const ps0l = proj(sl0x, 0.03, sl0z), ps0r = proj(sr0x, 0.03, sr0z);
          const ps1l = proj(sl1x, 0.03, sl1z), ps1r = proj(sr1x, 0.03, sr1z);
          const swCol = (Math.floor(s0Mod / stepM) % 2 === 0) ? [84, 92, 102] : [76, 84, 94];
          ctx.fillStyle = fogBlend(swCol, zAvg);
          if (ps0l && ps1l) {
            ctx.beginPath();
            ctx.moveTo(ps0l[0], ps0l[1]); ctx.lineTo(p0l[0], p0l[1]);
            ctx.lineTo(p1l[0], p1l[1]); ctx.lineTo(ps1l[0], ps1l[1]);
            ctx.closePath(); ctx.fill();
          }
          if (ps0r && ps1r) {
            ctx.beginPath();
            ctx.moveTo(p0r[0], p0r[1]); ctx.lineTo(ps0r[0], ps0r[1]);
            ctx.lineTo(ps1r[0], ps1r[1]); ctx.lineTo(p1r[0], p1r[1]);
            ctx.closePath(); ctx.fill();
          }
        }

        let roadRGB = wp.road;
        if (isDisplay && Math.floor(s0Mod / stepM) % 2 === 1) {
          roadRGB = [
            Math.max(0, wp.road[0] - 5),
            Math.max(0, wp.road[1] - 5),
            Math.max(0, wp.road[2] - 4),
          ];
        }
        ctx.fillStyle = applyPostFX ? fogBlend(roadRGB, zAvg) : rgbStr(roadRGB);
        ctx.beginPath();
        ctx.moveTo(p0l[0], p0l[1]); ctx.lineTo(p0r[0], p0r[1]);
        ctx.lineTo(p1r[0], p1r[1]); ctx.lineTo(p1l[0], p1l[1]);
        ctx.closePath(); ctx.fill();

        // Display-only subtle asphalt tire-wear tracks in both lanes
        if (isDisplay && zAvg < 42) {
          const wearCol = fogBlend(shadeRGB(roadRGB, 0.86), zAvg);
          ctx.fillStyle = wearCol;
          for (const laneOff of [-halfW * 0.52, halfW * 0.52]) {
            const [w0lx, w0lz] = pointAtS(tr, s0, laneOff - 0.55), [w0rx, w0rz] = pointAtS(tr, s0, laneOff + 0.55);
            const [w1lx, w1lz] = pointAtS(tr, s1, laneOff - 0.55), [w1rx, w1rz] = pointAtS(tr, s1, laneOff + 0.55);
            const pw0l = proj(w0lx, 0.005, w0lz), pw0r = proj(w0rx, 0.005, w0rz);
            const pw1l = proj(w1lx, 0.005, w1lz), pw1r = proj(w1rx, 0.005, w1rz);
            if (pw0l && pw0r && pw1r && pw1l) {
              ctx.beginPath();
              ctx.moveTo(pw0l[0], pw0l[1]); ctx.lineTo(pw0r[0], pw0r[1]);
              ctx.lineTo(pw1r[0], pw1r[1]); ctx.lineTo(pw1l[0], pw1l[1]);
              ctx.closePath(); ctx.fill();
            }
          }
        }

        const curbRGB = (Math.floor(s0Mod / 4.0) % 2 === 0) ? [220, 65, 55] : [235, 235, 235];
        ctx.strokeStyle = applyPostFX ? fogBlend(curbRGB, zAvg) : rgbStr(curbRGB);
        ctx.lineWidth = isDisplay ? Math.max(2, W / 56) : Math.max(1, W / 64);
        ctx.beginPath(); ctx.moveTo(p0l[0], p0l[1]); ctx.lineTo(p1l[0], p1l[1]); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p0r[0], p0r[1]); ctx.lineTo(p1r[0], p1r[1]); ctx.stroke();

        if (Math.floor(s0Mod / 5.0) % 2 === 0) {
          const [c0x, c0z] = pointAtS(tr, s0, 0), [c1x, c1z] = pointAtS(tr, s1, 0);
          const pc0 = proj(c0x, 0.02, c0z), pc1 = proj(c1x, 0.02, c1z);
          if (pc0 && pc1) {
            ctx.strokeStyle = applyPostFX ? fogBlend([210, 230, 230], zAvg) : 'rgb(210,230,230)';
            ctx.lineWidth = Math.max(1, W / 96);
            ctx.beginPath(); ctx.moveTo(pc0[0], pc0[1]); ctx.lineTo(pc1[0], pc1[1]); ctx.stroke();
          }
        }

        // Display-only roadside details: reflector posts, streetlights & trees
        if (isDisplay) {
          const segIdx = Math.floor(s0Mod / stepM);
          if (segIdx % 4 === 0) {
            for (const side of [-1, 1]) {
              const [px, pz] = pointAtS(tr, s0, side * (halfW + 1.15));
              const pb = proj(px, 0, pz), pt = proj(px, 0.95, pz);
              if (pb && pt && pb[2] < 55) {
                const postH = Math.max(2, pb[1] - pt[1]);
                const postW = Math.max(1.5, fx * 0.14 / pb[2]);
                ctx.fillStyle = fogBlend([148, 163, 184], pb[2]);
                ctx.fillRect(pb[0] - postW * 0.5, pt[1], postW, postH);
                ctx.fillStyle = side < 0 ? 'rgba(248,113,113,0.92)' : 'rgba(56,189,248,0.92)';
                ctx.fillRect(pb[0] - postW * 0.5, pt[1] + postH * 0.15, postW, Math.max(1.5, postH * 0.18));
              }
            }
          }

          // Streetlight poles every ~17m
          if (segIdx % 6 === 0) {
            for (const side of [-1, 1]) {
              const [lx, lz] = pointAtS(tr, s0, side * (halfW + 1.75));
              const [ax, az] = pointAtS(tr, s0, side * (halfW + 0.55));
              const pb = proj(lx, 0, lz), pt = proj(lx, 4.6, lz), pa = proj(ax, 4.45, az);
              if (pb && pt && pa && pb[2] < 58) {
                const poleW = Math.max(1.5, fx * 0.11 / pb[2]);
                ctx.strokeStyle = fogBlend([100, 116, 139], pb[2]);
                ctx.lineWidth = poleW;
                ctx.beginPath();
                ctx.moveTo(pb[0], pb[1]);
                ctx.lineTo(pt[0], pt[1]);
                ctx.lineTo(pa[0], pa[1]);
                ctx.stroke();

                const lampR = Math.max(2, fx * 0.20 / pa[2]);
                if (wp.hl > 0.2) {
                  const glowR = lampR * 5.2;
                  const lGlow = ctx.createRadialGradient(pa[0], pa[1], 1, pa[0], pa[1], glowR);
                  lGlow.addColorStop(0, 'rgba(253, 224, 140, 0.65)');
                  lGlow.addColorStop(1, 'rgba(253, 224, 140, 0.0)');
                  ctx.fillStyle = lGlow;
                  ctx.beginPath(); ctx.arc(pa[0], pa[1], glowR, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = wp.hl > 0.2 ? '#fef08a' : fogBlend([203, 213, 225], pa[2]);
                ctx.beginPath(); ctx.arc(pa[0], pa[1], lampR, 0, Math.PI * 2); ctx.fill();
              }
            }
          }

          // Stylized roadside trees alternating sides
          if (segIdx % 5 === 2) {
            const side = (segIdx % 10 === 2) ? -1 : 1;
            const [tx, tz] = pointAtS(tr, s0, side * (halfW + 3.4));
            const tb = proj(tx, 0, tz), tt = proj(tx, 3.8, tz);
            if (tb && tt && tb[2] < 58) {
              const treeH = Math.max(6, tb[1] - tt[1]);
              const trunkW = Math.max(2, fx * 0.22 / tb[2]);
              ctx.fillStyle = fogBlend([74, 52, 36], tb[2]);
              ctx.fillRect(tb[0] - trunkW * 0.5, tb[1] - treeH * 0.38, trunkW, treeH * 0.38);
              const cr = Math.max(4, fx * 1.15 / tb[2]);
              ctx.fillStyle = fogBlend([34, 84, 52], tb[2]);
              ctx.beginPath(); ctx.arc(tb[0], tt[1] + cr * 0.45, cr, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = fogBlend([52, 118, 72], tb[2]);
              ctx.beginPath(); ctx.arc(tb[0] - cr * 0.18, tt[1] + cr * 0.25, cr * 0.72, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      }

      // Display-only AR MTP Waypoints on the Road Surface
      if (isDisplay && arOverlay && !blindfold && lastOut) {
        let bestM = 0;
        if (lastOut.modeProbs[1] > lastOut.modeProbs[bestM]) bestM = 1;
        if (lastOut.modeProbs[2] > lastOut.modeProbs[bestM]) bestM = 2;

        for (let m = 0; m < 3; m++) {
          const isWin = (m === bestM);
          if (!isWin) {
            ctx.save();
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 1.5;
          } else {
            ctx.save();
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.9)';
            ctx.lineWidth = 3.5;
            ctx.shadowColor = '#10b981';
            ctx.shadowBlur = 12;
          }
          ctx.beginPath();
          const pStart = proj(sim.x, 0.05, sim.z);
          let started = false;
          if (pStart) { ctx.moveTo(pStart[0], pStart[1]); started = true; }
          const pts2d = [];
          for (let k = 0; k < 6; k++) {
            const wx = lastOut.wpModes[m * 12 + k * 2];
            const wz = lastOut.wpModes[m * 12 + k * 2 + 1];
            const worldX = sim.x + wx * cyaw + wz * sy;
            const worldZ = sim.z - wx * sy + wz * cyaw;
            const p = proj(worldX, 0.06, worldZ);
            if (p) {
              if (!started) { ctx.moveTo(p[0], p[1]); started = true; }
              else ctx.lineTo(p[0], p[1]);
              pts2d.push(p);
            }
          }
          ctx.stroke();
          if (isWin) {
            ctx.shadowBlur = 0;
            for (let i = 0; i < pts2d.length; i++) {
              const [ux, vy, zp] = pts2d[i];
              const rad = Math.max(2.5, Math.min(6.5, 90 / zp));
              ctx.fillStyle = '#34d399';
              ctx.beginPath(); ctx.arc(ux, vy, rad, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = '#052e16'; ctx.lineWidth = 1.2; ctx.stroke();
            }
          }
          ctx.restore();
        }
      }

      // Draw Obstacles (far to near)
      const drawList = [];
      for (const o of tr.staticObs.concat(tr.dynAgents)) {
        const pb = proj(o.x, 0, o.z);
        if (pb && pb[2] <= 60.0) drawList.push([pb[2], o, pb]);
      }
      drawList.sort((a, b) => b[0] - a[0]);
      for (const [zd, o, pb] of drawList) {
        const [u0, v0, , xc, zc] = pb;
        const hM = o.kind === 'traffic_car' ? 1.45 : (o.kind === 'crossing_agent' ? 1.35 : (o.kind === 'barrier' ? 0.95 : 1.05));
        const wM = o.kind === 'traffic_car' ? 2.05 : (o.kind === 'crossing_agent' ? 1.15 : (o.kind === 'barrier' ? 2.00 : 0.95));
        const pt = proj(o.x, hM, o.z);
        if (!pt) continue;
        const ph = Math.max(2, v0 - pt[1]), pw = Math.max(2, fx * wM / zd);
        const x1 = u0 - pw * 0.5, y1 = v0 - ph;
        const colFn = c => applyPostFX ? fogBlend(c, zd) : rgbStr(c);

        if (isDisplay) {
          ctx.fillStyle = 'rgba(2, 6, 12, 0.42)';
          ctx.beginPath();
          ctx.ellipse(u0, v0 + 1, pw * 0.55, Math.max(2, ph * 0.12), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (o.kind === 'cone') {
          ctx.fillStyle = colFn([255, 115, 0]);
          ctx.beginPath(); ctx.moveTo(u0, y1); ctx.lineTo(x1, v0); ctx.lineTo(x1 + pw, v0); ctx.closePath(); ctx.fill();
          if (isDisplay && ph > 12) {
            ctx.fillStyle = colFn([248, 250, 252]);
            ctx.beginPath();
            ctx.moveTo(u0 - pw * 0.18, y1 + ph * 0.38); ctx.lineTo(u0 + pw * 0.18, y1 + ph * 0.38);
            ctx.lineTo(u0 + pw * 0.28, y1 + ph * 0.56); ctx.lineTo(u0 - pw * 0.28, y1 + ph * 0.56);
            ctx.closePath(); ctx.fill();
          }
        } else if (o.kind === 'barrier') {
          ctx.fillStyle = colFn([235, 55, 45]); ctx.fillRect(x1, y1, pw, ph);
          ctx.fillStyle = colFn([240, 240, 240]); ctx.fillRect(x1, y1 + ph / 3, pw, ph / 3);
        } else if (o.kind === 'barrel') {
          ctx.fillStyle = colFn([245, 200, 20]); ctx.fillRect(x1, y1, pw, ph);
          ctx.fillStyle = colFn([35, 30, 30]); ctx.fillRect(x1, y1 + ph / 2, pw, ph / 6);
        } else if (o.kind === 'traffic_car') {
          if (isDisplay) {
            drawDisplayTrafficCar(ctx, u0, v0, x1, y1, pw, ph, o, colFn, wp, zd);
          } else {
            const cabY = y1 + ph * 0.40;
            ctx.fillStyle = colFn(o.col);
            ctx.fillRect(x1, cabY, pw, v0 - cabY);
            ctx.fillRect(u0 - pw * 0.36, y1, pw * 0.72, cabY - y1 + 1);
            ctx.fillStyle = colFn([38, 40, 45]);
            ctx.fillRect(u0 - pw * 0.28, y1 + ph * 0.08, pw * 0.56, cabY - y1 - ph * 0.08);
            ctx.fillStyle = 'rgb(255,42,35)';
            const tw = Math.max(2, pw * 0.17), th = Math.max(2, ph * 0.14);
            ctx.fillRect(x1 + 1, cabY + ph * 0.10, tw, th);
            ctx.fillRect(x1 + pw - 1 - tw, cabY + ph * 0.10, tw, th);
          }
        } else if (o.kind === 'crossing_agent') {
          ctx.fillStyle = colFn([255, 215, 20]); ctx.fillRect(x1, y1 + ph * 0.25, pw, ph * 0.75);
          ctx.fillStyle = colFn([35, 30, 30]); ctx.fillRect(x1, y1 + ph * 0.50, pw, ph * 0.18);
          ctx.fillStyle = 'rgb(255,130,35)';
          ctx.beginPath(); ctx.arc(u0, y1 + ph * 0.16, Math.max(2, pw * 0.24), 0, Math.PI * 2); ctx.fill();
        }

        // Display-only AR Obstacle Bracket & Distance/TTC Badge (ego-relative, matching computeMinTTC)
        if (isDisplay && arOverlay && !blindfold) {
          const edx = o.x - sim.x, edz = o.z - sim.z;
          const egoXc = edx * cyaw - edz * sy;
          const egoZc = edx * sy + edz * cyaw;
          if (egoZc > 1.2 && egoZc < 32.0 && Math.abs(egoXc) < 3.4) {
            const inLane = Math.abs(egoXc) < (o.radius + 1.05);
            const relV = sim.speed - (o.vS || 0);
            let ttc = Infinity;
            if (inLane && relV > 0.4) {
              const t = (egoZc - o.radius - 1.0) / relV;
              if (t > 0) ttc = t;
            }
            const boxCol = ttc < 1.8 ? '#ef4444' : (ttc < 3.2 ? '#f59e0b' : '#22d3ee');
            const pad = 4;
            const bx1 = x1 - pad, by1 = y1 - pad, bx2 = x1 + pw + pad, by2 = v0 + pad;
            const cl = Math.max(5, Math.min(12, pw * 0.22));
            ctx.strokeStyle = boxCol;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(bx1, by1 + cl); ctx.lineTo(bx1, by1); ctx.lineTo(bx1 + cl, by1);
            ctx.moveTo(bx2 - cl, by1); ctx.lineTo(bx2, by1); ctx.lineTo(bx2, by1 + cl);
            ctx.moveTo(bx1, by2 - cl); ctx.lineTo(bx1, by2); ctx.lineTo(bx1 + cl, by2);
            ctx.moveTo(bx2 - cl, by2); ctx.lineTo(bx2, by2); ctx.lineTo(bx2, by2 - cl);
            ctx.stroke();

            if (egoZc < 26.0) {
              const lbl = ttc < 9.9 ? `${egoZc.toFixed(1)}m · ${ttc.toFixed(1)}s` : `${egoZc.toFixed(1)}m`;
              ctx.font = '700 10px ui-monospace, monospace';
              const tw = ctx.measureText(lbl).width + 8;
              ctx.fillStyle = 'rgba(5, 8, 15, 0.82)';
              ctx.fillRect(u0 - tw * 0.5, by1 - 16, tw, 13);
              ctx.fillStyle = boxCol;
              ctx.textAlign = 'center';
              ctx.fillText(lbl, u0, by1 - 6);
            }
          }
        }
      }

      // Ego Car in Chase Mode OR Steering Wheel in Cockpit Mode
      if (isChase && applyPostFX) {
        if (isDisplay) {
          drawDisplayEgoCar(ctx, W, H, lastSteer, lastBrk, wp);
        } else {
          const cw = W * 0.22, ch = H * 0.16;
          const ex = W * 0.5 - cw * 0.5, ey = H * 0.76;
          ctx.fillStyle = '#0f172a'; ctx.fillRect(ex + cw * 0.05, ey + ch * 0.65, cw * 0.16, ch * 0.35);
          ctx.fillRect(ex + cw * 0.79, ey + ch * 0.65, cw * 0.16, ch * 0.35);
          ctx.fillStyle = '#0284c7';
          ctx.beginPath(); ctx.roundRect(ex, ey + ch * 0.28, cw, ch * 0.56, 10); ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.roundRect(ex + cw * 0.14, ey, cw * 0.72, ch * 0.38, 8); ctx.fill();
          ctx.fillStyle = '#1e293b'; ctx.fillRect(ex + cw * 0.20, ey + ch * 0.06, cw * 0.60, ch * 0.24);
          const braking = lastBrk > 0.08;
          ctx.fillStyle = braking ? '#ff2a2a' : '#7f1d1d';
          ctx.fillRect(ex + cw * 0.06, ey + ch * 0.42, cw * 0.18, ch * 0.16);
          ctx.fillRect(ex + cw * 0.76, ey + ch * 0.42, cw * 0.18, ch * 0.16);
        }
      } else if (viewMode === 'cockpit' && applyPostFX) {
        if (isDisplay) {
          drawDisplayCockpit(ctx, W, H, lastSteer, lastBrk, sim, autoMode);
        } else {
          ctx.fillStyle = '#111827'; ctx.fillRect(-20, H * 0.80, W + 40, H * 0.25);
          ctx.save(); ctx.translate(W * 0.5, H * 0.88); ctx.rotate(lastSteer * 1.15);
          ctx.strokeStyle = '#334155'; ctx.lineWidth = 10;
          ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-48, 0); ctx.lineTo(48, 0); ctx.moveTo(0, 0); ctx.lineTo(0, 48); ctx.stroke();
          ctx.restore();
        }
      }

      // Night Headlight Glow & Dual Beams on Main Display
      if (applyPostFX && wp.hl > 0.4) {
        if (isDisplay) {
          ctx.save();
          const steerSweep = lastSteer * 1.6;
          for (const side of [-0.75, 0.75]) {
            const pNear = proj(sim.x + side * cyaw + 1.8 * sy, 0.04, sim.z - side * sy + 1.8 * cyaw);
            const pFarL = proj(sim.x + (side - 2.3 + steerSweep) * cyaw + 30 * sy, 0.04, sim.z - (side - 2.3 + steerSweep) * sy + 30 * cyaw);
            const pFarR = proj(sim.x + (side + 2.3 + steerSweep) * cyaw + 30 * sy, 0.04, sim.z - (side + 2.3 + steerSweep) * sy + 30 * cyaw);
            if (pNear && pFarL && pFarR) {
              const bGrad = ctx.createLinearGradient(pNear[0], pNear[1], 0.5 * (pFarL[0] + pFarR[0]), pFarL[1]);
              bGrad.addColorStop(0, 'rgba(255, 250, 225, 0.30)');
              bGrad.addColorStop(0.55, 'rgba(255, 248, 220, 0.12)');
              bGrad.addColorStop(1, 'rgba(255, 248, 220, 0.0)');
              ctx.fillStyle = bGrad;
              ctx.beginPath();
              ctx.moveTo(pNear[0], pNear[1]);
              ctx.lineTo(pFarL[0], pFarL[1]);
              ctx.lineTo(pFarR[0], pFarR[1]);
              ctx.closePath();
              ctx.fill();
            }
          }
          ctx.restore();
        } else {
          const grad = ctx.createRadialGradient(W * 0.5, H * 0.72, 10, W * 0.5, H * 0.62, W * 0.42);
          grad.addColorStop(0, 'rgba(255,248,220,0.22)');
          grad.addColorStop(1, 'rgba(255,248,220,0.0)');
          ctx.fillStyle = grad; ctx.fillRect(0, hy, W, H - hy);
        }
      }

      if (isDisplay) ctx.restore();
    }

    function captureSensorTensor() {
      const wp = WEATHER_PROFILES[weatherKey];
      if (blindfold) {
        offCtx.fillStyle = '#000'; offCtx.fillRect(0, 0, 96, 54);
      } else {
        // Keep isDisplay=false for 100% verbatim neural sensor parity
        renderSceneToCtx(offCtx, 96, 54, 'hood', true, false);
      }
      const id = offCtx.getImageData(0, 0, 96, 54);
      const d = id.data;
      const chw = new Float32Array(3 * 54 * 96);
      const plane = 54 * 96;
      for (let i = 0; i < plane; i++) {
        const n = blindfold ? 0 : (Math.random() - 0.5) * wp.noise * 1.4;
        const r = Math.min(255, Math.max(0, d[i * 4] + n));
        const g = Math.min(255, Math.max(0, d[i * 4 + 1] + n));
        const b = Math.min(255, Math.max(0, d[i * 4 + 2] + n));
        chw[i] = r / 255.0; chw[plane + i] = g / 255.0; chw[2 * plane + i] = b / 255.0;
        d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b;
      }
      DOM.sensorCanvas.getContext('2d').putImageData(id, 0, 0);
      return chw;
    }

    // Reusable 24x24 offscreen buffers for ultra-fast BEV & FLOW rendering
    const bevBufCvs = document.createElement('canvas'); bevBufCvs.width = 24; bevBufCvs.height = 24;
    const bevBufCtx = bevBufCvs.getContext('2d');
    const bevImgData = bevBufCtx.createImageData(24, 24);

    const futBufCvs = document.createElement('canvas'); futBufCvs.width = 24; futBufCvs.height = 24;
    const futBufCtx = futBufCvs.getContext('2d');
    const futImgData = futBufCtx.createImageData(24, 24);

    const depthBufCvs = document.createElement('canvas'); depthBufCvs.width = 12; depthBufCvs.height = 7;
    const depthBufCtx = depthBufCvs.getContext('2d');
    const depthImgData = depthBufCtx.createImageData(12, 7);

    function drawNeuralPanels(out) {
      // 1. Live Neural 3D BEV Radar + Winning Multi-Modal Waypoints
      const bCtx = DOM.bevCanvas.getContext('2d');
      const bd = bevImgData.data;
      for (let i = 0; i < 576; i++) {
        const pRoad = out.bevProbs[i];
        const pStat = out.bevProbs[576 + i];
        const pDyn = out.bevProbs[1152 + i];
        let R = 15, G = 23, B = 42;
        if (heatmapMode) {
          const roadW = Math.min(1, pRoad * 1.2);
          R = 15 + roadW * 56 + pStat * 210 + pDyn * 225;
          G = 23 + roadW * 62 + pStat * 135 - pDyn * 20;
          B = 42 + roadW * 68 - pStat * 20 - pDyn * 20;
        } else {
          if (pDyn > 0.40) { R = 239; G = 68; B = 68; }
          else if (pStat > 0.40) { R = 245; G = 158; B = 11; }
          else if (pRoad > 0.45) { R = 71; G = 85; B = 105; }
        }
        const o = i * 4;
        bd[o] = Math.max(0, Math.min(255, R));
        bd[o + 1] = Math.max(0, Math.min(255, G));
        bd[o + 2] = Math.max(0, Math.min(255, B));
        bd[o + 3] = 255;
      }
      bevBufCtx.putImageData(bevImgData, 0, 0);
      bCtx.imageSmoothingEnabled = false;
      bCtx.drawImage(bevBufCvs, 0, 0, 144, 144);

      // Ego triangle
      bCtx.fillStyle = '#38bdf8';
      bCtx.beginPath(); bCtx.moveTo(72, 134); bCtx.lineTo(66, 143); bCtx.lineTo(78, 143); bCtx.closePath(); bCtx.fill();

      let bestM = 0;
      if (out.modeProbs[1] > out.modeProbs[bestM]) bestM = 1;
      if (out.modeProbs[2] > out.modeProbs[bestM]) bestM = 2;
      DOM.kMode.textContent = `M${bestM} (${Math.round(out.modeProbs[bestM] * 100)}%)`;
      for (let m = 0; m < 3; m++) {
        bCtx.strokeStyle = (m === bestM) ? '#22c55e' : 'rgba(148,163,184,0.35)';
        bCtx.lineWidth = (m === bestM) ? 2.4 : 1.0;
        bCtx.beginPath();
        bCtx.moveTo(72, 139);
        for (let k = 0; k < 6; k++) {
          const wx = out.wpModes[m * 12 + k * 2];
          const wz = out.wpModes[m * 12 + k * 2 + 1];
          const px = (wx + 12.0) / 24.0 * 144;
          const py = (1.0 - wz / 36.0) * 144;
          bCtx.lineTo(px, py);
        }
        bCtx.stroke();
      }

      // 2. Live Neural Future Dynamic Flow (t+0.5s cyan, t+1.0s yellow)
      const fCtx = DOM.futCanvas.getContext('2d');
      const fd = futImgData.data;
      for (let i = 0; i < 576; i++) {
        const pRoad = out.bevProbs[i];
        const pF0 = out.bevProbs[1728 + i];
        const pF1 = out.bevProbs[2304 + i];
        let R = 15, G = 23, B = 42;
        if (heatmapMode) {
          const roadW = Math.min(1, pRoad * 1.1);
          R = 15 + roadW * 38 + pF0 * 40 + pF1 * 235;
          G = 23 + roadW * 45 + pF0 * 165 + pF1 * 180;
          B = 42 + roadW * 55 + pF0 * 210 - pF1 * 15;
        } else {
          if (pF1 > 0.35) { R = 250; G = 204; B = 21; }
          else if (pF0 > 0.35) { R = 56; G = 189; B = 248; }
          else if (pRoad > 0.45) { R = 51; G = 65; B = 85; }
        }
        const o = i * 4;
        fd[o] = Math.max(0, Math.min(255, R));
        fd[o + 1] = Math.max(0, Math.min(255, G));
        fd[o + 2] = Math.max(0, Math.min(255, B));
        fd[o + 3] = 255;
      }
      futBufCtx.putImageData(futImgData, 0, 0);
      fCtx.imageSmoothingEnabled = false;
      fCtx.drawImage(futBufCvs, 0, 0, 144, 144);
      fCtx.fillStyle = '#fff'; fCtx.fillRect(70, 138, 4, 5);

      // 3. Live Neural Monocular Depth Prediction (7x12 upscaled magma-like palette)
      const dCtx = DOM.depthCanvas.getContext('2d');
      const dd = depthImgData.data;
      for (let i = 0; i < 84; i++) {
        const z = out.depthPred[i];
        const norm = 1.0 - Math.min(1, Math.max(0, (z - 1.5) / 34.5));
        const R = Math.round(Math.min(255, norm * 320));
        const G = Math.round(Math.max(0, (norm - 0.35) * 340));
        const B = Math.round(Math.sin(norm * Math.PI) * 180 + (norm > 0.8 ? 160 : 30));
        const o = i * 4;
        dd[o] = R; dd[o + 1] = G; dd[o + 2] = B; dd[o + 3] = 255;
      }
      depthBufCtx.putImageData(depthImgData, 0, 0);
      dCtx.imageSmoothingEnabled = false;
      dCtx.drawImage(depthBufCvs, 0, 0, 96, 54);
    }

    function drawMinimap() {
      const cvs = DOM.mapCanvas;
      const ctx = cvs.getContext('2d');
      const W = cvs._cssW || 360;
      const H = cvs._cssH || 128;
      ctx.clearRect(0, 0, W, H);

      const pts = sim.tr.pts;
      let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
      for (const [x, z] of pts) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; }
      const sc = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxZ - minZ));
      const ox = (W - (maxX - minX) * sc) * 0.5 - minX * sc;
      const oz = (H - (maxZ - minZ) * sc) * 0.5 - minZ * sc;

      ctx.strokeStyle = '#334155'; ctx.lineWidth = 6.5; ctx.beginPath();
      pts.forEach(([x, z], i) => i ? ctx.lineTo(x * sc + ox, z * sc + oz) : ctx.moveTo(x * sc + ox, z * sc + oz));
      ctx.closePath(); ctx.stroke();

      // Start / Finish line tick at pts[0]
      const s0x = pts[0][0] * sc + ox, s0z = pts[0][1] * sc + oz;
      const n0 = sim.tr.normals[0];
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s0x - n0[0] * 5, s0z - n0[1] * 5);
      ctx.lineTo(s0x + n0[0] * 5, s0z + n0[1] * 5);
      ctx.stroke();

      for (const o of sim.tr.staticObs) {
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(o.x * sc + ox - 2, o.z * sc + oz - 2, 4, 4);
      }
      for (const a of sim.tr.dynAgents) {
        ctx.fillStyle = a.kind === 'traffic_car' ? '#ef4444' : '#facc15';
        ctx.beginPath(); ctx.arc(a.x * sc + ox, a.z * sc + oz, 3.2, 0, Math.PI * 2); ctx.fill();
      }

      // Ego FOV Cone & Directional Heading Arrow
      const ex = sim.x * sc + ox, ez = sim.z * sc + oz;
      const dirX = Math.sin(sim.yaw), dirZ = Math.cos(sim.yaw);
      const perpX = Math.cos(sim.yaw), perpZ = -Math.sin(sim.yaw);
      const coneLen = Math.max(18, Math.min(34, 34 * sc));
      const coneHalfW = coneLen * 0.52;

      ctx.fillStyle = blindfold ? 'rgba(239, 68, 68, 0.20)' : 'rgba(34, 211, 238, 0.18)';
      ctx.beginPath();
      ctx.moveTo(ex, ez);
      ctx.lineTo(ex + dirX * coneLen - perpX * coneHalfW, ez + dirZ * coneLen - perpZ * coneHalfW);
      ctx.lineTo(ex + dirX * coneLen + perpX * coneHalfW, ez + dirZ * coneLen + perpZ * coneHalfW);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ex + dirX * 7.5, ez + dirZ * 7.5);
      ctx.lineTo(ex - dirX * 4.5 + perpX * 4.8, ez - dirZ * 4.5 + perpZ * 4.8);
      ctx.lineTo(ex - dirX * 2.5, ez - dirZ * 2.5);
      ctx.lineTo(ex - dirX * 4.5 - perpX * 4.8, ez - dirZ * 4.5 - perpZ * 4.8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    function drawSparkline() {
      const cvs = DOM.sparkCanvas;
      const ctx = cvs.getContext('2d');
      const W = cvs._cssW || 360;
      const H = cvs._cssH || 44;
      ctx.clearRect(0, 0, W, H);

      const lats = sim.historyLat;
      const spds = sim.historySpd;
      if (lats.length < 2) return;

      // Threshold reference line at 2.0m lateral offset
      const refY = H - (2.0 / 5.0) * (H - 8) - 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, refY); ctx.lineTo(W, refY); ctx.stroke();
      ctx.setLineDash([]);

      // Speed curve (emerald)
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < spds.length; i++) {
        const x = (i / Math.max(1, spds.length - 1)) * (W - 4) + 2;
        const y = H - (Math.min(22, spds[i]) / 22.0) * (H - 8) - 4;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Lateral Error curve (cyan/amber)
      const curLat = lats[lats.length - 1];
      ctx.strokeStyle = curLat > 3.0 ? '#ef4444' : (curLat > 2.0 ? '#f59e0b' : '#22d3ee');
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < lats.length; i++) {
        const x = (i / Math.max(1, lats.length - 1)) * (W - 4) + 2;
        const y = H - (Math.min(5.0, lats[i]) / 5.0) * (H - 8) - 4;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      const avgL = sim.latSum / Math.max(1, sim.latCount);
      DOM.sparkStats.textContent = `AvgLat ${avgL.toFixed(2)}m | Spd ${sim.speed.toFixed(1)}`;
    }

    // --- HiDPI Canvas Sizing ---
    const mainCtx = DOM.mainCanvas.getContext('2d');

    function sizeHiDpiCanvas(cvs, ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const rect = cvs.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      cvs.width = Math.round(rect.width * dpr);
      cvs.height = Math.round(rect.height * dpr);
      cvs._cssW = rect.width;
      cvs._cssH = rect.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function resizeAllCanvases() {
      sizeHiDpiCanvas(DOM.mainCanvas, mainCtx);
      sizeHiDpiCanvas(DOM.mapCanvas, DOM.mapCanvas.getContext('2d'));
      sizeHiDpiCanvas(DOM.sparkCanvas, DOM.sparkCanvas.getContext('2d'));
      if (sim) {
        drawMinimap();
        drawSparkline();
      }
      needsRender = true;
    }
    window.addEventListener('resize', resizeAllCanvases);

    function syncDisengageBanner() {
      const show = Boolean(autoMode && !blindfold && sim && sim.disengaged);
      DOM.disengageBanner.classList.toggle('visible', show);
      DOM.disengageBanner.setAttribute('aria-hidden', show ? 'false' : 'true');
    }

    function syncHudStatus() {
      DOM.statusDot.className = 'status-dot';
      if (blindfold) {
        DOM.statusDot.classList.add('blind');
        DOM.hudModeText.textContent = 'تحذير: الكاميرا محجوبة (Blindfold)';
      } else if (paused) {
        DOM.statusDot.classList.add('paused');
        DOM.hudModeText.textContent = 'المحاكاة متوقفة مؤقتاً';
      } else if (autoMode) {
        DOM.hudModeText.textContent = 'القيادة الذاتية V5.2 نشطة';
      } else {
        DOM.statusDot.classList.add('manual');
        DOM.hudModeText.textContent = 'التحكم اليدوي نشط (WASD)';
      }

      DOM.touchPad.classList.toggle('visible', !autoMode);
      DOM.stepBtn.disabled = !paused;
      DOM.hudTrackLbl.textContent = TRACK_LABELS[DOM.trackSel.value] || 'Track';
      DOM.hudWeatherLbl.textContent = WEATHER_LABELS[weatherKey] || weatherKey;
      syncDisengageBanner();
    }

    function updateHudAndControls(st, yawErr, out, inferMs, drawPanels = true) {
      lastTtc = computeMinTTC();

      // Detect autonomous disengagement (prolonged off-track or severe heading error ~1.5s)
      const halfW = sim.tr.width * 0.5 - 0.85;
      if (autoMode && !blindfold && (Math.abs(yawErr) > 1.1 || Math.abs(st.lat) > halfW)) {
        sim.disengageSteps += 1;
      } else {
        sim.disengageSteps = 0;
      }
      const nowDis = sim.disengageSteps >= 30;
      if (nowDis !== sim.disengaged) {
        sim.disengaged = nowDis;
        syncDisengageBanner();
      }

      const spd = sim.speed.toFixed(1);
      DOM.kSpeed.textContent = spd + ' m/s';
      DOM.hudSpeedNum.textContent = spd;
      DOM.hudKmh.textContent = Math.round(sim.speed * 3.6) + ' km/h';

      const lapS = ((sim.unwrappedS % sim.tr.totalLen) + sim.tr.totalLen) % sim.tr.totalLen;
      const prog = (sim.unwrappedS >= 0) ? Math.min(100, (lapS / sim.tr.totalLen) * 100) : 0;
      DOM.kProg.textContent = prog.toFixed(1) + '%';
      DOM.hudProgText.textContent = prog.toFixed(1) + '%';
      DOM.hudProgFill.style.width = prog.toFixed(1) + '%';

      DOM.hudLapNum.textContent = String(sim.lap);
      DOM.hudLapTime.textContent = fmtLapTime(sim.timeS - sim.lapStartTime);

      if (lastTtc === Infinity) {
        DOM.hudTtc.textContent = '∞';
        DOM.hudTtc.className = 'hud-val-ltr ttc-ok';
      } else {
        DOM.hudTtc.textContent = lastTtc.toFixed(1) + 's';
        DOM.hudTtc.className = 'hud-val-ltr ' + (lastTtc < 1.8 ? 'ttc-danger' : lastTtc < 3.2 ? 'ttc-warn' : 'ttc-ok');
      }

      DOM.kCol.textContent = String(sim.collisions);
      DOM.kCol.className = 'kpi-val' + (sim.collisions > 0 ? ' alert' : ' good');

      const absLat = Math.abs(st.lat);
      DOM.kLat.textContent = absLat.toFixed(2) + ' m';
      DOM.kLat.className = 'kpi-val' + (absLat > 3.2 ? ' alert' : absLat > 2.0 ? ' warn' : '');
      if (inferMs !== null) DOM.kMs.textContent = inferMs.toFixed(1) + ' ms';

      // Update Live Run Summary
      sim.sumSpeed += sim.speed;
      if (inferMs !== null) {
        sim.sumInferMs += inferMs;
        sim.inferCount += 1;
      }
      if (absLat > sim.maxAbsLat) sim.maxAbsLat = absLat;
      if (lastTtc < sim.minTtc) sim.minTtc = lastTtc;
      DOM.viewportWrap.classList.toggle('ttc-danger-ring', lastTtc < 1.8);

      const nSteps = Math.max(1, sim.steps);
      DOM.mAvgSpd.textContent = (sim.sumSpeed / nSteps).toFixed(1) + ' m/s';
      DOM.mMaxLat.textContent = sim.maxAbsLat.toFixed(2) + ' m';
      DOM.mMinTtc.textContent = sim.minTtc === Infinity ? '∞' : sim.minTtc.toFixed(1) + 's';
      if (sim.inferCount > 0) DOM.mAvgMs.textContent = (sim.sumInferMs / sim.inferCount).toFixed(1) + ' ms';

      // Log telemetry at ~20 Hz cadence
      if (drawPanels || (sim.timeS - sim.lastDraw2dTime) >= 0.048) {
        sim.lastDraw2dTime = sim.timeS;
        let bestMode = 0;
        let bestProb = 0;
        if (out) {
          for (let m = 1; m < out.modeProbs.length; m++) {
            if (out.modeProbs[m] > out.modeProbs[bestMode]) bestMode = m;
          }
          bestProb = Number(out.modeProbs[bestMode].toFixed(3));
        }
        if (sim.telemetryLog.length < 12000) {
          sim.telemetryLog.push({
            tick: sim.steps,
            time_s: Number(sim.timeS.toFixed(2)),
            lap: sim.lap,
            progress_pct: Number(prog.toFixed(2)),
            speed_ms: Number(sim.speed.toFixed(3)),
            lat_m: Number(st.lat.toFixed(3)),
            yaw_err_rad: Number(yawErr.toFixed(4)),
            steer: Number(lastSteer.toFixed(4)),
            thr: Number(lastThr.toFixed(4)),
            brk: Number(lastBrk.toFixed(4)),
            mtp_mode: bestMode,
            mtp_prob: bestProb,
            ttc_s: lastTtc === Infinity ? null : Number(lastTtc.toFixed(2)),
            infer_ms: inferMs === null ? null : Number(inferMs.toFixed(2)),
            collisions: sim.collisions,
            disengaged: sim.disengaged ? 1 : 0,
          });
        }
        DOM.logCountLbl.textContent = `${sim.telemetryLog.length} إطار مسجّل`;
        drawMinimap();
        drawSparkline();
      }

      // Centered bidirectional steering bar
      const steerClamped = Math.max(-1, Math.min(1, lastSteer));
      const magPct = Math.abs(steerClamped) * 50;
      if (steerClamped >= 0) {
        DOM.bSteer.style.left = '50%';
        DOM.bSteer.style.width = magPct.toFixed(1) + '%';
      } else {
        DOM.bSteer.style.left = (50 - magPct).toFixed(1) + '%';
        DOM.bSteer.style.width = magPct.toFixed(1) + '%';
      }
      DOM.vSteer.textContent = (steerClamped >= 0 ? '+' : '') + steerClamped.toFixed(2);

      DOM.bThr.style.width = (Math.max(0, Math.min(1, lastThr)) * 100).toFixed(1) + '%';
      DOM.vThr.textContent = lastThr.toFixed(2);
      DOM.bBrk.style.width = (Math.max(0, Math.min(1, lastBrk)) * 100).toFixed(1) + '%';
      DOM.vBrk.textContent = lastBrk.toFixed(2);

      if (drawPanels && out) drawNeuralPanels(out);
    }

    function initBrainWorker() {
      try {
        const code = `
          let V51_META, V51_SPARSE_F, V51_SPARSE_B, V51_SPARSE_W, V51_WEIGHTS_B64, brain = null;
          ${decodeF32Base64.toString()}
          ${Masar60V51Brain.toString()}
          self.onmessage = function(e) {
            const d = e.data;
            if (d.type === 'init') {
              V51_META = d.meta;
              V51_SPARSE_F = d.spF;
              V51_SPARSE_B = d.spB;
              V51_SPARSE_W = d.spW;
              V51_WEIGHTS_B64 = d.b64;
              brain = new Masar60V51Brain();
              self.postMessage({ type: 'ready' });
            } else if (d.type === 'reset') {
              if (brain) brain.reset();
            } else if (d.type === 'step') {
              if (!brain) return;
              const t0 = performance.now();
              const out = brain.step(d.imgCHW, d.speedNorm);
              const ms = performance.now() - t0;
              self.postMessage({
                type: 'result',
                epoch: d.epoch,
                forceStep: Boolean(d.forceStep),
                ms,
                ctrl: out.ctrl,
                wpModes: out.wpModes,
                modeProbs: out.modeProbs,
                bevProbs: out.bevProbs,
                depthPred: out.depthPred
              }, [out.ctrl.buffer, out.wpModes.buffer, out.modeProbs.buffer, out.bevProbs.buffer, out.depthPred.buffer]);
            }
          };
        `;
        const blob = new Blob([code], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        const w = new Worker(url);
        w.onmessage = e => {
          const d = e.data;
          if (d.type === 'ready') {
            workerReady = true;
            URL.revokeObjectURL(url);
          } else if (d.type === 'result') {
            workerPending = Math.max(0, workerPending - 1);
            if (!sim || d.epoch !== brainEpoch) return;
            lastOut = d;
            lastMs = d.ms;
            if (autoMode && (!paused || d.forceStep)) {
              lastSteer = d.ctrl[0]; lastThr = d.ctrl[1]; lastBrk = d.ctrl[2];
              const st = stepPhysics(lastSteer, lastThr, lastBrk, 0.05);
              const yawErr = wrapAngle(sim.yaw - st.tyaw);
              updateHudAndControls(st, yawErr, lastOut, lastMs, true);
              needsRender = true;
            } else {
              // Background perception refresh during 60 FPS manual driving
              DOM.kMs.textContent = lastMs.toFixed(1) + ' ms';
              drawNeuralPanels(lastOut);
              needsRender = true;
            }
          }
        };
        w.onerror = () => {
          workerReady = false;
          workerPending = 0;
          brainWorker = null;
        };
        w.postMessage({
          type: 'init',
          meta: V51_META,
          spF: V51_SPARSE_F,
          spB: V51_SPARSE_B,
          spW: V51_SPARSE_W,
          b64: V51_WEIGHTS_B64
        });
        brainWorker = w;
      } catch (err) {
        workerReady = false;
        brainWorker = null;
      }
    }
    initBrainWorker();

    function dispatchBrainStep(forceStep = false) {
      if (!sim || workerPending > 0) return;
      const sensorCHW = captureSensorTensor();
      if (workerReady && brainWorker) {
        workerPending += 1;
        brainWorker.postMessage({
          type: 'step',
          epoch: brainEpoch,
          forceStep,
          imgCHW: sensorCHW,
          speedNorm: sim.speed / 22.0
        }, [sensorCHW.buffer]);
      } else if (autoMode || forceStep) {
        const t0 = performance.now();
        lastOut = getSyncBrain().step(sensorCHW, sim.speed / 22.0);
        lastMs = performance.now() - t0;
        if (autoMode) {
          lastSteer = lastOut.ctrl[0]; lastThr = lastOut.ctrl[1]; lastBrk = lastOut.ctrl[2];
        }
        const st = stepPhysics(lastSteer, lastThr, lastBrk, 0.05);
        const yawErr = wrapAngle(sim.yaw - st.tyaw);
        updateHudAndControls(st, yawErr, lastOut, lastMs, true);
        needsRender = true;
      }
    }

    let lastManualHudTs = 0;
    function stepManualFrame(dt, nowTs = performance.now()) {
      const tgtSteer = (keys['KeyD'] || keys['ArrowRight'] ? 1.0 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1.0 : 0);
      const tgtThr = (keys['KeyW'] || keys['ArrowUp']) ? 1.0 : 0.0;
      const tgtBrk = (keys['KeyS'] || keys['ArrowDown']) ? 1.0 : 0.0;
      const steerAlpha = 1 - Math.exp(-16 * dt);
      const pedalAlpha = 1 - Math.exp(-22 * dt);
      manSteer += (tgtSteer - manSteer) * steerAlpha;
      manThr += (tgtThr - manThr) * pedalAlpha;
      manBrk += (tgtBrk - manBrk) * pedalAlpha;
      if (Math.abs(manSteer) < 0.002 && tgtSteer === 0) manSteer = 0;
      lastSteer = manSteer; lastThr = manThr; lastBrk = manBrk;
      const st = stepPhysics(lastSteer, lastThr, lastBrk, dt);
      if (nowTs - lastManualHudTs >= 66) {
        lastManualHudTs = nowTs;
        const yawErr = wrapAngle(sim.yaw - st.tyaw);
        updateHudAndControls(st, yawErr, lastOut, null, false);
      }
      needsRender = true;
    }

    function stepSingleFrame() {
      if (!sim) return;
      if (!autoMode) {
        stepManualFrame(0.05);
        if (workerReady && workerPending === 0) dispatchBrainStep(true);
      } else {
        dispatchBrainStep(true);
      }
    }

    function updateZoomCanvas() {
      if (!zoomTargetId) return;
      const src = DOM[zoomTargetId];
      if (!src) return;
      const zCtx = DOM.zoomCanvas.getContext('2d');
      zCtx.imageSmoothingEnabled = false;
      zCtx.clearRect(0, 0, DOM.zoomCanvas.width, DOM.zoomCanvas.height);
      zCtx.drawImage(src, 0, 0, DOM.zoomCanvas.width, DOM.zoomCanvas.height);
    }

    let lastTick = 0, lastFrameTs = 0, lastBgNeuralTs = 0;
    function loop(ts) {
      requestAnimationFrame(loop);
      if (!sim) return;
      const rawDt = lastFrameTs ? (ts - lastFrameTs) / 1000 : 0.0167;
      lastFrameTs = ts;

      if (!paused) {
        if (!autoMode) {
          // 60 FPS non-blocking manual physics & controls (skip heavy background neural inference)
          const dt = Math.min(0.04, Math.max(0.004, rawDt)) * simSpeed;
          stepManualFrame(dt, ts);
        } else {
          // 20 Hz autonomous inference (non-blocking via Worker when available)
          const intervalMs = 48 / simSpeed;
          if (workerReady) {
            if (workerPending === 0 && ts - lastTick >= intervalMs) {
              lastTick = ts;
              dispatchBrainStep(false);
            }
          } else if (ts - lastTick >= intervalMs) {
            dispatchBrainStep(false);
            lastTick = performance.now();
          }
        }
      }

      if (!paused || needsRender) {
        const W = DOM.mainCanvas._cssW || DOM.mainCanvas.getBoundingClientRect().width;
        const H = DOM.mainCanvas._cssH || DOM.mainCanvas.getBoundingClientRect().height;
        if (W > 0 && H > 0) {
          renderSceneToCtx(mainCtx, W, H, camMode, true, true);
        }
        updateZoomCanvas();
        needsRender = false;
      }
    }

    // --- UI Bindings ---
    DOM.trackSel.onchange = () => { resetSim(); syncHudStatus(); };
    DOM.weatherSel.onchange = e => { weatherKey = e.target.value; needsRender = true; syncHudStatus(); };

    function setCamera(mode) {
      camMode = mode;
      DOM.camSel.value = mode;
      document.querySelectorAll('.seg-btn[data-cam]').forEach(btn => {
        btn.classList.toggle('is-selected', btn.dataset.cam === mode);
      });
      needsRender = true;
    }
    DOM.camSel.onchange = e => setCamera(e.target.value);
    document.querySelectorAll('.seg-btn[data-cam]').forEach(btn => {
      btn.addEventListener('click', () => setCamera(btn.dataset.cam));
    });

    document.querySelectorAll('.seg-btn[data-speed]').forEach(btn => {
      btn.addEventListener('click', () => {
        simSpeed = parseFloat(btn.dataset.speed) || 1;
        document.querySelectorAll('.seg-btn[data-speed]').forEach(b => b.classList.toggle('is-selected', b === btn));
      });
    });

    function toggleArOverlay() {
      arOverlay = !arOverlay;
      DOM.arBtn.classList.toggle('ar-on', arOverlay);
      needsRender = true;
    }

    function toggleAutoMode() {
      autoMode = !autoMode;
      if (!autoMode) {
        manSteer = lastSteer;
        manThr = lastThr;
        manBrk = lastBrk;
        lastFrameTs = performance.now();
        if (sim) {
          sim.disengageSteps = 0;
          sim.disengaged = false;
        }
      } else {
        lastTick = 0;
      }
      DOM.modeBtn.classList.toggle('active', autoMode);
      DOM.modeBtn.classList.toggle('manual-mode', !autoMode);
      DOM.modeBtnText.textContent = autoMode ? 'قيادة ذاتية V5.2' : 'تحكم يدوي (WASD)';
      DOM.ctrlModeLbl.textContent = autoMode ? 'Autonomous V5.2' : 'Manual Override';
      syncHudStatus();
    }

    function toggleBlindfold() {
      blindfold = !blindfold;
      if (!blindfold) {
        resetBrain();
        if (sim) {
          sim.disengageSteps = 0;
          sim.disengaged = false;
        }
      }
      DOM.blindBtn.classList.toggle('danger', blindfold);
      DOM.blindBanner.style.display = blindfold ? 'block' : 'none';
      needsRender = true;
      syncHudStatus();
    }

    function recoverToTrack() {
      if (!sim) return;
      const st = sampleTrack(sim.tr, sim.x, sim.z);
      const [nx, nz] = pointAtS(sim.tr, st.along, 0);
      sim.x = nx;
      sim.z = nz;
      sim.yaw = sim.tr.yaws[st.idx];
      sim.speed = 6.0;
      sim.prevS = st.along;
      sim.disengageSteps = 0;
      sim.disengaged = false;
      resetBrain();
      lastOut = null;
      lastSteer = lastThr = lastBrk = 0;
      manSteer = manThr = manBrk = 0;
      lastTtc = computeMinTTC();
      DOM.kSpeed.textContent = '6.0 m/s';
      DOM.hudSpeedNum.textContent = '6.0';
      DOM.hudKmh.textContent = Math.round(6.0 * 3.6) + ' km/h';
      DOM.kLat.textContent = '0.00 m';
      DOM.kLat.className = 'kpi-val';
      needsRender = true;
      syncHudStatus();
      drawMinimap();
      drawSparkline();
    }

    function togglePause() {
      paused = !paused;
      lastFrameTs = performance.now();
      DOM.pauseBtnText.textContent = paused ? 'استئناف' : 'إيقاف';
      DOM.pauseIcon.innerHTML = paused
        ? '<polygon points="6 4 20 12 6 20 6 4"/>'
        : '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>';
      needsRender = true;
      syncHudStatus();
    }

    function toggleFocusMode() {
      const on = document.body.classList.toggle('focus-mode');
      DOM.focusBtn.classList.toggle('ar-on', on);
      DOM.focusIcon.innerHTML = on
        ? '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>'
        : '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>';
      setTimeout(resizeAllCanvases, 50);
    }

    DOM.arBtn.onclick = () => { toggleArOverlay(); DOM.arBtn.blur(); };
    DOM.modeBtn.onclick = () => { toggleAutoMode(); DOM.modeBtn.blur(); };
    DOM.blindBtn.onclick = () => { toggleBlindfold(); DOM.blindBtn.blur(); };
    DOM.recoverBtn.onclick = () => { recoverToTrack(); DOM.recoverBtn.blur(); };
    DOM.pauseBtn.onclick = () => { togglePause(); DOM.pauseBtn.blur(); };
    DOM.stepBtn.onclick = () => { if (paused && sim) stepSingleFrame(); DOM.stepBtn.blur(); };
    DOM.resetBtn.onclick = () => { resetSim(); syncHudStatus(); DOM.resetBtn.blur(); };
    DOM.focusBtn.onclick = () => { toggleFocusMode(); DOM.focusBtn.blur(); };

    function exportTelemetry(format) {
      if (!sim || !sim.telemetryLog.length) return;
      const track = DOM.trackSel.value;
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      let content = '', mime = 'text/plain;charset=utf-8', ext = format;
      if (format === 'csv') {
        const cols = Object.keys(sim.telemetryLog[0]);
        const rows = [cols.join(',')];
        for (const r of sim.telemetryLog) {
          rows.push(cols.map(c => (r[c] === null ? '' : r[c])).join(','));
        }
        content = rows.join('\n');
        mime = 'text/csv;charset=utf-8';
      } else {
        const nSteps = Math.max(1, sim.steps);
        content = JSON.stringify({
          model: 'Masar60_V51_Unified_Driver',
          track,
          weather: weatherKey,
          summary: {
            ticks: sim.steps,
            laps_started: sim.lap,
            best_lap_s: sim.bestLapTime,
            collisions: sim.collisions,
            avg_speed_ms: Number((sim.sumSpeed / nSteps).toFixed(3)),
            max_abs_lat_m: Number(sim.maxAbsLat.toFixed(3)),
            min_ttc_s: sim.minTtc === Infinity ? null : Number(sim.minTtc.toFixed(2)),
            avg_infer_ms: Number((sim.sumInferMs / nSteps).toFixed(2)),
          },
          frames: sim.telemetryLog,
        }, null, 2);
        mime = 'application/json;charset=utf-8';
      }
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `masar60_v52_${track}_${weatherKey}_${stamp}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    DOM.exportCsvBtn.onclick = () => { exportTelemetry('csv'); DOM.exportCsvBtn.blur(); };
    DOM.exportJsonBtn.onclick = () => { exportTelemetry('json'); DOM.exportJsonBtn.blur(); };

    DOM.heatToggleBtn.onclick = () => {
      heatmapMode = !heatmapMode;
      DOM.heatToggleBtn.classList.toggle('active', heatmapMode);
      DOM.heatToggleBtn.textContent = heatmapMode ? 'احتمالات حرارية' : 'تصنيف حاد';
      if (lastOut) drawNeuralPanels(lastOut);
      needsRender = true;
      DOM.heatToggleBtn.blur();
    };

    // Hover inspector on BEV, FLOW, and DEPTH canvases
    function bindHoverInspector(canvas, handler) {
      canvas.addEventListener('mousemove', e => {
        if (!lastOut) return;
        const rect = canvas.getBoundingClientRect();
        const u = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(0.999, (e.clientY - rect.top) / rect.height));
        DOM.hoverVal.textContent = handler(u, v);
      });
      canvas.addEventListener('mouseleave', () => { DOM.hoverVal.textContent = '--'; });
    }

    bindHoverInspector(DOM.bevCanvas, (u, v) => {
      const r = Math.floor(v * 24), c = Math.floor(u * 24), idx = r * 24 + c;
      const xM = ((c + 0.5) / 24 * 24 - 12).toFixed(1);
      const zM = ((1 - (r + 0.5) / 24) * 36).toFixed(1);
      const rd = Math.round(lastOut.bevProbs[idx] * 100);
      const st = Math.round(lastOut.bevProbs[576 + idx] * 100);
      const dy = Math.round(lastOut.bevProbs[1152 + idx] * 100);
      return `(${xM}m,${zM}m) Rd:${rd}% St:${st}% Dyn:${dy}%`;
    });

    bindHoverInspector(DOM.futCanvas, (u, v) => {
      const r = Math.floor(v * 24), c = Math.floor(u * 24), idx = r * 24 + c;
      const f0 = Math.round(lastOut.bevProbs[1728 + idx] * 100);
      const f1 = Math.round(lastOut.bevProbs[2304 + idx] * 100);
      return `Cell(${r},${c}) t+0.5s:${f0}% | t+1.0s:${f1}%`;
    });

    bindHoverInspector(DOM.depthCanvas, (u, v) => {
      const r = Math.floor(v * 7), c = Math.floor(u * 12);
      const z = lastOut.depthPred[r * 12 + c];
      return `Depth(${r},${c}) = ${z.toFixed(2)} m`;
    });

    // Click-to-zoom Lightbox for Neural Tiles
    function closeZoomModal() {
      zoomTargetId = null;
      DOM.zoomModal.classList.remove('open');
    }

    document.querySelectorAll('.sensor-tile[data-zoom]').forEach(tile => {
      tile.addEventListener('click', () => {
        zoomTargetId = tile.dataset.zoom;
        DOM.zoomTitle.textContent = tile.dataset.title || 'معاينة اللوحة';
        const src = DOM[zoomTargetId];
        if (src.width === 96) {
          DOM.zoomCanvas.width = 384; DOM.zoomCanvas.height = 216;
        } else {
          DOM.zoomCanvas.width = 360; DOM.zoomCanvas.height = 360;
        }
        DOM.zoomModal.classList.add('open');
        needsRender = true;
        updateZoomCanvas();
      });
    });

    DOM.zoomCloseBtn.onclick = closeZoomModal;
    DOM.zoomModal.addEventListener('click', e => { if (e.target === DOM.zoomModal) closeZoomModal(); });

    // On-screen touch / pointer driving controls
    document.querySelectorAll('.touch-btn[data-key]').forEach(btn => {
      const code = btn.dataset.key;
      const down = e => { e.preventDefault(); keys[code] = true; btn.classList.add('pressed'); };
      const up = e => { e.preventDefault(); keys[code] = false; btn.classList.remove('pressed'); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    });

    // Unified Keyboard Handler (single keydown + keyup, prevents stuck keys & page scroll)
    window.addEventListener('keydown', e => {
      keys[e.code] = true;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'Escape') {
        if (zoomTargetId) closeZoomModal();
        else if (document.body.classList.contains('focus-mode')) toggleFocusMode();
      }
      else if (e.code === 'Space') togglePause();
      else if (e.code === 'KeyN') { if (paused && sim) stepSingleFrame(); }
      else if (e.code === 'KeyV') toggleArOverlay();
      else if (e.code === 'KeyF') toggleFocusMode();
      else if (e.code === 'KeyK') recoverToTrack();
      else if (e.code === 'KeyR') { resetSim(); syncHudStatus(); }
      else if (e.code === 'KeyM') toggleAutoMode();
      else if (e.code === 'KeyB') toggleBlindfold();
      else if (e.code === 'KeyC') {
        const order = ['chase', 'cockpit', 'hood'];
        setCamera(order[(order.indexOf(camMode) + 1) % order.length]);
      }
    });
    window.addEventListener('keyup', e => { keys[e.code] = false; });

    resizeAllCanvases();
    resetSim();
    syncHudStatus();
    requestAnimationFrame(loop);
