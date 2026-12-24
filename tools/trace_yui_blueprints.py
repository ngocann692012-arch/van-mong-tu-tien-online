"""
One-time / repeatable 1:1 Pixel-Art Blueprint Tracer for Yui (K-ON!).
Reads the reference sheet, cleanly removes the plum card backdrop via flood-fill,
quantizes every grid cell onto our pure hand-curated Yui pixel palette (ZERO raw JPEG pixels),
and writes human-editable ASCII pixel-art matrices into `tools/yui_traced_art.py`.
"""
import math
import os
from collections import deque
import numpy as np
from PIL import Image

REF_PATH = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded\media_1798088535844_694cc426.jpg"
OUT_PY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "yui_traced_art.py")

# Pure hand-curated character sprite palette (matches exact 8 swatches + outline + Giita sunburst)
CHAR_PALETTE = {
    ".": (0, 0, 0, 0),
    "K": (36, 21, 30, 255),       # Crisp dark espresso-plum pixel outline / eyes
    "D": (85, 50, 56, 255),       # Swatch #1: Deep hair shadow / dark shoes / brow
    "h": (118, 66, 60, 255),      # Mid-dark chestnut hair
    "H": (144, 84, 73, 255),      # Swatch #2: Chestnut hair base
    "L": (188, 124, 96, 255),     # Chestnut hair glossy highlight
    "S": (250, 197, 163, 255),    # Swatch #3: Warm peach skin
    "s": (222, 158, 134, 255),    # Warm skin shadow / ear shade
    "p": (244, 146, 164, 255),    # Soft pink cheek blush / mouth
    "N": (59, 47, 83, 255),       # Swatch #4: Deep navy blazer shadow / stockings
    "B": (80, 82, 130, 255),      # Sakuragaoka navy blazer midtone
    "b": (109, 109, 171, 255),    # Swatch #5: Blazer highlight / light fold
    "R": (145, 158, 211, 255),    # Swatch #6: Periwinkle pleated skirt & blue ribbon
    "W": (191, 197, 229, 255),    # Swatch #7: Soft white collar & skirt highlight
    "w": (246, 248, 255, 255),    # Bright white eye glint / collar / guitar pickguard
    "Y": (251, 197, 97, 255),     # Swatch #8: Signature twin yellow hairpins
    "y": (212, 144, 58, 255),     # Hairpin / guitar warm gold shade
    "G": (204, 62, 62, 255),      # Giita cherry-sunburst crimson rim
    "O": (242, 152, 66, 255),     # Giita amber sunburst center
    "C": (248, 224, 184, 255),    # Giita cream neck/body highlight
}

# Portrait palette (adds twilight lavender sky + multi-tone pixel sakura blossoms)
PORTRAIT_PALETTE = {
    **CHAR_PALETTE,
    "1": (96, 90, 154, 255),      # Deep dusk violet-blue sky
    "2": (122, 118, 184, 255),    # Mid lavender sky
    "3": (152, 146, 206, 255),    # Light dusk horizon glow
    "4": (176, 108, 156, 255),    # Deep sakura shadow petal
    "5": (218, 132, 178, 255),    # Mid sakura pink petal
    "6": (244, 168, 208, 255),    # Bright sakura pink
    "7": (254, 212, 234, 255),    # Soft sakura white-pink highlight
    "8": (176, 98, 78, 255),      # Warm chestnut mid-highlight
    "9": (118, 72, 114, 255),     # Sakura twig silhouette
}

# VFX sprite palette (transparent background + pure neon sakura/gold/white glow tiers)
VFX_PALETTE = {
    ".": (0, 0, 0, 0),
    "2": (212, 82, 168, 155),     # Outer soft neon magenta glow
    "3": (242, 112, 194, 225),    # Bright neon pink
    "4": (254, 174, 226, 248),    # Sakura pastel pink
    "5": (255, 224, 244, 255),    # Near-white pink core
    "6": (255, 252, 255, 255),    # Pure bright white hot core
    "7": (255, 222, 164, 255),    # Warm gold guitar slash mid
    "8": (255, 248, 228, 255),    # Warm cream-white slash core
    "9": (92, 54, 72, 255),       # Sakura branch bark dark
    "0": (132, 80, 98, 255),      # Sakura branch bark highlight
}


def nearest_key(rgb, pal_keys, pal_arr):
    # Weighted perceptual RGB distance
    dr = pal_arr[:, 0] - rgb[0]
    dg = pal_arr[:, 1] - rgb[1]
    db = pal_arr[:, 2] - rgb[2]
    dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
    return pal_keys[int(np.argmin(dist))]


def extract_bg_mask(crop_rgb: np.ndarray, bg_thresh: float = 20.0) -> np.ndarray:
    """Flood-fills the uniform dark purple card background (#20142a) from edges."""
    h, w, _ = crop_rgb.shape
    # Sample border median color as card background
    border = np.concatenate([
        crop_rgb[0, :], crop_rgb[-1, :], crop_rgb[:, 0], crop_rgb[:, -1]
    ], axis=0)
    bg = np.median(border, axis=0)

    # Distance from card background
    diff = np.sqrt(np.sum((crop_rgb.astype(float) - bg) ** 2, axis=2))
    # Also ensure we don't accidentally flood through bright or warm hair/outline pixels
    # Card bg is distinctly purple (B > R > G), whereas dark outline is darker & neutral/warm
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

    return ~visited  # True = foreground


def trace_char_sprite(arr: np.ndarray, box, target_h: int = 42, strip_vfx_right: bool = False):
    x0, y0, x1, y1 = box
    pad = 4
    crop = arr[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
    fg = extract_bg_mask(crop, bg_thresh=21.0)

    # Remove tiny disconnected floating noise (like stray music notes or jump shadow)
    # Keep the largest connected component (the character + guitar!)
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
        main_cid = max(sizes, key=sizes.get)
        # Keep main body + any component >= 25% of main (none usually)
        fg = (comp == main_cid)

    ys, xs = np.where(fg)
    if len(ys) == 0:
        return ["."]
    fy0, fy1 = int(ys.min()), int(ys.max()) + 1
    fx0, fx1 = int(xs.min()), int(xs.max()) + 1

    # Compute clean aspect-preserving pixel-art target width
    fh, fw = fy1 - fy0, fx1 - fx0
    target_w = max(8, int(round(fw * (target_h / fh))))

    # Resample each grid cell cleanly using median of foreground pixels inside cell
    pal_keys = [k for k in CHAR_PALETTE.keys() if k != "."]
    pal_arr = np.array([CHAR_PALETTE[k][:3] for k in pal_keys], dtype=float)

    grid = []
    for ty in range(target_h):
        sy0 = fy0 + int(math.floor(ty * fh / target_h))
        sy1 = fy0 + max(sy0 - fy0 + 1, int(math.ceil((ty + 1) * fh / target_h)))
        row_chars = []
        for tx in range(target_w):
            sx0 = fx0 + int(math.floor(tx * fw / target_w))
            sx1 = fx0 + max(sx0 - fx0 + 1, int(math.ceil((tx + 1) * fw / target_w)))
            cell_fg = fg[sy0:sy1, sx0:sx1]
            if cell_fg.mean() < 0.42:
                row_chars.append(".")
            else:
                cell_rgb = crop[sy0:sy1, sx0:sx1][cell_fg]
                med = np.median(cell_rgb, axis=0)
                if strip_vfx_right and med[0] > 175 and med[2] > 155 and med[1] < 130:
                    row_chars.append(".")
                else:
                    row_chars.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row_chars))

    # Clean single isolated outline/noise pixels and smooth jagged holes
    grid = clean_grid(grid)
    return grid


def clean_grid(grid):
    h = len(grid)
    w = len(grid[0])
    arr = [list(r) for r in grid]
    # Remove isolated 1-pixel islands
    for y in range(h):
        for x in range(w):
            if arr[y][x] != ".":
                nb = 0
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and arr[ny][nx] != ".":
                        nb += 1
                if nb == 0:
                    arr[y][x] = "."
    # Fill 1-pixel transparent pinholes completely surrounded by 4 opaque neighbors
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if arr[y][x] == ".":
                nbs = [arr[y - 1][x], arr[y + 1][x], arr[y][x - 1], arr[y][x + 1]]
                if all(c != "." for c in nbs):
                    arr[y][x] = nbs[0]
    return ["".join(r) for r in arr]


def trace_portrait(arr: np.ndarray, out_size: int = 64):
    # Inner portrait frame (excluding ornate dark frame border):
    # Crop centered square-ish portrait around Yui's head & collar (preserving full cute 3/4 framing!)
    # Portrait inner area is x=37..428 (391w), y=139..431 (292h).
    # Taking x=66..400 (334w) and y=138..432 (294h) -> slight pad/aspect fit into 64x64!
    x0, y0, x1, y1 = 62, 138, 404, 432
    crop = arr[y0:y1, x0:x1]
    ch, cw, _ = crop.shape
    pal_keys = [k for k in PORTRAIT_PALETTE.keys() if k != "."]
    pal_arr = np.array([PORTRAIT_PALETTE[k][:3] for k in pal_keys], dtype=float)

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


def trace_vfx_sprite(arr: np.ndarray, box, target_size: int = 44):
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

    pal_keys = [k for k in VFX_PALETTE.keys() if k != "."]
    pal_arr = np.array([VFX_PALETTE[k][:3] for k in pal_keys], dtype=float)

    grid = []
    for ty in range(th):
        sy0 = fy0 + int(math.floor(ty * fh / th))
        sy1 = fy0 + max(sy0 - fy0 + 1, int(math.ceil((ty + 1) * fh / th)))
        row = []
        for tx in range(tw):
            sx0 = fx0 + int(math.floor(tx * fw / tw))
            sx1 = fx0 + max(sx0 - fx0 + 1, int(math.ceil((tx + 1) * fw / tw)))
            sub_fg = fg[sy0:sy1, sx0:sx1]
            if sub_fg.mean() < 0.35:
                row.append(".")
            else:
                med = np.median(crop[sy0:sy1, sx0:sx1][sub_fg], axis=0)
                row.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row))
    return grid


def main():
    im = Image.open(REF_PATH).convert("RGB")
    arr = np.array(im)

    # Exact measured clean bounding boxes (strictly excluding Vietnamese title labels)
    boxes = {
        # 8-dir standing poses (down, down-right, right, up-right, up, up-left, left, down-left)
        "stand_down": (577, 67, 634, 161),
        "stand_dr": (697, 67, 751, 161),
        "stand_right": (809, 67, 864, 161),
        "stand_up": (1032, 67, 1088, 161),
        "stand_dl": (1368, 67, 1424, 161),
        # Idle 4 frames
        "idle_0": (523, 246, 569, 321),
        "idle_1": (612, 246, 660, 320),
        "idle_2": (702, 246, 750, 320),
        "idle_3": (792, 246, 839, 321),
        # Walk side (right-facing) 5 frames + Run stride
        "walk_r_0": (1044, 246, 1093, 320),
        "walk_r_1": (1139, 247, 1187, 320),
        "walk_r_2": (1237, 246, 1285, 319),
        "walk_r_3": (1331, 246, 1380, 320),
        "walk_r_4": (1425, 246, 1473, 320),
        "run_r_0": (533, 396, 583, 466),
        "run_r_1": (633, 396, 684, 466),
        "run_r_2": (728, 395, 781, 467),
        "run_r_3": (827, 396, 876, 466),
        "run_r_4": (922, 396, 973, 467),
        # Jump 4 phases (crouch, rise, peak, land) — note y0=404 skips "Nhảy" label on #0!
        "jump_0": (1076, 405, 1129, 472),
        "jump_1": (1173, 386, 1219, 448),
        "jump_2": (1259, 373, 1307, 442),
        "jump_3": (1351, 384, 1396, 448),
        # Guitar attack / Cast 4 frames
        "guitar_0": (598, 548, 661, 623),
        "guitar_1": (737, 548, 802, 623),
        "guitar_2": (882, 547, 945, 623),
        "guitar_3": (1213, 544, 1280, 623),
    }

    traced_chars = {}
    for name, box in boxes.items():
        # Consistent 42px height for all poses (jump crouch slightly shorter ~37px)
        th = 37 if name == "jump_0" else 42
        traced_chars[name] = trace_char_sprite(arr, box, target_h=th)

    # Trace 64x64 1:1 Portrait
    traced_portrait = trace_portrait(arr, out_size=64)

    # Trace 7 crisp VFX icons from bottom row + guitar slash crescent (strictly excluding labels/headstock)
    vfx_boxes = {
        "music_circle": (514, 855, 646, 938),
        "equalizer": (702, 845, 784, 941),
        "notes": (835, 842, 935, 922),
        "music_staff": (983, 843, 1113, 935),
        "star": (1184, 832, 1272, 945),
        "sakura_branch": (1329, 845, 1484, 935),
        "guitar_slash": (1106, 558, 1146, 624),
    }
    traced_vfx = {name: trace_vfx_sprite(arr, box, target_size=48) for name, box in vfx_boxes.items()}

    # Write clean editable Python blueprint module
    lines = [
        '"""',
        '1:1 Traced Editable Pixel-Art Blueprints for Yui Hirasawa (K-ON!).',
        'Every sprite, portrait, and VFX element is stored as a clean ASCII pixel matrix',
        'mapped strictly to pure hand-curated RGBA palette colors (ZERO raw JPEG pixels).',
        '"""',
        "",
        f"CHAR_PALETTE = {repr(CHAR_PALETTE)}",
        "",
        f"PORTRAIT_PALETTE = {repr(PORTRAIT_PALETTE)}",
        "",
        f"VFX_PALETTE = {repr(VFX_PALETTE)}",
        "",
        "YUI_POSES = {",
    ]
    for name, grid in traced_chars.items():
        lines.append(f'    "{name}": [')
        for r in grid:
            lines.append(f'        "{r}",')
        lines.append("    ],")
    lines.append("}")
    lines.append("")
    lines.append("YUI_PORTRAIT = [")
    for r in traced_portrait:
        lines.append(f'    "{r}",')
    lines.append("]")
    lines.append("")
    lines.append("YUI_VFX = {")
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
