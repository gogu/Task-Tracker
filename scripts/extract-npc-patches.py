#!/usr/bin/env python3
"""Extract lightweight feathered local differential patches (blink / micro-expression)
from a base standardized NPC sprite and an edited variant image.

Pipeline:
1. Optional chroma-key removal & aspect/canvas standardization to match base sprite.
2. Sub-pixel/integer translation alignment using static anchor pixels outside the face ROI.
3. ROI-constrained perceptual color difference mask + morphological dilation + Gaussian feathering.
4. Tight bounding-box crop & lossless PNG export + normalized rect JSON output.
5. Optional visual QA composite & animated blink GIF preview.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageFilter


def load_rgba(path: Path) -> Image.Image:
    return Image.open(path).convert("RGBA")


def remove_solid_bg_if_opaque(im: Image.Image) -> Image.Image:
    """If variant image has opaque solid background (white/green), make outer bg transparent
    only for canvas alignment; ROI diff still relies on base alpha."""
    arr = np.array(im)
    h, w, _ = arr.shape
    corners = [arr[0, 0], arr[0, w - 1], arr[h - 1, 0], arr[h - 1, w - 1]]
    if all(int(c[3]) < 16 for c in corners):
        return im

    # Check if corners share a similar solid background color (e.g. white or chroma green)
    bg_rgb = np.median(np.array([c[:3] for c in corners], dtype=np.float32), axis=0)
    rgb = arr[:, :, :3].astype(np.float32)
    dist = np.max(np.abs(rgb - bg_rgb), axis=2)

    # Flood-fill from corners where color is close to corner median
    from collections import deque

    tol = 28.0
    is_bg = dist <= tol
    visited = np.zeros((h, w), dtype=bool)
    is_bg_l = is_bg.tolist()
    vis_l = visited.tolist()
    q: deque[tuple[int, int]] = deque()

    def push(y: int, x: int) -> None:
        if not vis_l[y][x] and is_bg_l[y][x]:
            vis_l[y][x] = True
            q.append((y, x))

    for x in range(w):
        push(0, x)
        push(h - 1, x)
    for y in range(1, h - 1):
        push(y, 0)
        push(y, w - 1)

    while q:
        cy, cx = q.popleft()
        if cx > 0 and not vis_l[cy][cx - 1] and is_bg_l[cy][cx - 1]:
            vis_l[cy][cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not vis_l[cy][cx + 1] and is_bg_l[cy][cx + 1]:
            vis_l[cy][cx + 1] = True
            q.append((cy, cx + 1))
        if cy > 0 and not vis_l[cy - 1][cx] and is_bg_l[cy - 1][cx]:
            vis_l[cy - 1][cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not vis_l[cy + 1][cx] and is_bg_l[cy + 1][cx]:
            vis_l[cy + 1][cx] = True
            q.append((cy + 1, cx))

    visited = np.array(vis_l, dtype=bool)
    out = arr.copy()
    out[visited, 3] = 0
    return Image.fromarray(out, mode="RGBA")


def fit_variant_to_base_canvas(base: Image.Image, variant: Image.Image) -> Image.Image:
    """Match variant dimensions & foreground framing to base sprite."""
    bw, bh = base.size
    variant_clean = remove_solid_bg_if_opaque(variant)

    if variant_clean.size == (bw, bh):
        # Check if foreground bounds already align closely; if so, keep exact scale
        base_a = np.array(base)[:, :, 3] > 24
        var_a = np.array(variant_clean)[:, :, 3] > 24
        bys, bxs = np.where(base_a)
        vys, vxs = np.where(var_a)
        if len(bys) > 0 and len(vys) > 0:
            b_h = int(bys.max() - bys.min() + 1)
            v_h = int(vys.max() - vys.min() + 1)
            if abs(b_h - v_h) <= max(12, int(b_h * 0.025)):
                return variant_clean

    # Otherwise, rescale & align foreground bounding box to match base foreground height & center-x
    base_a = np.array(base)[:, :, 3] > 24
    var_a = np.array(variant_clean)[:, :, 3] > 24
    bys, bxs = np.where(base_a)
    vys, vxs = np.where(var_a)

    if len(bys) == 0 or len(vys) == 0:
        return variant_clean.resize((bw, bh), Image.Resampling.LANCZOS)

    b_xmin, b_xmax = int(bxs.min()), int(bxs.max())
    b_ymin, b_ymax = int(bys.min()), int(bys.max())
    v_xmin, v_xmax = int(vxs.min()), int(vxs.max())
    v_ymin, v_ymax = int(vys.min()), int(vys.max())

    b_h = max(1, b_ymax - b_ymin + 1)
    v_crop = variant_clean.crop((v_xmin, v_ymin, v_xmax + 1, v_ymax + 1))
    scale = b_h / max(1, v_crop.height)
    new_w = max(1, round(v_crop.width * scale))
    new_h = b_h
    resized = v_crop.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (bw, bh), (0, 0, 0, 0))
    b_cx = (b_xmin + b_xmax) / 2.0
    paste_x = round(b_cx - new_w / 2.0)
    paste_y = b_ymin
    canvas.paste(resized, (paste_x, paste_y), resized)
    return canvas


def align_translation(
    base_arr: np.ndarray,
    var_arr: np.ndarray,
    roi: tuple[int, int, int, int],
    max_shift: int = 12,
    head_band_y: tuple[int, int] | None = None,
) -> tuple[np.ndarray, int, int]:
    """Find integer (dx, dy) shift minimizing RGB MAD on opaque head/face anchor pixels
    just outside the ROI so eyes & glasses align tightly."""
    h, w, _ = base_arr.shape
    x0, y0, x1, y1 = roi

    # Anchor band: region around the head (above/beside/below ROI) excluding ROI itself
    if head_band_y is None:
        hy0 = max(0, y0 - 160)
        hy1 = min(h, y1 + 140)
    else:
        hy0, hy1 = head_band_y
    hx0 = max(0, x0 - 140)
    hx1 = min(w, x1 + 140)

    anchor = np.zeros((h, w), dtype=bool)
    anchor[hy0:hy1, hx0:hx1] = True
    anchor[y0:y1, x0:x1] = False
    anchor &= base_arr[:, :, 3] > 200

    # Downsample by 2 for fast coarse search, then refine +-2 at full res
    base_f = base_arr[:, :, :3].astype(np.float32)
    var_f = var_arr[:, :, :3].astype(np.float32)
    var_a = var_arr[:, :, 3] > 200

    def score_shift(dx: int, dy: int, step: int) -> float:
        ys_start = max(hy0, hy0 - dy)
        ys_end = min(hy1, hy1 - dy)
        xs_start = max(hx0, hx0 - dx)
        xs_end = min(hx1, hx1 - dx)
        if ys_end <= ys_start or xs_end <= xs_start:
            return 1e9

        m = anchor[ys_start:ys_end:step, xs_start:xs_end:step] & var_a[
            ys_start + dy : ys_end + dy : step, xs_start + dx : xs_end + dx : step
        ]
        count = int(np.sum(m))
        if count < 100:
            return 1e9
        b_patch = base_f[ys_start:ys_end:step, xs_start:xs_end:step][m]
        v_patch = var_f[ys_start + dy : ys_end + dy : step, xs_start + dx : xs_end + dx : step][m]
        return float(np.mean(np.abs(b_patch - v_patch)))

    best_dx, best_dy, best_score = 0, 0, 1e9
    for dy in range(-max_shift, max_shift + 1, 2):
        for dx in range(-max_shift, max_shift + 1, 2):
            s = score_shift(dx, dy, 2)
            if s < best_score:
                best_score, best_dx, best_dy = s, dx, dy

    c_dx, c_dy = best_dx, best_dy
    for dy in range(max(-max_shift, c_dy - 2), min(max_shift, c_dy + 2) + 1):
        for dx in range(max(-max_shift, c_dx - 2), min(max_shift, c_dx + 2) + 1):
            s = score_shift(dx, dy, 1)
            if s < best_score:
                best_score, best_dx, best_dy = s, dx, dy

    if best_dx == 0 and best_dy == 0:
        return var_arr, 0, 0

    shifted = np.zeros_like(var_arr)
    src_y0 = max(0, best_dy)
    src_y1 = min(h, h + best_dy)
    src_x0 = max(0, best_dx)
    src_x1 = min(w, w + best_dx)
    dst_y0 = max(0, -best_dy)
    dst_y1 = dst_y0 + (src_y1 - src_y0)
    dst_x0 = max(0, -best_dx)
    dst_x1 = dst_x0 + (src_x1 - src_x0)
    shifted[dst_y0:dst_y1, dst_x0:dst_x1] = var_arr[src_y0:src_y1, src_x0:src_x1]
    return shifted, best_dx, best_dy


def extract_patch(
    base_path: Path,
    variant_path: Path,
    out_path: Path,
    roi_norm: tuple[float, float, float, float],
    diff_threshold: float = 18.0,
    dilate_size: int = 9,
    feather_radius: float = 5.5,
    roi_edge_feather: float = 10.0,
    max_shift: int = 12,
    use_full_roi_mask: bool = False,
    preview_dir: Path | None = None,
) -> dict:
    base_im = load_rgba(base_path)
    var_raw = load_rgba(variant_path)
    bw, bh = base_im.size

    var_fitted = fit_variant_to_base_canvas(base_im, var_raw)
    base_arr = np.array(base_im)
    var_arr = np.array(var_fitted)

    x0 = max(0, min(bw - 1, round(roi_norm[0] * bw)))
    y0 = max(0, min(bh - 1, round(roi_norm[1] * bh)))
    x1 = max(x0 + 1, min(bw, round(roi_norm[2] * bw)))
    y1 = max(y0 + 1, min(bh, round(roi_norm[3] * bh)))
    roi = (x0, y0, x1, y1)

    var_aligned, shift_dx, shift_dy = align_translation(base_arr, var_arr, roi, max_shift=max_shift)

    # Compute ROI-bounded soft alpha mask
    roi_h, roi_w = y1 - y0, x1 - x0
    b_roi = base_arr[y0:y1, x0:x1].astype(np.float32)
    v_roi = var_aligned[y0:y1, x0:x1].astype(np.float32)

    # Smooth inner-ROI falloff envelope so patch edges NEVER create a hard rectangle border
    yy = np.arange(roi_h, dtype=np.float32)[:, None]
    xx = np.arange(roi_w, dtype=np.float32)[None, :]
    edge_dist = np.minimum(
        np.minimum(yy, (roi_h - 1) - yy),
        np.minimum(xx, (roi_w - 1) - xx),
    )
    roi_envelope = np.clip(edge_dist / max(1.0, roi_edge_feather), 0.0, 1.0)
    # Smoothstep for buttery transition
    roi_envelope = roi_envelope * roi_envelope * (3.0 - 2.0 * roi_envelope)

    if use_full_roi_mask:
        mask_f = roi_envelope
    else:
        rgb_diff = np.max(np.abs(v_roi[:, :, :3] - b_roi[:, :, :3]), axis=2)
        raw_bin = (rgb_diff >= diff_threshold).astype(np.uint8) * 255
        mask_im = Image.fromarray(raw_bin, mode="L")
        if dilate_size >= 3:
            k = dilate_size if dilate_size % 2 == 1 else dilate_size + 1
            mask_im = mask_im.filter(ImageFilter.MaxFilter(size=k))
        if feather_radius > 0:
            mask_im = mask_im.filter(ImageFilter.GaussianBlur(radius=feather_radius))
        mask_f = (np.array(mask_im, dtype=np.float32) / 255.0) * roi_envelope

    # Respect base & variant foreground opacity
    fg_alpha = np.minimum(b_roi[:, :, 3], v_roi[:, :, 3]) / 255.0
    final_alpha = np.round(np.clip(mask_f * fg_alpha, 0.0, 1.0) * 255.0).astype(np.uint8)

    ys, xs = np.where(final_alpha >= 4)
    if len(ys) == 0:
        raise ValueError(
            f"No significant pixel differences found inside ROI {roi_norm} for {variant_path.name}"
        )

    pad = 2
    cx0 = max(0, int(xs.min()) - pad)
    cy0 = max(0, int(ys.min()) - pad)
    cx1 = min(roi_w, int(xs.max()) + 1 + pad)
    cy1 = min(roi_h, int(ys.max()) + 1 + pad)

    patch_rgba = np.zeros((cy1 - cy0, cx1 - cx0, 4), dtype=np.uint8)
    patch_rgba[:, :, :3] = v_roi[cy0:cy1, cx0:cx1, :3].astype(np.uint8)
    patch_rgba[:, :, 3] = final_alpha[cy0:cy1, cx0:cx1]
    patch_rgba[patch_rgba[:, :, 3] == 0, :3] = 0

    out_path.parent.mkdir(parents=True, exist_ok=True)
    patch_im = Image.fromarray(patch_rgba, mode="RGBA")
    if out_path.suffix.lower() == ".webp":
        patch_im.save(out_path, format="WEBP", quality=94, method=6)
    else:
        patch_im.save(out_path, format="PNG", optimize=True)

    abs_x = x0 + cx0
    abs_y = y0 + cy0
    pw = cx1 - cx0
    ph = cy1 - cy0

    meta = {
        "patchFile": out_path.name,
        "canvasWidth": bw,
        "canvasHeight": bh,
        "pixelRect": {"x": abs_x, "y": abs_y, "w": pw, "h": ph},
        "rect": {
            "x": round(abs_x / bw, 6),
            "y": round(abs_y / bh, 6),
            "w": round(pw / bw, 6),
            "h": round(ph / bh, 6),
        },
        "alignShift": {"dx": shift_dx, "dy": shift_dy},
        "sizeBytes": out_path.stat().st_size,
    }

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        composed = base_im.copy()
        composed.alpha_composite(patch_im, dest=(abs_x, abs_y))
        # Save zoomed face comparison: [Base | Composed | Patch on Checker]
        fx0 = max(0, x0 - 40)
        fy0 = max(0, y0 - 40)
        fx1 = min(bw, x1 + 40)
        fy1 = min(bh, y1 + 40)
        base_crop = base_im.crop((fx0, fy0, fx1, fy1))
        comp_crop = composed.crop((fx0, fy0, fx1, fy1))

        cw, ch = base_crop.size
        sheet = Image.new("RGBA", (cw * 2 + 12, ch), (32, 26, 22, 255))
        sheet.alpha_composite(base_crop, (0, 0))
        sheet.alpha_composite(comp_crop, (cw + 12, 0))
        sheet.save(preview_dir / f"qa-{out_path.stem}.png", format="PNG")

    return meta


def parse_roi(raw: str) -> tuple[float, float, float, float]:
    parts = [float(p.strip()) for p in raw.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("ROI must be 4 comma-separated floats: x0,y0,x1,y1")
    return (parts[0], parts[1], parts[2], parts[3])


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Extract feathered differential NPC face/eye patches."
    )
    parser.add_argument("--base", required=True, type=Path, help="Base standardized sprite PNG")
    parser.add_argument("--variant", required=True, type=Path, help="Edited variant PNG/JPG")
    parser.add_argument("--out", required=True, type=Path, help="Output patch PNG path")
    parser.add_argument(
        "--roi",
        required=True,
        type=parse_roi,
        help="Normalized ROI box x0,y0,x1,y1 (e.g. 0.34,0.18,0.70,0.36)",
    )
    parser.add_argument("--threshold", type=float, default=18.0, help="RGB diff threshold")
    parser.add_argument("--dilate", type=int, default=9, help="Mask dilation kernel size (odd)")
    parser.add_argument("--feather", type=float, default=5.5, help="Gaussian feather radius")
    parser.add_argument("--roi-feather", type=float, default=10.0, help="ROI border feather px")
    parser.add_argument("--max-shift", type=int, default=12, help="Max alignment shift px")
    parser.add_argument(
        "--full-roi",
        action="store_true",
        help="Use entire feathered ROI mask instead of pixel-diff mask",
    )
    parser.add_argument("--preview-dir", type=Path, default=None, help="Directory for QA sheets")
    args = parser.parse_args()

    meta = extract_patch(
        base_path=args.base,
        variant_path=args.variant,
        out_path=args.out,
        roi_norm=args.roi,
        diff_threshold=args.threshold,
        dilate_size=args.dilate,
        feather_radius=args.feather,
        roi_edge_feather=args.roi_feather,
        max_shift=args.max_shift,
        use_full_roi_mask=args.full_roi,
        preview_dir=args.preview_dir,
    )
    print(json.dumps(meta, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
