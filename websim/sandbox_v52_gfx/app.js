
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
        if (k === 3 && pad === 1 && stride === 1 && (Co % 4 === 0) && ((H * W) % 4 === 0)) {
          const HW = H * W;
          const K = C * 9;
          const col = new Float32Array(K * HW);
          for (let ci = 0; ci < C; ci++) {
            const iBase = ci * HW;
            const kBase = ci * 9 * HW;
            for (let kh = 0; kh < 3; kh++) {
              const dh = kh - 1;
              for (let kw = 0; kw < 3; kw++) {
                const dw = kw - 1;
                const cRow = kBase + (kh * 3 + kw) * HW;
                for (let oh = 0; oh < H; oh++) {
                  const ih = oh + dh;
                  if (ih < 0 || ih >= H) continue;
                  const srcRow = iBase + ih * W;
                  const dstRow = cRow + oh * W;
                  const owStart = dw < 0 ? 1 : 0;
                  const owEnd = dw > 0 ? W - 1 : W;
                  for (let ow = owStart; ow < owEnd; ow++) col[dstRow + ow] = inp[srcRow + ow + dw];
                }
              }
            }
          }
          for (let co = 0; co < Co; co += 4) {
            const bv0 = b[co], bv1 = b[co + 1], bv2 = b[co + 2], bv3 = b[co + 3];
            const w0 = co * K, w1 = w0 + K, w2 = w1 + K, w3 = w2 + K;
            const o0 = co * HW, o1 = o0 + HW, o2 = o1 + HW, o3 = o2 + HW;
            for (let hw = 0; hw < HW; hw += 4) {
              let a00 = bv0, a01 = bv0, a02 = bv0, a03 = bv0;
              let a10 = bv1, a11 = bv1, a12 = bv1, a13 = bv1;
              let a20 = bv2, a21 = bv2, a22 = bv2, a23 = bv2;
              let a30 = bv3, a31 = bv3, a32 = bv3, a33 = bv3;
              for (let kk_i = 0; kk_i < K; kk_i++) {
                const cOff = kk_i * HW + hw;
                const x0 = col[cOff], x1 = col[cOff + 1], x2 = col[cOff + 2], x3 = col[cOff + 3];
                const wt0 = w[w0 + kk_i], wt1 = w[w1 + kk_i], wt2 = w[w2 + kk_i], wt3 = w[w3 + kk_i];
                a00 += x0 * wt0; a01 += x1 * wt0; a02 += x2 * wt0; a03 += x3 * wt0;
                a10 += x0 * wt1; a11 += x1 * wt1; a12 += x2 * wt1; a13 += x3 * wt1;
                a20 += x0 * wt2; a21 += x1 * wt2; a22 += x2 * wt2; a23 += x3 * wt2;
                a30 += x0 * wt3; a31 += x1 * wt3; a32 += x2 * wt3; a33 += x3 * wt3;
              }
              if (relu) {
                out[o0 + hw] = a00 > 0 ? a00 : 0; out[o0 + hw + 1] = a01 > 0 ? a01 : 0; out[o0 + hw + 2] = a02 > 0 ? a02 : 0; out[o0 + hw + 3] = a03 > 0 ? a03 : 0;
                out[o1 + hw] = a10 > 0 ? a10 : 0; out[o1 + hw + 1] = a11 > 0 ? a11 : 0; out[o1 + hw + 2] = a12 > 0 ? a12 : 0; out[o1 + hw + 3] = a13 > 0 ? a13 : 0;
                out[o2 + hw] = a20 > 0 ? a20 : 0; out[o2 + hw + 1] = a21 > 0 ? a21 : 0; out[o2 + hw + 2] = a22 > 0 ? a22 : 0; out[o2 + hw + 3] = a23 > 0 ? a23 : 0;
                out[o3 + hw] = a30 > 0 ? a30 : 0; out[o3 + hw + 1] = a31 > 0 ? a31 : 0; out[o3 + hw + 2] = a32 > 0 ? a32 : 0; out[o3 + hw + 3] = a33 > 0 ? a33 : 0;
              } else {
                out[o0 + hw] = a00; out[o0 + hw + 1] = a01; out[o0 + hw + 2] = a02; out[o0 + hw + 3] = a03;
                out[o1 + hw] = a10; out[o1 + hw + 1] = a11; out[o1 + hw + 2] = a12; out[o1 + hw + 3] = a13;
                out[o2 + hw] = a20; out[o2 + hw + 1] = a21; out[o2 + hw + 2] = a22; out[o2 + hw + 3] = a23;
                out[o3 + hw] = a30; out[o3 + hw + 1] = a31; out[o3 + hw + 2] = a32; out[o3 + hw + 3] = a33;
              }
            }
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

        // 1b. CNN Encoder Spatial Saliency [7x12] (mean channel activation energy)
        const saliency = new Float32Array(84);
        let salMax = 1e-6;
        for (let hw = 0; hw < 84; hw++) {
          let sum = 0;
          for (let c = 0; c < 64; c++) sum += Math.abs(x[c * 84 + hw]);
          saliency[hw] = sum / 64.0;
          if (saliency[hw] > salMax) salMax = saliency[hw];
        }
        for (let hw = 0; hw < 84; hw++) saliency[hw] /= salMax;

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
        return { ctrl, wpModes, modeProbs, bevProbs, depthPred, saliency, hNext };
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
      cvModeBtn: document.getElementById('cvModeBtn'),
      futTag: document.getElementById('futTag'),
      futCaption: document.getElementById('futCaption'),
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

    let sim = null, weatherKey = 'daylight', camMode = 'chase', camDisplayYaw = 0;
    let autoMode = true, blindfold = false, paused = false;
    let arOverlay = true, heatmapMode = false, cvAnalysisMode = false, simSpeed = 1;
    let lastSensorRGBA = null;
    let lastSteer = 0, lastThr = 0, lastBrk = 0, lastMs = 0, lastOut = null, lastTtc = Infinity;
    let netSteer = 0, netThr = 0, netBrk = 0;
    let worldWps = [], inferSnap = null;
    let manSteer = 0, manThr = 0, manBrk = 0;
    let autoStepBudget = 0;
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
      camDisplayYaw = sim.yaw;
      resetBrain();
      lastSteer = lastThr = lastBrk = 0;
      netSteer = netThr = netBrk = 0;
      worldWps = []; inferSnap = null;
      manSteer = manThr = manBrk = 0;
      autoStepBudget = 0;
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

    // Pre-rendered warm streetlight glow sprite for 60 FPS night rendering
    const lampGlowCvs = document.createElement('canvas');
    lampGlowCvs.width = 64; lampGlowCvs.height = 64;
    {
      const lgCtx = lampGlowCvs.getContext('2d');
      const g = lgCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, 'rgba(253, 224, 140, 0.72)');
      g.addColorStop(0.45, 'rgba(253, 224, 140, 0.22)');
      g.addColorStop(1, 'rgba(253, 224, 140, 0.0)');
      lgCtx.fillStyle = g;
      lgCtx.fillRect(0, 0, 64, 64);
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

    function projLocal(proj, ox, oz, yaw, lx, ly, lz) {
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      return proj(ox + lx * cy + lz * sy, ly, oz - lx * sy + lz * cy);
    }

    function drawPoly(ctx, pts, fillStyle, strokeStyle = null, lineWidth = 1) {
      for (let i = 0; i < pts.length; i++) if (!pts[i]) return false;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
      if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lineWidth; ctx.stroke(); }
      return true;
    }

    function drawDisplayTrafficCar(ctx, proj, o, colFn, wp, zd, camX, camZ, simYaw) {
      const ox = o.x, oz = o.z, yaw = o.yaw || simYaw;
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const P = (lx, ly, lz) => proj(ox + lx * cy + lz * sy, ly, oz - lx * sy + lz * cy);

      // Variant proportions by car color index (sedan / sport / suv)
      const variant = (o.col[0] + o.col[1]) % 3;
      const hw = 0.96;
      const hl = variant === 1 ? 1.98 : 1.88;
      const yBase = 0.16;
      const yBelt = variant === 2 ? 0.88 : 0.78;
      const yRoof = variant === 2 ? 1.48 : 1.38;
      const cabW = hw * 0.74;
      const cabRearZ = variant === 2 ? -hl * 0.78 : -hl * 0.56;
      const cabFrontZ = hl * 0.36;

      // 3D Ground contact shadow
      drawPoly(ctx, [
        P(-hw * 1.12, 0.01, -hl * 1.06), P(hw * 1.12, 0.01, -hl * 1.06),
        P(hw * 1.12, 0.01, hl * 1.06), P(-hw * 1.12, 0.01, hl * 1.06)
      ], 'rgba(2, 6, 12, 0.52)');

      // Determine visible side relative to camera
      const toCamX = camX - ox, toCamZ = camZ - oz;
      const sideDot = toCamX * cy - toCamZ * sy;
      const sideSign = sideDot >= 0 ? 1 : -1;
      const sx = sideSign * hw;

      // Draw wheels on visible side + rear wheels
      const wheelCol = colFn([14, 18, 26]);
      const rimCol = colFn([110, 122, 138]);
      for (const wz of [-hl * 0.62, hl * 0.62]) {
        const wPts = [
          P(sx * 1.01, 0.0, wz - 0.32), P(sx * 1.01, 0.36, wz - 0.32),
          P(sx * 1.01, 0.36, wz + 0.32), P(sx * 1.01, 0.0, wz + 0.32)
        ];
        drawPoly(ctx, wPts, wheelCol);
        if (zd < 34) {
          drawPoly(ctx, [
            P(sx * 1.02, 0.09, wz - 0.16), P(sx * 1.02, 0.27, wz - 0.16),
            P(sx * 1.02, 0.27, wz + 0.16), P(sx * 1.02, 0.09, wz + 0.16)
          ], rimCol);
        }
      }
      // Rear inner wheel arches
      for (const rx of [-hw * 0.88, hw * 0.88]) {
        const wL = rx - 0.14, wR = rx + 0.14;
        drawPoly(ctx, [
          P(wL, 0.0, -hl * 0.96), P(wR, 0.0, -hl * 0.96),
          P(wR, 0.34, -hl * 0.96), P(wL, 0.34, -hl * 0.96)
        ], wheelCol);
      }

      // Side body flank (when viewed at an angle on curves)
      if (Math.abs(sideDot) > 0.25) {
        drawPoly(ctx, [
          P(sx, yBase, -hl), P(sx, yBelt, -hl),
          P(sx, yBelt, hl), P(sx, yBase, hl)
        ], colFn(shadeRGB(o.col, 0.78)));
        // Side cabin & window
        drawPoly(ctx, [
          P(sx, yBelt, cabRearZ - 0.16), P(sideSign * cabW, yRoof, cabRearZ + 0.18),
          P(sideSign * cabW, yRoof, cabFrontZ), P(sx, yBelt, cabFrontZ + 0.26)
        ], colFn(shadeRGB(o.col, 0.84)));
        drawPoly(ctx, [
          P(sx * 0.96, yBelt + 0.06, cabRearZ - 0.06), P(sideSign * cabW * 0.98, yRoof - 0.05, cabRearZ + 0.22),
          P(sideSign * cabW * 0.98, yRoof - 0.05, cabFrontZ - 0.04), P(sx * 0.96, yBelt + 0.06, cabFrontZ + 0.18)
        ], colFn([20, 28, 40]));
      }

      // Hood / trunk deck & roof top
      drawPoly(ctx, [
        P(-hw, yBelt, -hl), P(hw, yBelt, -hl),
        P(hw, yBelt, cabRearZ - 0.12), P(-hw, yBelt, cabRearZ - 0.12)
      ], colFn(shadeRGB(o.col, 1.06, 12)));
      drawPoly(ctx, [
        P(-cabW, yRoof, cabRearZ + 0.18), P(cabW, yRoof, cabRearZ + 0.18),
        P(cabW, yRoof, cabFrontZ), P(-cabW, yRoof, cabFrontZ)
      ], colFn(shadeRGB(o.col, 1.12, 16)));

      // Sloped rear windshield
      drawPoly(ctx, [
        P(-hw * 0.84, yBelt, cabRearZ - 0.12), P(hw * 0.84, yBelt, cabRearZ - 0.12),
        P(cabW, yRoof, cabRearZ + 0.18), P(-cabW, yRoof, cabRearZ + 0.18)
      ], colFn(shadeRGB(o.col, 0.92)));
      drawPoly(ctx, [
        P(-hw * 0.70, yBelt + 0.04, cabRearZ - 0.08), P(hw * 0.70, yBelt + 0.04, cabRearZ - 0.08),
        P(cabW * 0.82, yRoof - 0.04, cabRearZ + 0.15), P(-cabW * 0.82, yRoof - 0.04, cabRearZ + 0.15)
      ], colFn([18, 26, 38]));

      // Rear fascia (bumper, body, LED taillights)
      const rBL = P(-hw, yBase, -hl), rBR = P(hw, yBase, -hl);
      const rTR = P(hw, yBelt, -hl), rTL = P(-hw, yBelt, -hl);
      drawPoly(ctx, [rBL, rBR, rTR, rTL], colFn(o.col));

      // Rear diffuser & license plate
      if (zd < 40) {
        drawPoly(ctx, [
          P(-hw * 0.78, yBase, -hl - 0.01), P(hw * 0.78, yBase, -hl - 0.01),
          P(hw * 0.72, yBase + 0.16, -hl - 0.01), P(-hw * 0.72, yBase + 0.16, -hl - 0.01)
        ], colFn([24, 30, 42]));
        if (zd < 28) {
          drawPoly(ctx, [
            P(-0.22, yBase + 0.24, -hl - 0.02), P(0.22, yBase + 0.24, -hl - 0.02),
            P(0.22, yBase + 0.38, -hl - 0.02), P(-0.22, yBase + 0.38, -hl - 0.02)
          ], colFn([226, 232, 240]));
        }
      }

      // LED Taillights + Night Halo
      const tlL = P(-hw * 0.94, yBelt - 0.18, -hl - 0.02);
      const tlR = P(hw * 0.94, yBelt - 0.18, -hl - 0.02);
      if ((wp.hl > 0.4 || zd < 24) && tlL && tlR) {
        const haloR = Math.max(4, 110 / zd);
        ctx.fillStyle = wp.hl > 0.4 ? 'rgba(255, 42, 35, 0.32)' : 'rgba(255, 42, 35, 0.16)';
        ctx.beginPath();
        ctx.arc(tlL[0], tlL[1], haloR, 0, Math.PI * 2);
        ctx.arc(tlR[0], tlR[1], haloR, 0, Math.PI * 2);
        ctx.fill();
      }
      drawPoly(ctx, [
        P(-hw * 0.95, yBelt - 0.22, -hl - 0.02), P(-hw * 0.56, yBelt - 0.22, -hl - 0.02),
        P(-hw * 0.56, yBelt - 0.09, -hl - 0.02), P(-hw * 0.95, yBelt - 0.09, -hl - 0.02)
      ], 'rgb(255, 48, 40)');
      drawPoly(ctx, [
        P(hw * 0.56, yBelt - 0.22, -hl - 0.02), P(hw * 0.95, yBelt - 0.22, -hl - 0.02),
        P(hw * 0.95, yBelt - 0.09, -hl - 0.02), P(hw * 0.56, yBelt - 0.09, -hl - 0.02)
      ], 'rgb(255, 48, 40)');

      // Compute tight 2D screen bounding box from 3D corners for AR bracket
      const corners = [
        rBL, rBR, P(-hw, yBelt, hl), P(hw, yBelt, hl),
        P(-cabW, yRoof, cabRearZ + 0.18), P(cabW, yRoof, cabRearZ + 0.18),
        P(-cabW, yRoof, cabFrontZ), P(cabW, yRoof, cabFrontZ)
      ].filter(Boolean);
      if (!corners.length) return null;
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      for (const c of corners) {
        if (c[0] < minX) minX = c[0];
        if (c[0] > maxX) maxX = c[0];
        if (c[1] < minY) minY = c[1];
        if (c[1] > maxY) maxY = c[1];
      }
      return { minX, minY, maxX, maxY };
    }

    function drawDisplayEgoCar(ctx, proj, sim, lastSteer, lastThr, lastBrk, wp, camX, camZ) {
      const ox = sim.x, oz = sim.z, yaw = sim.yaw;
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      // Dynamic suspension roll & pitch
      const rollAngle = lastSteer * 0.045;
      const pitchShift = (lastBrk * 0.06 - lastThr * 0.03);
      const P = (lx, ly, lz) => {
        const dyRoll = lx * rollAngle;
        const dyPitch = (lz / 2.0) * (-pitchShift);
        const yAdj = Math.max(0.0, ly + dyRoll + dyPitch);
        return proj(ox + lx * cy + lz * sy, yAdj, oz - lx * sy + lz * cy);
      };

      const hw = 0.96, hl = 1.96;
      const yBase = 0.16, yBelt = 0.78, yRoof = 1.34;
      const cabW = 0.74, cabRearZ = -1.05, cabFrontZ = 0.65;
      const braking = lastBrk > 0.08;

      // Soft feathered ground shadow under vehicle
      const shCtr = P(0, 0.01, -0.05);
      const shL = P(-hw * 1.18, 0.01, -0.05), shR = P(hw * 1.18, 0.01, -0.05);
      if (shCtr && shL && shR) {
        const shRx = Math.max(20, 0.5 * Math.hypot(shR[0] - shL[0], shR[1] - shL[1]));
        const shRy = shRx * 0.34;
        const sGrad = ctx.createRadialGradient(shCtr[0], shCtr[1], shRx * 0.25, shCtr[0], shCtr[1], shRx);
        sGrad.addColorStop(0, 'rgba(2, 6, 12, 0.68)');
        sGrad.addColorStop(0.65, 'rgba(2, 6, 12, 0.36)');
        sGrad.addColorStop(1, 'rgba(2, 6, 12, 0.0)');
        ctx.fillStyle = sGrad;
        ctx.beginPath();
        ctx.ellipse(shCtr[0], shCtr[1], shRx, shRy, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Brake light reflection on asphalt
      if (braking || wp.hl > 0.4) {
        const refP = P(0, 0.02, -hl - 0.55);
        if (refP) {
          const refGrad = ctx.createRadialGradient(refP[0], refP[1], 4, refP[0], refP[1], 72);
          refGrad.addColorStop(0, braking ? 'rgba(239, 68, 68, 0.34)' : 'rgba(239, 68, 68, 0.14)');
          refGrad.addColorStop(1, 'rgba(239, 68, 68, 0.0)');
          ctx.fillStyle = refGrad;
          ctx.beginPath(); ctx.ellipse(refP[0], refP[1], 72, 22, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Visible side determination (due to camera lag, side becomes visible in turns!)
      const sideDot = (camX - ox) * cy - (camZ - oz) * sy;
      const sideSign = sideDot >= 0 ? 1 : -1;
      const sx = sideSign * hw;

      // 4 Wheels (front wheels steer with lastSteer!)
      const wheelPhase = sim.timeS * sim.speed * 1.8;
      for (const [wxSign, wz, isFront] of [[-1, -1.25, false], [1, -1.25, false], [-1, 1.25, true], [1, 1.25, true]]) {
        const wSteer = isFront ? lastSteer * 0.42 : 0;
        const ws = Math.sin(wSteer), wc = Math.cos(wSteer);
        const wcx = wxSign * hw * 0.96;
        const WP = (dlx, ly, dlz) => P(wcx + dlx * wc + dlz * ws, ly, wz - dlx * ws + dlz * wc);
        if (wxSign === sideSign || !isFront) {
          drawPoly(ctx, [
            WP(-0.14, 0.0, -0.34), WP(0.14, 0.0, -0.34),
            WP(0.14, 0.36, -0.34), WP(-0.14, 0.36, -0.34)
          ], '#090d16');
          if (wxSign === sideSign) {
            drawPoly(ctx, [
              WP(wxSign * 0.15, 0.0, -0.34), WP(wxSign * 0.15, 0.36, -0.34),
              WP(wxSign * 0.15, 0.36, 0.34), WP(wxSign * 0.15, 0.0, 0.34)
            ], '#0f172a');
            // Rotating rim spoke accent
            const spk = Math.sin(wheelPhase) * 0.12;
            drawPoly(ctx, [
              WP(wxSign * 0.16, 0.18 - 0.06, -0.14 + spk), WP(wxSign * 0.16, 0.18 + 0.06, -0.14 + spk),
              WP(wxSign * 0.16, 0.18 + 0.06, 0.14 + spk), WP(wxSign * 0.16, 0.18 - 0.06, 0.14 + spk)
            ], '#64748b');
          }
        }
      }

      // Side body flank (visible when turning with camera lag)
      if (Math.abs(sideDot) > 0.12) {
        drawPoly(ctx, [
          P(sx, yBase, -hl), P(sx, yBelt, -hl),
          P(sx, yBelt, hl), P(sx, yBase, hl)
        ], '#0369a1');
        drawPoly(ctx, [
          P(sx, yBelt, cabRearZ - 0.15), P(sideSign * cabW, yRoof, cabRearZ + 0.18),
          P(sideSign * cabW, yRoof, cabFrontZ), P(sx, yBelt, cabFrontZ + 0.30)
        ], '#0284c7');
        drawPoly(ctx, [
          P(sx * 0.96, yBelt + 0.06, cabRearZ - 0.05), P(sideSign * cabW * 0.98, yRoof - 0.04, cabRearZ + 0.22),
          P(sideSign * cabW * 0.98, yRoof - 0.04, cabFrontZ - 0.04), P(sx * 0.96, yBelt + 0.06, cabFrontZ + 0.20)
        ], '#0f172a');
      }

      // Side wing mirrors
      for (const mSide of [-1, 1]) {
        drawPoly(ctx, [
          P(mSide * hw, yBelt + 0.02, cabFrontZ + 0.15), P(mSide * (hw + 0.16), yBelt + 0.04, cabFrontZ + 0.10),
          P(mSide * (hw + 0.16), yBelt + 0.13, cabFrontZ + 0.10), P(mSide * hw, yBelt + 0.12, cabFrontZ + 0.15)
        ], '#0284c7');
      }

      // Hood & trunk deck
      drawPoly(ctx, [
        P(-hw, yBelt, cabFrontZ + 0.30), P(hw, yBelt, cabFrontZ + 0.30),
        P(hw, yBelt - 0.08, hl), P(-hw, yBelt - 0.08, hl)
      ], '#38bdf8');
      drawPoly(ctx, [
        P(-hw, yBelt, -hl), P(hw, yBelt, -hl),
        P(hw, yBelt, cabRearZ - 0.15), P(-hw, yBelt, cabRearZ - 0.15)
      ], '#38bdf8');

      // Panoramic roof
      drawPoly(ctx, [
        P(-cabW, yRoof, cabRearZ + 0.18), P(cabW, yRoof, cabRearZ + 0.18),
        P(cabW, yRoof, cabFrontZ), P(-cabW, yRoof, cabFrontZ)
      ], '#0ea5e9');

      // Autonomous Roof LiDAR / Sensor Pod
      drawPoly(ctx, [
        P(-0.24, yRoof, -0.30), P(0.24, yRoof, -0.30),
        P(0.24, yRoof + 0.11, -0.30), P(-0.24, yRoof + 0.11, -0.30)
      ], '#0f172a');
      drawPoly(ctx, [
        P(-0.24, yRoof + 0.11, -0.30), P(0.24, yRoof + 0.11, -0.30),
        P(0.24, yRoof + 0.11, -0.05), P(-0.24, yRoof + 0.11, -0.05)
      ], '#1e293b');
      drawPoly(ctx, [
        P(-0.16, yRoof + 0.04, -0.31), P(0.16, yRoof + 0.04, -0.31),
        P(0.16, yRoof + 0.08, -0.31), P(-0.16, yRoof + 0.08, -0.31)
      ], '#22d3ee');

      // Sloped rear fastback windshield
      drawPoly(ctx, [
        P(-hw * 0.86, yBelt, cabRearZ - 0.15), P(hw * 0.86, yBelt, cabRearZ - 0.15),
        P(cabW, yRoof, cabRearZ + 0.18), P(-cabW, yRoof, cabRearZ + 0.18)
      ], '#38bdf8');
      drawPoly(ctx, [
        P(-hw * 0.72, yBelt + 0.04, cabRearZ - 0.10), P(hw * 0.72, yBelt + 0.04, cabRearZ - 0.10),
        P(cabW * 0.84, yRoof - 0.04, cabRearZ + 0.14), P(-cabW * 0.84, yRoof - 0.04, cabRearZ + 0.14)
      ], '#0b1322');
      drawPoly(ctx, [
        P(-hw * 0.44, yBelt + 0.06, cabRearZ - 0.08), P(-hw * 0.24, yBelt + 0.06, cabRearZ - 0.08),
        P(-cabW * 0.30, yRoof - 0.06, cabRearZ + 0.12), P(-cabW * 0.56, yRoof - 0.06, cabRearZ + 0.12)
      ], 'rgba(186, 230, 253, 0.22)');

      // Rear sculpted fascia with metallic vertical gradient
      const rTopP = P(0, yBelt, -hl), rBotP = P(0, yBase, -hl);
      let fasciaStyle = '#0284c7';
      if (rTopP && rBotP) {
        const fGrad = ctx.createLinearGradient(0, rTopP[1], 0, rBotP[1]);
        fGrad.addColorStop(0, '#38bdf8');
        fGrad.addColorStop(0.32, '#0284c7');
        fGrad.addColorStop(1, '#075985');
        fasciaStyle = fGrad;
      }
      drawPoly(ctx, [
        P(-hw * 0.94, yBase, -hl), P(hw * 0.94, yBase, -hl),
        P(hw, yBelt, -hl), P(-hw, yBelt, -hl)
      ], fasciaStyle);
      drawPoly(ctx, [
        P(-hw * 0.84, yBelt, -hl - 0.04), P(hw * 0.84, yBelt, -hl - 0.04),
        P(hw * 0.84, yBelt + 0.07, -hl - 0.04), P(-hw * 0.84, yBelt + 0.07, -hl - 0.04)
      ], '#0f172a');

      // Rear diffuser + dual chrome exhausts + license plate
      drawPoly(ctx, [
        P(-hw * 0.72, yBase, -hl - 0.01), P(hw * 0.72, yBase, -hl - 0.01),
        P(hw * 0.66, yBase + 0.18, -hl - 0.01), P(-hw * 0.66, yBase + 0.18, -hl - 0.01)
      ], '#0f172a');
      drawPoly(ctx, [
        P(-0.56, yBase + 0.05, -hl - 0.02), P(-0.40, yBase + 0.05, -hl - 0.02),
        P(-0.40, yBase + 0.13, -hl - 0.02), P(-0.56, yBase + 0.13, -hl - 0.02)
      ], '#cbd5e1');
      drawPoly(ctx, [
        P(0.40, yBase + 0.05, -hl - 0.02), P(0.56, yBase + 0.05, -hl - 0.02),
        P(0.56, yBase + 0.13, -hl - 0.02), P(0.40, yBase + 0.13, -hl - 0.02)
      ], '#cbd5e1');
      drawPoly(ctx, [
        P(-0.22, yBase + 0.24, -hl - 0.02), P(0.22, yBase + 0.24, -hl - 0.02),
        P(0.22, yBase + 0.37, -hl - 0.02), P(-0.22, yBase + 0.37, -hl - 0.02)
      ], '#e2e8f0');

      // Wraparound LED Taillights + Full-Width Lightbar (lit at night & flares on brake)
      const tailLit = braking || wp.hl > 0.4;
      const tailCol = braking ? '#ff2a2a' : (wp.hl > 0.4 ? '#ef4444' : '#991b1b');
      drawPoly(ctx, [
        P(-hw * 0.94, yBelt - 0.20, -hl - 0.02), P(-hw * 0.50, yBelt - 0.20, -hl - 0.02),
        P(-hw * 0.50, yBelt - 0.08, -hl - 0.02), P(-hw * 0.94, yBelt - 0.08, -hl - 0.02)
      ], tailCol);
      drawPoly(ctx, [
        P(hw * 0.50, yBelt - 0.20, -hl - 0.02), P(hw * 0.94, yBelt - 0.20, -hl - 0.02),
        P(hw * 0.94, yBelt - 0.08, -hl - 0.02), P(hw * 0.50, yBelt - 0.08, -hl - 0.02)
      ], tailCol);
      drawPoly(ctx, [
        P(-hw * 0.50, yBelt - 0.16, -hl - 0.02), P(hw * 0.50, yBelt - 0.16, -hl - 0.02),
        P(hw * 0.50, yBelt - 0.11, -hl - 0.02), P(-hw * 0.50, yBelt - 0.11, -hl - 0.02)
      ], braking ? '#ff6b6b' : (wp.hl > 0.4 ? 'rgba(248, 113, 113, 0.85)' : 'rgba(239, 68, 68, 0.55)'));
      if (tailLit) {
        const bL = P(-hw * 0.72, yBelt - 0.14, -hl - 0.03);
        const bR = P(hw * 0.72, yBelt - 0.14, -hl - 0.03);
        if (bL && bR) {
          ctx.fillStyle = braking ? 'rgba(255, 42, 42, 0.30)' : 'rgba(239, 68, 68, 0.16)';
          ctx.beginPath();
          ctx.arc(bL[0], bL[1], braking ? 20 : 12, 0, Math.PI * 2);
          ctx.arc(bR[0], bR[1], braking ? 20 : 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function drawDisplayObstacle3D(ctx, proj, o, colFn, simTimeS, camX, camZ, u0, v0, x1, y1, pw, ph) {
      const ox = o.x, oz = o.z, yaw = o.yaw || 0;
      const sy = Math.sin(yaw), cy = Math.cos(yaw);
      const P = (lx, ly, lz) => proj(ox + lx * cy + lz * sy, ly, oz - lx * sy + lz * cy);

      if (o.kind === 'cone') {
        // Rubber square base + shaded 3D cone + reflective collar
        drawPoly(ctx, [
          P(-0.42, 0, -0.42), P(0.42, 0, -0.42), P(0.42, 0.06, -0.42), P(-0.42, 0.06, -0.42)
        ], colFn([24, 28, 36]));
        ctx.fillStyle = colFn([255, 115, 0]);
        ctx.beginPath(); ctx.moveTo(u0, y1); ctx.lineTo(x1 + pw * 0.08, v0); ctx.lineTo(x1 + pw * 0.92, v0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = colFn([205, 82, 0]);
        ctx.beginPath(); ctx.moveTo(u0, y1); ctx.lineTo(u0 + pw * 0.06, v0); ctx.lineTo(x1 + pw * 0.92, v0); ctx.closePath(); ctx.fill();
        if (ph > 10) {
          ctx.fillStyle = colFn([248, 250, 252]);
          ctx.beginPath();
          ctx.moveTo(u0 - pw * 0.16, y1 + ph * 0.36); ctx.lineTo(u0 + pw * 0.16, y1 + ph * 0.36);
          ctx.lineTo(u0 + pw * 0.25, y1 + ph * 0.56); ctx.lineTo(u0 - pw * 0.25, y1 + ph * 0.56);
          ctx.closePath(); ctx.fill();
        }
        return null;
      }

      if (o.kind === 'barrier') {
        const hw = 0.96, hd = 0.24, h = 0.95;
        // Side face if visible
        const sideDot = (camX - ox) * cy - (camZ - oz) * sy;
        const sx = (sideDot >= 0 ? 1 : -1) * hw;
        drawPoly(ctx, [
          P(sx, 0, -hd), P(sx, h, -hd), P(sx, h, hd), P(sx, 0, hd)
        ], colFn([170, 40, 34]));
        // Top cap
        drawPoly(ctx, [
          P(-hw * 0.9, h, -hd), P(hw * 0.9, h, -hd), P(hw * 0.9, h, hd), P(-hw * 0.9, h, hd)
        ], colFn([220, 62, 52]));
        // Front/rear main face + white chevron band
        drawPoly(ctx, [
          P(-hw, 0, -hd), P(hw, 0, -hd), P(hw * 0.92, h, -hd), P(-hw * 0.92, h, -hd)
        ], colFn([225, 52, 44]));
        drawPoly(ctx, [
          P(-hw * 0.96, h * 0.34, -hd - 0.01), P(hw * 0.96, h * 0.34, -hd - 0.01),
          P(hw * 0.94, h * 0.66, -hd - 0.01), P(-hw * 0.94, h * 0.66, -hd - 0.01)
        ], colFn([244, 246, 250]));
        return null;
      }

      if (o.kind === 'barrel') {
        // Cylindrical shaded safety drum + lid + reflective band
        const grad = ctx.createLinearGradient(x1, 0, x1 + pw, 0);
        grad.addColorStop(0, colFn([185, 145, 12]));
        grad.addColorStop(0.35, colFn([252, 212, 28]));
        grad.addColorStop(0.75, colFn([225, 175, 18]));
        grad.addColorStop(1, colFn([145, 110, 10]));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x1, y1 + ph * 0.06, pw, ph * 0.94, Math.max(2, pw * 0.14));
        ctx.fill();
        ctx.fillStyle = colFn([28, 32, 40]);
        ctx.fillRect(x1, y1 + ph * 0.44, pw, ph * 0.16);
        ctx.fillStyle = colFn([248, 250, 252]);
        ctx.fillRect(x1 + pw * 0.06, y1 + ph * 0.24, pw * 0.88, Math.max(1.5, ph * 0.09));
        ctx.fillStyle = colFn([210, 165, 20]);
        ctx.beginPath();
        ctx.ellipse(u0, y1 + ph * 0.07, pw * 0.48, Math.max(2, ph * 0.09), 0, 0, Math.PI * 2);
        ctx.fill();
        return null;
      }

      if (o.kind === 'crossing_agent') {
        // Articulated crossing agent with animated stride synced to oscillation
        const stride = Math.sin(o.omega * simTimeS * 4.0 + o.phase) * 0.18;
        const legW = Math.max(2, pw * 0.22), legH = ph * 0.36;
        // Legs
        ctx.fillStyle = colFn([30, 41, 59]);
        ctx.fillRect(u0 - pw * 0.26, v0 - legH + stride * ph * 0.15, legW, legH);
        ctx.fillRect(u0 + pw * 0.04, v0 - legH - stride * ph * 0.15, legW, legH);
        // High-vis torso vest
        ctx.fillStyle = colFn([250, 204, 21]);
        ctx.beginPath();
        ctx.roundRect(x1 + pw * 0.12, y1 + ph * 0.28, pw * 0.76, ph * 0.40, Math.max(2, pw * 0.12));
        ctx.fill();
        // Reflective cross-stripe
        ctx.fillStyle = colFn([248, 250, 252]);
        ctx.fillRect(x1 + pw * 0.14, y1 + ph * 0.46, pw * 0.72, Math.max(1.5, ph * 0.08));
        // Head / safety helmet
        ctx.fillStyle = 'rgb(255, 130, 35)';
        ctx.beginPath();
        ctx.arc(u0, y1 + ph * 0.16, Math.max(2.5, pw * 0.25), 0, Math.PI * 2);
        ctx.fill();
        return null;
      }
      return null;
    }

    function drawDisplayCockpit(ctx, W, H, lastSteer, lastBrk, sim, autoMode) {
      // Subtle windshield sunstrip tint in Cockpit mode
      const sunGrad = ctx.createLinearGradient(0, 0, 0, H * 0.10);
      sunGrad.addColorStop(0, 'rgba(2, 6, 12, 0.42)');
      sunGrad.addColorStop(1, 'rgba(2, 6, 12, 0.0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(-20, 0, W + 40, H * 0.10);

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

      // Center infotainment mini-screen (live MTP trajectory + TTC indicator)
      if (W > 420) {
        const infX = W * 0.5 + 98, infY = dashY + 8, infW = 78, infH = 42;
        ctx.fillStyle = '#090d16';
        ctx.beginPath(); ctx.roundRect(infX, infY, infW, infH, 6); ctx.fill();
        ctx.strokeStyle = lastTtc < 1.8 ? 'rgba(239, 68, 68, 0.65)' : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Live mini MTP curve
        ctx.strokeStyle = lastTtc < 1.8 ? '#ef4444' : '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(infX + infW * 0.42, infY + infH - 5);
        if (lastOut) {
          let bestM = 0;
          if (lastOut.modeProbs[1] > lastOut.modeProbs[bestM]) bestM = 1;
          if (lastOut.modeProbs[2] > lastOut.modeProbs[bestM]) bestM = 2;
          for (let k = 0; k < 6; k++) {
            const wx = lastOut.wpModes[bestM * 12 + k * 2];
            const wz = lastOut.wpModes[bestM * 12 + k * 2 + 1];
            const px = infX + infW * 0.42 + Math.max(-24, Math.min(24, wx * 2.4));
            const py = infY + infH - 5 - Math.max(0, Math.min(30, wz * 1.1));
            ctx.lineTo(px, py);
          }
        } else {
          ctx.quadraticCurveTo(infX + 38, infY + 18, infX + 54, infY + 10);
        }
        ctx.stroke();

        // Mini TTC readout
        ctx.fillStyle = lastTtc < 1.8 ? '#fca5a5' : (lastTtc < 3.2 ? '#fcd34d' : '#94a3b8');
        ctx.font = '700 8px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(lastTtc === Infinity ? 'TTC ∞' : `${lastTtc.toFixed(1)}s`, infX + infW - 5, infY + 12);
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
      const fovScale = isDisplay ? (1.0 - Math.min(0.075, Math.max(0, sim.speed - 7.0) * 0.0045)) : 1.0;
      const fx = W * 0.68 * fovScale, fy = fx, cx = W * 0.5, cy = H * 0.42;
      if (isDisplay && isChase && !paused) {
        camDisplayYaw = wrapAngle(camDisplayYaw + wrapAngle(sim.yaw - camDisplayYaw) * 0.16);
      } else if (isDisplay && !isChase) {
        camDisplayYaw = sim.yaw;
      }
      const viewYaw = (isDisplay && isChase) ? camDisplayYaw : sim.yaw;
      const sy = Math.sin(sim.yaw), cyaw = Math.cos(sim.yaw);
      const vsy = Math.sin(viewYaw), vcy = Math.cos(viewYaw);
      const sp = Math.sin(pitch), cp = Math.cos(pitch);
      const camX = sim.x - vsy * camBack, camZ = sim.z - vcy * camBack;

      function proj(wx, wy, wz) {
        const dx = wx - camX, dy = wy - camH, dz = wz - camZ;
        const xc = dx * vcy - dz * vsy;
        const zc = dx * vsy + dz * vcy;
        const yp = dy * cp + zc * sp;
        const zp = -dy * sp + zc * cp;
        if (zp < 0.6) return null;
        return [cx + fx * (xc / zp), cy - fy * (yp / zp), zp, xc, zc];
      }

      const tr = sim.tr;
      const st = sampleTrack(tr, sim.x, sim.z);
      const halfW = tr.width * 0.5;
      const stepM = isDisplay ? 1.6 : 2.8;
      const sStart = isChase ? (isDisplay ? -3 : -2) : 1;
      const kMax = isDisplay ? 68 : 24;
      const samples = [];
      for (let k = sStart; k < kMax; k++) samples.push(st.along + k * stepM);

      function fogBlend(col, z) {
        const amb = wp.amb + (wp.hl > 0 ? wp.hl / (1.0 + 0.0045 * z * z) * 0.65 : 0);
        const t = Math.exp(-wp.beta * z);
        const r = Math.min(255, Math.max(0, Math.round(t * col[0] * amb + (1 - t) * wp.fog[0])));
        const g = Math.min(255, Math.max(0, Math.round(t * col[1] * amb + (1 - t) * wp.fog[1])));
        const b = Math.min(255, Math.max(0, Math.round(t * col[2] * amb + (1 - t) * wp.fog[2])));
        return `rgb(${r},${g},${b})`;
      }

      function fillProjQuad(p0, p1, p2, p3, style) {
        if (!p0 || !p1 || !p2 || !p3) return;
        ctx.fillStyle = style;
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.closePath();
        ctx.fill();
      }

      for (let k = samples.length - 1; k > 0; k--) {
        const s0 = samples[k - 1], s1 = samples[k];
        const [l0x, l0z, idx0] = pointAtS(tr, s0, -halfW), [r0x, r0z] = pointAtS(tr, s0, halfW);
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
          const ps0l = proj(sl0x, 0.06, sl0z), ps0r = proj(sr0x, 0.06, sr0z);
          const ps1l = proj(sl1x, 0.06, sl1z), ps1r = proj(sr1x, 0.06, sr1z);
          const swCol = (Math.floor(s0Mod / 4.0) % 2 === 0) ? [82, 90, 100] : [76, 84, 94];
          const swStyle = fogBlend(swCol, zAvg);
          fillProjQuad(ps0l, p0l, p1l, ps1l, swStyle);
          fillProjQuad(p0r, ps0r, ps1r, p1r, swStyle);
        }

        const roadRGB = wp.road;
        ctx.fillStyle = applyPostFX ? fogBlend(roadRGB, zAvg) : rgbStr(roadRGB);
        ctx.beginPath();
        ctx.moveTo(p0l[0], p0l[1]); ctx.lineTo(p0r[0], p0r[1]);
        ctx.lineTo(p1r[0], p1r[1]); ctx.lineTo(p1l[0], p1l[1]);
        ctx.closePath(); ctx.fill();

        if (isDisplay) {
          // Subtle asphalt tire-wear tracks in both traffic lanes
          if (zAvg < 62) {
            const wearCol = fogBlend(shadeRGB(roadRGB, 0.87), zAvg);
            for (const laneOff of [-halfW * 0.45, halfW * 0.45]) {
              const [w0lx, w0lz] = pointAtS(tr, s0, laneOff - 0.55), [w0rx, w0rz] = pointAtS(tr, s0, laneOff + 0.55);
              const [w1lx, w1lz] = pointAtS(tr, s1, laneOff - 0.55), [w1rx, w1rz] = pointAtS(tr, s1, laneOff + 0.55);
              fillProjQuad(
                proj(w0lx, 0.005, w0lz), proj(w0rx, 0.005, w0rz),
                proj(w1rx, 0.005, w1rz), proj(w1lx, 0.005, w1lz),
                wearCol
              );
            }
          }

          // 3D Raised Curbs (top face + inner bevel)
          const curbRGB = (Math.floor(s0Mod / 4.0) % 2 === 0) ? [225, 62, 54] : [238, 240, 244];
          const curbTopCol = applyPostFX ? fogBlend(curbRGB, zAvg) : rgbStr(curbRGB);
          const curbSideCol = applyPostFX ? fogBlend(shadeRGB(curbRGB, 0.58), zAvg) : rgbStr(shadeRGB(curbRGB, 0.58));
          const cOut = halfW + 0.42;
          const [cl0x, cl0z] = pointAtS(tr, s0, -cOut), [cr0x, cr0z] = pointAtS(tr, s0, cOut);
          const [cl1x, cl1z] = pointAtS(tr, s1, -cOut), [cr1x, cr1z] = pointAtS(tr, s1, cOut);
          const p0li = proj(l0x, 0.07, l0z), p1li = proj(l1x, 0.07, l1z);
          const p0ri = proj(r0x, 0.07, r0z), p1ri = proj(r1x, 0.07, r1z);
          const p0lo = proj(cl0x, 0.09, cl0z), p1lo = proj(cl1x, 0.09, cl1z);
          const p0ro = proj(cr0x, 0.09, cr0z), p1ro = proj(cr1x, 0.09, cr1z);
          fillProjQuad(p0l, p0li, p1li, p1l, curbSideCol);
          fillProjQuad(p0lo, p0li, p1li, p1lo, curbTopCol);
          fillProjQuad(p0ri, p0r, p1r, p1ri, curbSideCol);
          fillProjQuad(p0ri, p0ro, p1ro, p1ri, curbTopCol);

          // Perspective-correct Solid Edge Lines at physical offroad boundary (±4.65m)
          if (zAvg < 95) {
            const edgeCol = fogBlend([228, 234, 240], zAvg);
            for (const eLat of [-4.65, 4.65]) {
              const [e0lx, e0lz] = pointAtS(tr, s0, eLat - 0.07), [e0rx, e0rz] = pointAtS(tr, s0, eLat + 0.07);
              const [e1lx, e1lz] = pointAtS(tr, s1, eLat - 0.07), [e1rx, e1rz] = pointAtS(tr, s1, eLat + 0.07);
              fillProjQuad(
                proj(e0lx, 0.01, e0lz), proj(e0rx, 0.01, e0rz),
                proj(e1rx, 0.01, e1rz), proj(e1lx, 0.01, e1lz),
                edgeCol
              );
            }
          }

          // Start / Finish Checkered Line near s = 0
          if (s0Mod < 1.5 && zAvg < 80) {
            const nChecks = 10;
            const segW = (halfW * 2) / nChecks;
            for (let c = 0; c < nChecks; c++) {
              const latA = -halfW + c * segW, latB = latA + segW;
              const isWhite = (c % 2 === 0);
              const chkCol = fogBlend(isWhite ? [242, 245, 250] : [20, 24, 32], zAvg);
              const [q0lx, q0lz] = pointAtS(tr, s0, latA), [q0rx, q0rz] = pointAtS(tr, s0, latB);
              const [q1lx, q1lz] = pointAtS(tr, s1, latA), [q1rx, q1rz] = pointAtS(tr, s1, latB);
              fillProjQuad(
                proj(q0lx, 0.014, q0lz), proj(q0rx, 0.014, q0rz),
                proj(q1rx, 0.014, q1rz), proj(q1lx, 0.014, q1lz),
                chkCol
              );
            }
          }

          // Crossing-agent hazard crosswalk stripes
          if (zAvg < 65) {
            for (const ca of tr.dynAgents) {
              if (ca.kind !== 'crossing_agent') continue;
              const dCross = Math.abs(((s0Mod - ca.s0 + tr.totalLen * 0.5) % tr.totalLen + tr.totalLen) % tr.totalLen - tr.totalLen * 0.5);
              if (dCross < 1.2) {
                const zCol = fogBlend([245, 200, 45], zAvg);
                for (let zLat = -3.4; zLat <= 3.0; zLat += 1.25) {
                  const [z0lx, z0lz] = pointAtS(tr, s0, zLat), [z0rx, z0rz] = pointAtS(tr, s0, zLat + 0.55);
                  const [z1lx, z1lz] = pointAtS(tr, s1, zLat), [z1rx, z1rz] = pointAtS(tr, s1, zLat + 0.55);
                  fillProjQuad(
                    proj(z0lx, 0.012, z0lz), proj(z0rx, 0.012, z0rz),
                    proj(z1rx, 0.012, z1rz), proj(z1lx, 0.012, z1lz),
                    zCol
                  );
                }
                break;
              }
            }
          }

          // Perspective-correct Proving-Ground Center Reference Line (dashed, matches ego 0.0m centerline target)
          if (zAvg < 95 && (s0Mod % 6.0) < 3.0) {
            const ctrCol = fogBlend([215, 228, 238], zAvg);
            const [c0lx, c0lz] = pointAtS(tr, s0, -0.075), [c0rx, c0rz] = pointAtS(tr, s0, 0.075);
            const [c1lx, c1lz] = pointAtS(tr, s1, -0.075), [c1rx, c1rz] = pointAtS(tr, s1, 0.075);
            fillProjQuad(
              proj(c0lx, 0.012, c0lz), proj(c0rx, 0.012, c0rz),
              proj(c1rx, 0.012, c1rz), proj(c1lx, 0.012, c1lz),
              ctrCol
            );
          }
        } else {
          // Exact 96x54 neural sensor curbs & center line
          const curbRGB = (Math.floor(s0Mod / 4.0) % 2 === 0) ? [220, 65, 55] : [235, 235, 235];
          ctx.strokeStyle = applyPostFX ? fogBlend(curbRGB, zAvg) : rgbStr(curbRGB);
          ctx.lineWidth = Math.max(1, W / 64);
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
        }

        // Display-only roadside details: reflector posts, streetlights & trees
        if (isDisplay) {
          const segIdx = Math.floor(s0Mod / stepM);
          if (segIdx % 8 === 0) {
            for (const side of [-1, 1]) {
              const [px, pz] = pointAtS(tr, s0, side * (halfW + 1.15));
              const pb = proj(px, 0, pz), pt = proj(px, 0.95, pz);
              if (pb && pt && pb[2] < 75) {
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
          if (segIdx % 12 === 0) {
            for (const side of [-1, 1]) {
              const [lx, lz] = pointAtS(tr, s0, side * (halfW + 1.75));
              const [ax, az] = pointAtS(tr, s0, side * (halfW + 0.55));
              const pb = proj(lx, 0, lz), pt = proj(lx, 4.6, lz), pa = proj(ax, 4.45, az);
              if (pb && pt && pa && pb[2] < 85) {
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
                  ctx.drawImage(lampGlowCvs, pa[0] - glowR, pa[1] - glowR, glowR * 2, glowR * 2);
                }
                ctx.fillStyle = wp.hl > 0.2 ? '#fef08a' : fogBlend([203, 213, 225], pa[2]);
                ctx.beginPath(); ctx.arc(pa[0], pa[1], lampR, 0, Math.PI * 2); ctx.fill();

                // Warm ground light pool under streetlight at night
                if (wp.hl > 0.4 && pa[2] < 65) {
                  const pg = proj(ax, 0.02, az);
                  if (pg) {
                    const poolRx = Math.max(8, fx * 2.4 / pg[2]);
                    const poolRy = Math.max(3, poolRx * 0.34);
                    ctx.fillStyle = 'rgba(253, 224, 140, 0.13)';
                    ctx.beginPath();
                    ctx.ellipse(pg[0], pg[1], poolRx, poolRy, 0, 0, Math.PI * 2);
                    ctx.fill();
                  }
                }
              }
            }
          }

          // Stylized roadside trees alternating sides
          if (segIdx % 10 === 4) {
            const side = (segIdx % 20 === 4) ? -1 : 1;
            const [tx, tz] = pointAtS(tr, s0, side * (halfW + 3.4));
            const tb = proj(tx, 0, tz), tt = proj(tx, 3.8, tz);
            if (tb && tt && tb[2] < 85) {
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

      // Night Headlight Beams on Road Surface (drawn BEFORE cars & AR so beams sit under vehicles)
      if (applyPostFX && wp.hl > 0.4 && isDisplay) {
        ctx.save();
        for (const a of tr.dynAgents) {
          if (a.kind !== 'traffic_car') continue;
          const asy = Math.sin(a.yaw), acy = Math.cos(a.yaw);
          const pN = proj(a.x + 1.9 * asy, 0.03, a.z + 1.9 * acy);
          const pFL = proj(a.x - 1.7 * acy + 14.0 * asy, 0.03, a.z + 1.7 * asy + 14.0 * acy);
          const pFR = proj(a.x + 1.7 * acy + 14.0 * asy, 0.03, a.z - 1.7 * asy + 14.0 * acy);
          if (pN && pFL && pFR && pN[2] < 65) {
            const tGrad = ctx.createLinearGradient(pN[0], pN[1], 0.5 * (pFL[0] + pFR[0]), pFL[1]);
            tGrad.addColorStop(0, 'rgba(255, 248, 220, 0.22)');
            tGrad.addColorStop(1, 'rgba(255, 248, 220, 0.0)');
            ctx.fillStyle = tGrad;
            ctx.beginPath();
            ctx.moveTo(pN[0], pN[1]); ctx.lineTo(pFL[0], pFL[1]); ctx.lineTo(pFR[0], pFR[1]);
            ctx.closePath(); ctx.fill();
          }
        }
        const steerSweep = lastSteer * 1.9;
        const beamOriginZ = isChase ? 1.96 : 1.5;
        for (const side of [-0.72, 0.72]) {
          const pNear = proj(sim.x + side * cyaw + beamOriginZ * sy, 0.04, sim.z - side * sy + beamOriginZ * cyaw);
          const pFarL = proj(sim.x + (side - 2.4 + steerSweep) * cyaw + 32 * sy, 0.04, sim.z - (side - 2.4 + steerSweep) * sy + 32 * cyaw);
          const pFarR = proj(sim.x + (side + 2.4 + steerSweep) * cyaw + 32 * sy, 0.04, sim.z - (side + 2.4 + steerSweep) * sy + 32 * cyaw);
          if (pNear && pFarL && pFarR) {
            const bGrad = ctx.createLinearGradient(pNear[0], pNear[1], 0.5 * (pFarL[0] + pFarR[0]), pFarL[1]);
            bGrad.addColorStop(0, 'rgba(255, 250, 225, 0.34)');
            bGrad.addColorStop(0.55, 'rgba(255, 248, 220, 0.13)');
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
      }

      // Display-only AR Neural BEV Projection + Physical Steer Arc + MTP Waypoints
      if (isDisplay && arOverlay && !blindfold && lastOut) {
        // 1. Project live 24x24 Neural BEV occupancy & future motion cells onto road
        const cellW = 1.0, cellD = 1.5;
        for (let r = 0; r < 24; r++) {
          const z0 = (23 - r) * cellD + 0.12;
          const z1 = z0 + cellD - 0.24;
          if (z1 < 2.2 || z0 > 34.0) continue;
          for (let c = 0; c < 24; c++) {
            const idx = r * 24 + c;
            const pStat = lastOut.bevProbs[576 + idx];
            const pDyn = lastOut.bevProbs[1152 + idx];
            const pF0 = lastOut.bevProbs[1728 + idx];
            const pF1 = lastOut.bevProbs[2304 + idx];
            let cellCol = null, borderCol = null;
            if (pDyn > 0.44) {
              cellCol = `rgba(239, 68, 68, ${Math.min(0.32, pDyn * 0.34).toFixed(2)})`;
              borderCol = 'rgba(248, 113, 113, 0.55)';
            } else if (pStat > 0.44) {
              cellCol = `rgba(245, 158, 11, ${Math.min(0.26, pStat * 0.28).toFixed(2)})`;
              borderCol = 'rgba(251, 191, 36, 0.48)';
            } else if (pF0 > 0.40) {
              cellCol = `rgba(56, 189, 248, ${Math.min(0.22, pF0 * 0.24).toFixed(2)})`;
              borderCol = 'rgba(56, 189, 248, 0.42)';
            } else if (pF1 > 0.40) {
              cellCol = `rgba(250, 204, 21, ${Math.min(0.18, pF1 * 0.20).toFixed(2)})`;
              borderCol = 'rgba(250, 204, 21, 0.36)';
            }
            if (!cellCol) continue;
            const x0 = c * cellW - 12.0 + 0.10, x1 = x0 + cellW - 0.20;
            const q0 = proj(sim.x + x0 * cyaw + z0 * sy, 0.025, sim.z - x0 * sy + z0 * cyaw);
            const q1 = proj(sim.x + x1 * cyaw + z0 * sy, 0.025, sim.z - x1 * sy + z0 * cyaw);
            const q2 = proj(sim.x + x1 * cyaw + z1 * sy, 0.025, sim.z - x1 * sy + z1 * cyaw);
            const q3 = proj(sim.x + x0 * cyaw + z1 * sy, 0.025, sim.z - x0 * sy + z1 * cyaw);
            drawPoly(ctx, [q0, q1, q2, q3], cellCol, borderCol, 1);
          }
        }

        // 2. Physical bicycle-kinematics steering arc comparison
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        let px = sim.x, pz = sim.z, pyaw = sim.yaw;
        const vArc = Math.max(4.0, sim.speed);
        const yrArc = (vArc / 2.6) * Math.tan(0.52 * Math.max(-1, Math.min(1, lastSteer)));
        let arcStarted = false;
        const arcMinStep = isChase ? 1 : 0;
        for (let step = 0; step <= 6; step++) {
          if (step >= arcMinStep) {
            const pArc = proj(px, 0.04, pz);
            if (pArc) {
              if (!arcStarted) { ctx.moveTo(pArc[0], pArc[1]); arcStarted = true; }
              else ctx.lineTo(pArc[0], pArc[1]);
            }
          }
          const my = pyaw + 0.5 * yrArc * 0.20;
          pyaw = wrapAngle(pyaw + yrArc * 0.20);
          px += Math.sin(my) * vArc * 0.20;
          pz += Math.cos(my) * vArc * 0.20;
        }
        ctx.stroke();
        ctx.restore();

        // 2b. Dynamic TTC Braking Safety Corridor when hazard is close
        if (lastTtc < 2.8) {
          const zStart = isChase ? 2.0 : 1.0;
          const zEnd = Math.min(22.0, Math.max(4.5, sim.speed * Math.min(2.2, lastTtc)));
          const isCrit = lastTtc < 1.8;
          const brkFill = isCrit ? 'rgba(239, 68, 68, 0.26)' : 'rgba(245, 158, 11, 0.20)';
          const brkEdge = isCrit ? 'rgba(248, 113, 113, 0.72)' : 'rgba(251, 191, 36, 0.58)';
          drawPoly(ctx, [
            proj(sim.x - 0.85 * cyaw + zStart * sy, 0.03, sim.z + 0.85 * sy + zStart * cyaw),
            proj(sim.x + 0.85 * cyaw + zStart * sy, 0.03, sim.z - 0.85 * sy + zStart * cyaw),
            proj(sim.x + 0.85 * cyaw + zEnd * sy, 0.03, sim.z - 0.85 * sy + zEnd * cyaw),
            proj(sim.x - 0.85 * cyaw + zEnd * sy, 0.03, sim.z + 0.85 * sy + zEnd * cyaw)
          ], brkFill, brkEdge, 1.5);
        }

        // 3. MTP Multi-Modal Predicted Waypoints (emerge ahead of front bumper in Chase)
        let bestM = 0;
        if (lastOut.modeProbs[1] > lastOut.modeProbs[bestM]) bestM = 1;
        if (lastOut.modeProbs[2] > lastOut.modeProbs[bestM]) bestM = 2;

        const wpStartZ = isChase ? 1.98 : 0.0;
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
          }
          ctx.beginPath();
          const pStart = proj(sim.x + wpStartZ * sy, 0.05, sim.z + wpStartZ * cyaw);
          let started = false;
          if (pStart) { ctx.moveTo(pStart[0], pStart[1]); started = true; }
          const pts2d = [];
          for (let k = 0; k < 6; k++) {
            const wx = lastOut.wpModes[m * 12 + k * 2];
            const wz = lastOut.wpModes[m * 12 + k * 2 + 1];
            if (isChase && wz < 1.95) continue;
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
      const obsMaxZ = isDisplay ? 90.0 : 60.0;
      for (const o of tr.staticObs.concat(tr.dynAgents)) {
        const pb = proj(o.x, 0, o.z);
        if (pb && pb[2] <= obsMaxZ) drawList.push([pb[2], o, pb]);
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
        let box3d = null;

        if (isDisplay && o.kind !== 'traffic_car') {
          ctx.fillStyle = 'rgba(2, 6, 12, 0.42)';
          ctx.beginPath();
          ctx.ellipse(u0, v0 + 1, pw * 0.55, Math.max(2, ph * 0.12), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (o.kind === 'traffic_car') {
          if (isDisplay) {
            box3d = drawDisplayTrafficCar(ctx, proj, o, colFn, wp, zd, camX, camZ, sim.yaw);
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
        } else if (isDisplay) {
          drawDisplayObstacle3D(ctx, proj, o, colFn, sim.timeS, camX, camZ, u0, v0, x1, y1, pw, ph);
        } else if (o.kind === 'cone') {
          ctx.fillStyle = colFn([255, 115, 0]);
          ctx.beginPath(); ctx.moveTo(u0, y1); ctx.lineTo(x1, v0); ctx.lineTo(x1 + pw, v0); ctx.closePath(); ctx.fill();
        } else if (o.kind === 'barrier') {
          ctx.fillStyle = colFn([235, 55, 45]); ctx.fillRect(x1, y1, pw, ph);
          ctx.fillStyle = colFn([240, 240, 240]); ctx.fillRect(x1, y1 + ph / 3, pw, ph / 3);
        } else if (o.kind === 'barrel') {
          ctx.fillStyle = colFn([245, 200, 20]); ctx.fillRect(x1, y1, pw, ph);
          ctx.fillStyle = colFn([35, 30, 30]); ctx.fillRect(x1, y1 + ph / 2, pw, ph / 6);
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
            const bx1 = (box3d ? box3d.minX : x1) - pad;
            const by1 = (box3d ? box3d.minY : y1) - pad;
            const bx2 = (box3d ? box3d.maxX : x1 + pw) + pad;
            const by2 = (box3d ? box3d.maxY : v0) + pad;
            const boxW = bx2 - bx1;
            const cl = Math.max(5, Math.min(12, boxW * 0.22));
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
              const cxBox = 0.5 * (bx1 + bx2);
              ctx.fillStyle = 'rgba(5, 8, 15, 0.82)';
              ctx.fillRect(cxBox - tw * 0.5, by1 - 16, tw, 13);
              ctx.fillStyle = boxCol;
              ctx.textAlign = 'center';
              ctx.fillText(lbl, cxBox, by1 - 6);
            }
          }
        }
      }

      // Ego Car in Chase Mode OR Steering Wheel in Cockpit Mode
      if (isChase && applyPostFX) {
        if (isDisplay) {
          drawDisplayEgoCar(ctx, proj, sim, lastSteer, lastThr, lastBrk, wp, camX, camZ);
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
      } else if (viewMode === 'hood' && applyPostFX && isDisplay) {
        // Low-profile sculpted hood edge in display Hood Cam (never affects 96x54 sensor)
        const hoodY = H * 0.925;
        const hGrad = ctx.createLinearGradient(0, hoodY, 0, H + 10);
        hGrad.addColorStop(0, '#38bdf8');
        hGrad.addColorStop(0.28, '#0284c7');
        hGrad.addColorStop(1, '#075985');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.moveTo(W * 0.08, H + 10);
        ctx.quadraticCurveTo(W * 0.28, hoodY, W * 0.5, hoodY - 4);
        ctx.quadraticCurveTo(W * 0.72, hoodY, W * 0.92, H + 10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(W * 0.5, hoodY - 3);
        ctx.lineTo(W * 0.5, H + 8);
        ctx.stroke();
      }

      // Night Headlight Glow for sensor path only (display beams drawn above before cars)
      if (applyPostFX && wp.hl > 0.4 && !isDisplay) {
        const grad = ctx.createRadialGradient(W * 0.5, H * 0.72, 10, W * 0.5, H * 0.62, W * 0.42);
        grad.addColorStop(0, 'rgba(255,248,220,0.22)');
        grad.addColorStop(1, 'rgba(255,248,220,0.0)');
        ctx.fillStyle = grad; ctx.fillRect(0, hy, W, H - hy);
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
      lastSensorRGBA = d;
      const sCtx = DOM.sensorCanvas.getContext('2d');
      sCtx.putImageData(id, 0, 0);
      if (cvAnalysisMode && lastOut && lastOut.saliency) {
        drawSaliencyOverlay(sCtx, lastOut.saliency);
      }
      return chw;
    }

    // Reusable 24x24 & 12x7 offscreen buffers for ultra-fast BEV, FLOW, IPM & Saliency rendering
    const salBufCvs = document.createElement('canvas'); salBufCvs.width = 12; salBufCvs.height = 7;
    const salBufCtx = salBufCvs.getContext('2d');
    const salImgData = salBufCtx.createImageData(12, 7);

    function drawSaliencyOverlay(sCtx, saliency) {
      const sd = salImgData.data;
      for (let i = 0; i < 84; i++) {
        const v = Math.max(0, Math.min(1, saliency[i]));
        // Inferno-like heatmap: purple -> orange -> bright yellow
        const R = Math.round(Math.min(255, v * 420));
        const G = Math.round(Math.max(0, (v - 0.35) * 390));
        const B = Math.round(v < 0.5 ? v * 260 : Math.max(0, (1 - v) * 260));
        const o = i * 4;
        sd[o] = R; sd[o + 1] = G; sd[o + 2] = B;
        sd[o + 3] = Math.round(40 + v * 175);
      }
      salBufCtx.putImageData(salImgData, 0, 0);
      sCtx.save();
      sCtx.imageSmoothingEnabled = true;
      sCtx.globalAlpha = 0.68;
      sCtx.drawImage(salBufCvs, 0, 0, 96, 54);
      sCtx.restore();
    }

    function drawClassicalIpmPanel(fCtx) {
      if (!lastSensorRGBA) return;
      const fd = futImgData.data;
      const W = 96, H = 54;
      const fx = W * 0.68, fy = fx, cx = W * 0.5, cy = H * 0.42;
      const camH = 1.45, pitch = 0.10;
      const sp = Math.sin(pitch), cp = Math.cos(pitch);
      const luma = (u, v) => {
        const iu = Math.max(0, Math.min(W - 1, u | 0));
        const iv = Math.max(0, Math.min(H - 1, v | 0));
        const idx = (iv * W + iu) * 4;
        return 0.299 * lastSensorRGBA[idx] + 0.587 * lastSensorRGBA[idx + 1] + 0.114 * lastSensorRGBA[idx + 2];
      };
      for (let r = 0; r < 24; r++) {
        const zEgo = (1.0 - (r + 0.5) / 24.0) * 36.0;
        for (let c = 0; c < 24; c++) {
          const xEgo = ((c + 0.5) / 24.0) * 24.0 - 12.0;
          const o = (r * 24 + c) * 4;
          if (zEgo < 1.8) {
            fd[o] = 15; fd[o + 1] = 23; fd[o + 2] = 42; fd[o + 3] = 255;
            continue;
          }
          // Inverse Perspective Mapping (y_world = 0 ground plane -> camera pinhole u,v)
          const dy = -camH;
          const yp = dy * cp + zEgo * sp;
          const zp = -dy * sp + zEgo * cp;
          const u = cx + fx * (xEgo / zp);
          const v = cy - fy * (yp / zp);
          if (u < 1 || u >= W - 1 || v < H * 0.42 || v >= H - 1) {
            fd[o] = 15; fd[o + 1] = 23; fd[o + 2] = 42; fd[o + 3] = 255;
            continue;
          }
          const iu = u | 0, iv = v | 0;
          const pIdx = (iv * W + iu) * 4;
          // Sobel Gradient Magnitude (classical edge detector)
          const gx = -luma(iu - 1, iv - 1) + luma(iu + 1, iv - 1) - 2 * luma(iu - 1, iv) + 2 * luma(iu + 1, iv) - luma(iu - 1, iv + 1) + luma(iu + 1, iv + 1);
          const gy = -luma(iu - 1, iv - 1) - 2 * luma(iu, iv - 1) - luma(iu + 1, iv - 1) + luma(iu - 1, iv + 1) + 2 * luma(iu, iv + 1) + luma(iu + 1, iv + 1);
          const edge = Math.min(255, Math.hypot(gx, gy) * 0.65);
          const isEdge = edge > 58;
          fd[o] = isEdge ? 34 : Math.round(lastSensorRGBA[pIdx] * 0.72);
          fd[o + 1] = isEdge ? 211 : Math.round(lastSensorRGBA[pIdx + 1] * 0.72);
          fd[o + 2] = isEdge ? 238 : Math.round(lastSensorRGBA[pIdx + 2] * 0.72);
          fd[o + 3] = 255;
        }
      }
      futBufCtx.putImageData(futImgData, 0, 0);
      fCtx.imageSmoothingEnabled = false;
      fCtx.drawImage(futBufCvs, 0, 0, 144, 144);
      fCtx.fillStyle = '#fff'; fCtx.fillRect(70, 138, 4, 5);
    }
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

      // 2. Live Neural Future Dynamic Flow OR Classical Sobel+IPM Comparison
      const fCtx = DOM.futCanvas.getContext('2d');
      if (cvAnalysisMode) {
        drawClassicalIpmPanel(fCtx);
      } else {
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
      }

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
              // Silent JIT warmup pass so first live frames run at full speed
              brain.step(new Float32Array(3 * 54 * 96), 0.25);
              brain.reset();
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
                depthPred: out.depthPred,
                saliency: out.saliency
              }, [out.ctrl.buffer, out.wpModes.buffer, out.modeProbs.buffer, out.bevProbs.buffer, out.depthPred.buffer, out.saliency.buffer]);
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
              netSteer = d.ctrl[0]; netThr = d.ctrl[1]; netBrk = d.ctrl[2];
              // Convert winning MTP waypoints into world coordinates for 60 Hz Pure-Pursuit tracking
              if (inferSnap && !blindfold) {
                let bestM = 0;
                if (d.modeProbs[1] > d.modeProbs[bestM]) bestM = 1;
                if (d.modeProbs[2] > d.modeProbs[bestM]) bestM = 2;
                const syI = Math.sin(inferSnap.yaw), cyI = Math.cos(inferSnap.yaw);
                const newWps = [];
                for (let k = 0; k < 6; k++) {
                  const wx = d.wpModes[bestM * 12 + k * 2];
                  const wz = d.wpModes[bestM * 12 + k * 2 + 1];
                  newWps.push({
                    x: inferSnap.x + wx * cyI + wz * syI,
                    z: inferSnap.z - wx * syI + wz * cyI
                  });
                }
                worldWps = newWps;
              } else {
                worldWps = [];
              }
              if (d.forceStep) {
                lastSteer = netSteer; lastThr = netThr; lastBrk = netBrk;
                const st = stepPhysics(lastSteer, lastThr, lastBrk, 0.05);
                const yawErr = wrapAngle(sim.yaw - st.tyaw);
                updateHudAndControls(st, yawErr, lastOut, lastMs, true);
              } else {
                const st = sampleTrack(sim.tr, sim.x, sim.z);
                const yawErr = wrapAngle(sim.yaw - st.tyaw);
                updateHudAndControls(st, yawErr, lastOut, lastMs, true);
              }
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
      inferSnap = { x: sim.x, z: sim.z, yaw: sim.yaw };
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
          // 60 FPS non-blocking manual physics & controls
          const dt = Math.min(0.04, Math.max(0.004, rawDt)) * simSpeed;
          stepManualFrame(dt, ts);
        } else {
          // 60 Hz Neural Waypoint Tracker + Safety Shield (silky 60 FPS + zero stale-steer drift)
          const dt = Math.min(0.035, Math.max(0.004, rawDt)) * simSpeed;
          let targetSteer = netSteer;
          if (worldWps.length >= 3 && !blindfold) {
            const lookDist = Math.max(4.0, Math.min(11.0, 3.5 + 0.35 * sim.speed));
            let tgt = worldWps[worldWps.length - 1];
            for (let i = 0; i < worldWps.length; i++) {
              const d = Math.hypot(worldWps[i].x - sim.x, worldWps[i].z - sim.z);
              if (d >= lookDist) { tgt = worldWps[i]; break; }
            }
            const alpha = wrapAngle(Math.atan2(tgt.x - sim.x, tgt.z - sim.z) - sim.yaw);
            const dist = Math.max(3.0, Math.hypot(tgt.x - sim.x, tgt.z - sim.z));
            const delta = Math.atan2(2.0 * 2.6 * Math.sin(alpha), dist);
            const ppSteer = Math.max(-1, Math.min(1, 1.35 * delta / 0.52));
            targetSteer = 0.68 * ppSteer + 0.32 * netSteer;
          }
          // Smooth steering & Safety Shield longitudinal control
          const sAlpha = 1 - Math.exp(-16 * dt);
          lastSteer += (targetSteer - lastSteer) * sAlpha;
          let tgtThr = netThr, tgtBrk = netBrk;
          if (!blindfold && lastTtc < 1.8) {
            tgtThr = 0;
            tgtBrk = Math.max(netBrk, Math.min(1.0, (1.8 - lastTtc) * 0.85));
          } else if (!blindfold && lastTtc < 2.6) {
            tgtThr = Math.min(netThr, 0.25);
          }
          lastThr = tgtThr; lastBrk = tgtBrk;

          const st = stepPhysics(lastSteer, lastThr, lastBrk, dt);
          if (ts - lastBgNeuralTs >= 66) {
            lastBgNeuralTs = ts;
            const yawErr = wrapAngle(sim.yaw - st.tyaw);
            updateHudAndControls(st, yawErr, lastOut, null, false);
          }
          needsRender = true;

          // Async neural planner at max throughput (~5-20 Hz)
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
      camDisplayYaw = sim.yaw;
      sim.speed = 6.0;
      sim.prevS = st.along;
      sim.disengageSteps = 0;
      sim.disengaged = false;
      resetBrain();
      lastOut = null;
      lastSteer = lastThr = lastBrk = 0;
      netSteer = netThr = netBrk = 0;
      worldWps = []; inferSnap = null;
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

    // Quick Defense Scenario Presets
    document.querySelectorAll('.scenario-btn[data-scenario]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sc = btn.dataset.scenario;
        if (sc === 'blindfold_test') {
          toggleBlindfold();
          btn.blur();
          return;
        }
        if (blindfold) toggleBlindfold();
        if (!autoMode) toggleAutoMode();
        if (paused) togglePause();
        if (sc === 'night_gauntlet') {
          DOM.trackSel.value = 'test_gauntlet';
          weatherKey = 'night';
          DOM.weatherSel.value = 'night';
        } else if (sc === 'night_fog') {
          DOM.trackSel.value = 'test_s_ridge';
          weatherKey = 'night_fog';
          DOM.weatherSel.value = 'night_fog';
        }
        resetSim();
        syncHudStatus();
        btn.blur();
      });
    });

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

    DOM.cvModeBtn.onclick = () => {
      cvAnalysisMode = !cvAnalysisMode;
      DOM.cvModeBtn.classList.toggle('active', cvAnalysisMode);
      DOM.cvModeBtn.textContent = cvAnalysisMode ? 'كلاسيكي + انتباه' : 'رؤية كلاسيكية';
      DOM.futTag.textContent = cvAnalysisMode ? 'IPM' : 'FLOW';
      DOM.futCaption.textContent = cvAnalysisMode ? 'رؤية كلاسيكية (Sobel+IPM)' : 'تنبؤ الحركة (t+0.5 / 1.0s)';
      if (lastOut) drawNeuralPanels(lastOut);
      needsRender = true;
      DOM.cvModeBtn.blur();
    };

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
