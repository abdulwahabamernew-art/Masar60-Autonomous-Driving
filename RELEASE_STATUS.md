# Release Status

## Masar60 V5.2 Final Defense Release

**Status:** Frozen baseline for the university thesis.

**Role:** Primary system, primary experiments, primary quantitative results.

**Commit history:**

- Initial project import: `b236698`
- Official V6.1 branch documentation: `e0efefb`
- V5.2/V6.1 comparison: `2c8f3e1`
- Thesis outline: `80b901f`
- Defense reproducibility tooling: current commit

## What is frozen

The following are frozen for the defense baseline:

- V5.2 architecture.
- Stored V5.1/V5.2 evaluation reports.
- Held-out regimes and seeds described in `configs/v5.2-final.yaml`.
- WebSim demonstration artifact.
- The interpretation that V5.2 improves selected night metrics but has trade-offs in daylight, depth, and braking.

## What is allowed before the defense

Only low-risk changes are allowed on the defense branch:

- documentation corrections;
- reproducibility scripts;
- visualization and table generation;
- fixes that do not change model weights or reported metrics;
- explicit bug fixes followed by a complete re-evaluation.

Any new training run must be placed on a separate branch and must not replace the baseline without a complete comparison.

## V6.1 status

V6.1 is an official research extension for real-world perception and trajectory prediction. It is future work in the thesis and is not merged into the V5.2 control loop for the defense release.
