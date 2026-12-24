"""
1:1 Pixel-Art Blueprint Tracer for Thanh Huyền · Dạ Ngọc (Special Skin).
Cleanly removes the plum card backdrop, snaps every pixel strictly to a pure
hand-curated jade/silver/lavender pixel palette (ZERO raw JPEG pixels),
and exports editable ASCII pixel-art matrices into `tools/thanhhuyen_traced_art.py`.
"""
import math
import os
from collections import deque
import numpy as np
from PIL import Image

REF_PATH = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded\media_1798090658429_75b92e69.jpg"
OUT_PY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "thanhhuyen_traced_art.py")

# Pure hand-curated Thanh Huyền · Dạ Ngọc sprite palette (exact 7 swatches + shades + outline)
TH_CHAR_PALETTE = {
    ".": (0, 0, 0, 0),
    "K": (28, 24, 42, 255),       # Crisp dark slate-plum outline
    "D": (41, 62, 83, 255),       # Swatch #1: Deep teal-navy robe
    "T": (63, 133, 145, 255),     # Swatch #2: Dark jade-teal trim
    "J": (97, 175, 177, 255),     # Swatch #3: Luminous jade-cyan midtone
    "A": (175, 219, 218, 255),    # Swatch #4: Bright pale jade-aqua glow
    "W": (244, 246, 252, 255),    # Pure silver-white hair shine & robe inner
    "S": (241, 227, 226, 255),    # Swatch #5: Warm porcelain skin
    "s": (214, 182, 184, 255),    # Skin shadow / soft cheek
    "p": (232, 152, 168, 255),    # Soft blush / lips
    "H": (195, 182, 208, 255),    # Swatch #6: Silver-lavender hair base
    "h": (175, 154, 195, 255),    # Swatch #7: Amethyst-lavender hair shadow
    "V": (122, 108, 152, 255),    # Deep lavender-slate hair shade
    "C": (132, 236, 222, 255),    # Bright spirit-jade energy glow
    "E": (54, 118, 114, 255),     # Emerald eye iris / dark jade gem
}

TH_PORTRAIT_PALETTE = {
    **TH_CHAR_PALETTE,
    "1": (26, 30, 48, 255),       # Deep night jade backdrop
    "2": (34, 58, 72, 255),       # Mystic dark teal backdrop
    "3": (52, 98, 108, 255),      # Spirit mist mid-teal
    "4": (82, 164, 168, 255),     # Jade dragon mist glow
    "5": (152, 224, 218, 255),    # Bright spirit mist highlight
    "6": (248, 212, 204, 255),    # Warm peach-ivory skin highlight
    "7": (224, 174, 172, 255),    # Cheek shadow / chin tint
    "8": (162, 146, 188, 255),    # Mid lavender hair lock
    "9": (94, 86, 126, 255),      # Deep hair/collar shadow
}

TH_VFX_PALETTE = {
    ".": (0, 0, 0, 0),
    "1": (44, 104, 112, 165),     # Outer mystic dark-teal mist
    "2": (64, 146, 152, 215),     # Deep jade spirit energy
    "3": (98, 194, 190, 240),     # Luminous turquoise-jade
    "4": (156, 234, 224, 250),    # Bright aqua-jade glow
    "5": (214, 252, 246, 255),    # Near-white jade core
    "6": (250, 255, 255, 255),    # Pure crisp white specular core
    "7": (188, 176, 214, 245),    # Silver-lavender halo metallic rim
    "8": (236, 230, 246, 255),    # Bright silver halo sheen
}


def nearest_key(rgb, pal_keys, pal_arr):
    dr = pal_arr[:, 0] - rgb[0]
    dg = pal_arr[:, 1] - rgb[1]
    db = pal_arr[:, 2] - rgb[2]
    dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
    return pal_keys[int(np.argmin(dist))]


def extract_bg_mask(crop_rgb: np.ndarray, bg_thresh: float = 20.0) -> np.ndarray:
    h, w, _ = crop_rgb.shape
    border = np.concatenate([
        crop_rgb[0, :], crop_rgb[-1, :], crop_rgb[:, 0], crop_rgb[:, -1]
    ], axis=0)
    bg = np.median(border, axis=0)
    diff = np.sqrt(np.sum((crop_rgb.astype(float) - bg) ** 2, axis=2))
    is_bg_cand = diff < bg_thresh

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True; q.append((0, x))
        if is_bg_cand[h - 1, x]:
            visited[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0]:
            visited[y, 0] = True; q.append((y, 0))
        if is_bg_cand[y, w - 1]:
            visited[y, w - 1] = True; q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    return ~visited


def clean_grid(grid):
    h = len(grid)
    w = len(grid[0])
    arr = [list(r) for r in grid]
    for y in range(h):
        for x in range(w):
            if arr[y][x] != ".":
                nb = 0
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and arr[ny][nx] != ".":
                        nb += 1
                if nb == 0:
                    arr[y][x] = "."
    return ["".join(r) for r in arr]


def trace_char_sprite(arr: np.ndarray, box, target_h: int = 46):
    x0, y0, x1, y1 = box
    pad = 4
    crop = arr[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
    fg = extract_bg_mask(crop, bg_thresh=19.0)

    # Keep main body + celestial halo (components >= 14 pixels) while discarding tiny stray JPEG noise
    h, w = fg.shape
    comp = np.zeros((h, w), dtype=int)
    cid = 0
    sizes = {}
    for y in range(h):
        for x in range(w):
            if fg[y, x] and comp[y, x] == 0:
                cid += 1
                q = deque([(y, x)])
                comp[y, x] = cid
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and comp[ny, nx] == 0:
                            comp[ny, nx] = cid
                            q.append((ny, nx))
                sizes[cid] = cnt
    if sizes:
        keep_ids = {k for k, v in sizes.items() if v >= 14}
        fg = np.isin(comp, list(keep_ids))

    ys, xs = np.where(fg)
    if len(ys) == 0:
        return ["."]
    fy0, fy1 = int(ys.min()), int(ys.max()) + 1
    fx0, fx1 = int(xs.min()), int(xs.max()) + 1
    fh, fw = fy1 - fy0, fx1 - fx0
    target_w = max(8, int(round(fw * (target_h / fh))))

    pal_keys = [k for k in TH_CHAR_PALETTE.keys() if k != "."]
    pal_arr = np.array([TH_CHAR_PALETTE[k][:3] for k in pal_keys], dtype=float)

    grid = []
    for ty in range(target_h):
        sy0 = fy0 + int(math.floor(ty * fh / target_h))
        sy1 = fy0 + max(sy0 - fy0 + 1, int(math.ceil((ty + 1) * fh / target_h)))
        row_chars = []
        for tx in range(target_w):
            sx0 = fx0 + int(math.floor(tx * fw / target_w))
            sx1 = fx0 + max(sx0 - fx0 + 1, int(math.ceil((tx + 1) * fw / target_w)))
            cell_fg = fg[sy0:sy1, sx0:sx1]
            # Lower threshold (0.28) preserves the delicate 1px glowing celestial halo behind his head!
            if cell_fg.mean() < 0.28:
                row_chars.append(".")
            else:
                cell_rgb = crop[sy0:sy1, sx0:sx1][cell_fg]
                med = np.median(cell_rgb, axis=0)
                row_chars.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row_chars))

    return clean_grid(grid)


def trace_portrait(arr: np.ndarray, out_size: int = 64):
    # Inner portrait frame (square crop inside ornate border)
    x0, y0, x1, y1 = 18, 99, 314, 395
    crop = arr[y0:y1, x0:x1]
    ch, cw, _ = crop.shape
    pal_keys = [k for k in TH_PORTRAIT_PALETTE.keys() if k != "."]
    pal_arr = np.array([TH_PORTRAIT_PALETTE[k][:3] for k in pal_keys], dtype=float)

    grid = []
    for ty in range(out_size):
        sy0 = int(math.floor(ty * ch / out_size))
        sy1 = max(sy0 + 1, int(math.ceil((ty + 1) * ch / out_size)))
        row = []
        for tx in range(out_size):
            sx0 = int(math.floor(tx * cw / out_size))
            sx1 = max(sx0 + 1, int(math.ceil((tx + 1) * cw / out_size)))
            med = np.median(crop[sy0:sy1, sx0:sx1].reshape(-1, 3), axis=0)
            row.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row))
    return grid


def trace_vfx_sprite(arr: np.ndarray, box, target_size: int = 68):
    x0, y0, x1, y1 = box
    pad = 4
    crop = arr[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
    bg = np.array([32.0, 20.0, 42.0])
    diff = np.sqrt(np.sum((crop.astype(float) - bg) ** 2, axis=2))
    fg = diff > 32.0
    ys, xs = np.where(fg)
    if len(ys) == 0:
        return ["."]
    fy0, fy1 = int(ys.min()), int(ys.max()) + 1
    fx0, fx1 = int(xs.min()), int(xs.max()) + 1
    fh, fw = fy1 - fy0, fx1 - fx0
    scale = target_size / max(fh, fw)
    tw = max(8, int(round(fw * scale)))
    th = max(8, int(round(fh * scale)))

    pal_keys = [k for k in TH_VFX_PALETTE.keys() if k != "."]
    pal_arr = np.array([TH_VFX_PALETTE[k][:3] for k in pal_keys], dtype=float)

    grid = []
    for ty in range(th):
        sy0 = fy0 + int(math.floor(ty * fh / th))
        sy1 = fy0 + max(sy0 - fy0 + 1, int(math.ceil((ty + 1) * fh / th)))
        row = []
        for tx in range(tw):
            sx0 = fx0 + int(math.floor(tx * fw / tw))
            sx1 = fx0 + max(sx0 - fx0 + 1, int(math.ceil((tx + 1) * fw / tw)))
            sub_fg = fg[sy0:sy1, sx0:sx1]
            if sub_fg.mean() < 0.30:
                row.append(".")
            else:
                med = np.median(crop[sy0:sy1, sx0:sx1][sub_fg], axis=0)
                row.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row))
    return grid


def main():
    im = Image.open(REF_PATH).convert("RGB")
    arr = np.array(im)

    boxes = {
        # 8-dir standing poses (down, down-right, right, up)
        "stand_down": (595, 48, 653, 154),
        "stand_dr": (717, 46, 773, 153),
        "stand_right": (837, 48, 891, 153),
        "stand_up": (1070, 48, 1134, 152),
        # Idle 4 frames
        "idle_0": (584, 241, 637, 328),
        "idle_1": (665, 241, 721, 328),
        "idle_2": (752, 241, 805, 328),
        "idle_3": (832, 241, 890, 328),
        # Walk side (right-facing) 6 frames
        "walk_r_0": (1050, 245, 1104, 328),
        "walk_r_1": (1132, 245, 1186, 328),
        "walk_r_2": (1212, 245, 1267, 328),
        "walk_r_3": (1291, 245, 1348, 328),
        "walk_r_4": (1369, 245, 1427, 328),
        "walk_r_5": (1450, 245, 1504, 328),
        # Run poses for dynamic cast/dash energy
        "run_r_0": (592, 389, 651, 466),
        "run_r_2": (770, 391, 829, 466),
        # Jump 4 phases (crouch, rise, peak, fall) — note y0=400 skips "Nhảy" label on #0!
        "jump_0": (1094, 400, 1152, 466),
        "jump_1": (1188, 374, 1244, 448),
        "jump_2": (1271, 364, 1328, 440),
        "jump_3": (1355, 374, 1411, 447),
        # Cast / Basic attack 4 dynamic spirit-casting frames
        "cast_0": (548, 532, 617, 610),
        "cast_1": (729, 525, 796, 608),
        "cast_2": (624, 676, 708, 768),
        "cast_3": (792, 673, 891, 768),
    }

    traced_chars = {}
    for name, box in boxes.items():
        th = 40 if name == "jump_0" else 46
        traced_chars[name] = trace_char_sprite(arr, box, target_h=th)

    traced_portrait = trace_portrait(arr, out_size=64)

    vfx_boxes = {
        "jade_lotus_ring": (430, 846, 574, 943),
        "jade_pillars": (611, 831, 724, 956),
        "jade_ribbon": (768, 848, 882, 943),
        "thanh_long": (939, 827, 1091, 952),
        "halo_seal": (1152, 820, 1256, 956),
        "lotus_petals": (1324, 838, 1492, 940),
        "jade_slash": (972, 546, 1018, 610),
    }
    traced_vfx = {name: trace_vfx_sprite(arr, box, target_size=70) for name, box in vfx_boxes.items()}

    lines = [
        '"""',
        '1:1 Traced Editable Pixel-Art Blueprints for Thanh Huyền · Dạ Ngọc.',
        'Pure hand-curated jade/silver/lavender RGBA palette matrices (ZERO raw JPEG pixels).',
        '"""',
        "",
        f"TH_CHAR_PALETTE = {repr(TH_CHAR_PALETTE)}",
        "",
        f"TH_PORTRAIT_PALETTE = {repr(TH_PORTRAIT_PALETTE)}",
        "",
        f"TH_VFX_PALETTE = {repr(TH_VFX_PALETTE)}",
        "",
        "TH_POSES = {",
    ]
    for name, grid in traced_chars.items():
        lines.append(f'    "{name}": [')
        for r in grid:
            lines.append(f'        "{r}",')
        lines.append("    ],")
    lines.append("}")
    lines.append("")
    lines.append("TH_PORTRAIT = [")
    for r in traced_portrait:
        lines.append(f'    "{r}",')
    lines.append("]")
    lines.append("")
    lines.append("TH_VFX = {")
    for name, grid in traced_vfx.items():
        lines.append(f'    "{name}": [')
        for r in grid:
            lines.append(f'        "{r}",')
        lines.append("    ],")
    lines.append("}")
    lines.append("")

    with open(OUT_PY, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Wrote {OUT_PY} cleanly: {len(traced_chars)} poses, 64x64 portrait, {len(traced_vfx)} VFX!")


if __name__ == "__main__":
    main()
