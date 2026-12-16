"""ONNX Export & Numerical Parity Check for Masar60 V7 MobileBEV."""

from __future__ import annotations

from pathlib import Path
from typing import List
import numpy as np
import torch

from masar60.core import Masar60V7MobileBEV, Masar60V7OnnxWrapper


def export_v7_to_onnx(model: Masar60V7MobileBEV, out_path: str | Path) -> List[float]:
    """Export V7 MobileBEV to ONNX and verify PyTorch vs ONNX Runtime parity."""
    import onnxruntime as ort

    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    model.eval()
    wrapper = Masar60V7OnnxWrapper(model).cpu()
    img = torch.randn(1, 3, model.img_h, model.img_w)
    spd = torch.tensor([[10.0]], dtype=torch.float32)
    h0 = model.init_hidden(1, torch.device("cpu"))

    with torch.no_grad():
        pt_outs = [o.numpy() for o in wrapper(img, spd, h0)]

    export_kwargs = dict(
        input_names=["img", "speed_mps", "h_prev"],
        output_names=["wp_modes", "mode_probs", "bev_probs", "depth_pred", "sign_probs", "target_speed_mps", "h_next"],
        opset_version=17,
        do_constant_folding=True,
    )
    try:
        torch.onnx.export(wrapper, (img, spd, h0), str(out_path), dynamo=False, **export_kwargs)
    except TypeError:
        torch.onnx.export(wrapper, (img, spd, h0), str(out_path), **export_kwargs)

    sess = ort.InferenceSession(str(out_path), providers=["CPUExecutionProvider"])
    ort_outs = sess.run(None, {"img": img.numpy(), "speed_mps": spd.numpy(), "h_prev": h0.numpy()})
    max_diffs = [float(np.max(np.abs(a - b))) for a, b in zip(pt_outs, ort_outs)]
    return max_diffs
