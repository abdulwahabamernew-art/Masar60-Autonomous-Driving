# Masar60 V7 Ablation Benchmark (Classical CV vs V5.2 vs V7 MobileBEV)

- **Checkpoint:** `checkpoints/v7/masar60_v7_mobilebev.pt`
- **Steps per regime:** `120`

| Regime | Classical Sobel+IPM IoU | V5.2 Stored Road IoU | V7 MobileBEV Road IoU | V7 Sign Acc |
|---|---:|---:|---:|---:|
| **daylight** | 0.056 | 0.897 | 0.917 | 57.5% |
| **night** | 0.066 | 0.870 | 0.896 | 74.2% |
| **night_fog** | 0.061 | 0.724 | 0.897 | 72.5% |
