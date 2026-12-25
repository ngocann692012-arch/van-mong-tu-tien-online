"""
Unified 1:1 Pixel-Art Blueprint Tracer for:
  1. Ultraman (Special Skin + Portrait + 6 VFX) -> tools/ultraman_traced_art.py
  2. Mio Akiyama (Special Skin + Portrait + 6 VFX) -> tools/mio_traced_art.py
  3. 6 Default Skins Remake (Portraits + 3-dir sprites) -> tools/default_skins_traced_art.py
  4. 24 Realm Breakthrough Bosses -> tools/bosses_traced_art.py

Every pixel is cleanly flood-fill-extracted and quantized onto a pure hand-curated pixel palette
(ZERO raw JPEG/PNG pixels copied).
"""
import math
import os
from collections import deque
import numpy as np
from PIL import Image

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded"

REF_ULTRAMAN = os.path.join(UPLOAD_DIR, "media_1798173864667_7f453fa3.jpg")
REF_BOSSES = os.path.join(UPLOAD_DIR, "media_1798174027306_1942f85c.jpg")
REF_DEFAULTS = os.path.join(UPLOAD_DIR, "media_1798175122254_6d1ae895.png")
REF_MIO = os.path.join(UPLOAD_DIR, "media_1798175193154_829e78f5.jpg")


def nearest_key(rgb, pal_keys, pal_arr):
    dr = pal_arr[:, 0] - rgb[0]
    dg = pal_arr[:, 1] - rgb[1]
    db = pal_arr[:, 2] - rgb[2]
    dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
    return pal_keys[int(np.argmin(dist))]


def extract_bg_mask(crop_rgb: np.ndarray, bg_thresh: float = 22.0, fixed_bg=None) -> np.ndarray:
    h, w, _ = crop_rgb.shape
    if fixed_bg is not None:
        bg = np.array(fixed_bg, dtype=float)
    else:
        border = np.concatenate([crop_rgb[0, :], crop_rgb[-1, :], crop_rgb[:, 0], crop_rgb[:, -1]], axis=0)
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
    w = len(grid[0]) if h else 0
    if h == 0 or w == 0:
        return ["."]
    arr = [list(r) for r in grid]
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
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if arr[y][x] == ".":
                nbs = [arr[y - 1][x], arr[y + 1][x], arr[y][x - 1], arr[y][x + 1]]
                if all(c != "." for c in nbs):
                    arr[y][x] = nbs[0]
    return ["".join(r) for r in arr]


def trace_sprite(arr: np.ndarray, box, palette: dict, target_h: int = 42, bg_thresh: float = 22.0,
                 keep_all_large: bool = False, fixed_bg=None, max_w: int = 54):
    x0, y0, x1, y1 = box
    pad = 4
    crop = arr[max(0, y0 - pad):min(arr.shape[0], y1 + pad), max(0, x0 - pad):min(arr.shape[1], x1 + pad)]
    fg = extract_bg_mask(crop, bg_thresh=bg_thresh, fixed_bg=fixed_bg)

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
        if keep_all_large:
            min_sz = max(12, sizes[main_cid] * 0.06)
            fg = np.isin(comp, [k for k, v in sizes.items() if v >= min_sz])
        else:
            fg = (comp == main_cid)

    ys, xs = np.where(fg)
    if len(ys) == 0:
        return ["."]
    fy0, fy1 = int(ys.min()), int(ys.max()) + 1
    fx0, fx1 = int(xs.min()), int(xs.max()) + 1
    fh, fw = fy1 - fy0, fx1 - fx0
    scale = min(target_h / fh, max_w / fw)
    th = max(8, int(round(fh * scale)))
    tw = max(8, int(round(fw * scale)))

    pal_keys = [k for k in palette.keys() if k != "."]
    pal_arr = np.array([palette[k][:3] for k in pal_keys], dtype=float)

    grid = []
    for ty in range(th):
        sy0 = fy0 + int(math.floor(ty * fh / th))
        sy1 = fy0 + max(sy0 - fy0 + 1, int(math.ceil((ty + 1) * fh / th)))
        row_chars = []
        for tx in range(tw):
            sx0 = fx0 + int(math.floor(tx * fw / tw))
            sx1 = fx0 + max(sx0 - fx0 + 1, int(math.ceil((tx + 1) * fw / tw)))
            cell_fg = fg[sy0:sy1, sx0:sx1]
            if cell_fg.mean() < 0.38:
                row_chars.append(".")
            else:
                med = np.median(crop[sy0:sy1, sx0:sx1][cell_fg], axis=0)
                row_chars.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row_chars))
    return clean_grid(grid)


def trace_portrait(arr: np.ndarray, box, palette: dict, out_size: int = 64):
    x0, y0, x1, y1 = box
    crop = arr[y0:y1, x0:x1]
    ch, cw, _ = crop.shape
    pal_keys = [k for k in palette.keys() if k != "."]
    pal_arr = np.array([palette[k][:3] for k in pal_keys], dtype=float)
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


def trace_vfx(arr: np.ndarray, box, palette: dict, target_size: int = 56, bg_rgb=(32.0, 20.0, 42.0), thresh: float = 28.0):
    x0, y0, x1, y1 = box
    pad = 4
    crop = arr[max(0, y0 - pad):min(arr.shape[0], y1 + pad), max(0, x0 - pad):min(arr.shape[1], x1 + pad)]
    bg = np.array(bg_rgb, dtype=float)
    diff = np.sqrt(np.sum((crop.astype(float) - bg) ** 2, axis=2))
    fg = diff > thresh
    ys, xs = np.where(fg)
    if len(ys) == 0:
        return ["."]
    fy0, fy1 = int(ys.min()), int(ys.max()) + 1
    fx0, fx1 = int(xs.min()), int(xs.max()) + 1
    fh, fw = fy1 - fy0, fx1 - fx0
    scale = target_size / max(fh, fw)
    th = max(6, int(round(fh * scale)))
    tw = max(6, int(round(fw * scale)))
    pal_keys = [k for k in palette.keys() if k != "."]
    pal_arr = np.array([palette[k][:3] for k in pal_keys], dtype=float)
    grid = []
    for ty in range(th):
        sy0 = fy0 + int(math.floor(ty * fh / th))
        sy1 = fy0 + max(sy0 - fy0 + 1, int(math.ceil((ty + 1) * fh / th)))
        row = []
        for tx in range(tw):
            sx0 = fx0 + int(math.floor(tx * fw / tw))
            sx1 = fx0 + max(sx0 - fx0 + 1, int(math.ceil((tx + 1) * fw / tw)))
            cell_fg = fg[sy0:sy1, sx0:sx1]
            if cell_fg.mean() < 0.30:
                row.append(".")
            else:
                med = np.median(crop[sy0:sy1, sx0:sx1][cell_fg], axis=0)
                row.append(nearest_key(med, pal_keys, pal_arr))
        grid.append("".join(row))
    return clean_grid(grid)


def write_module(path: str, header: str, data_dict: dict):
    lines = [f'"""{header}"""', ""]
    for name, val in data_dict.items():
        if isinstance(val, dict) and all(isinstance(v, tuple) for v in val.values()):
            lines.append(f"{name} = {{")
            for k, v in val.items():
                lines.append(f"    {k!r}: {v!r},")
            lines.append("}")
            lines.append("")
        elif isinstance(val, list) and all(isinstance(r, str) for r in val):
            lines.append(f"{name} = [")
            for r in val:
                lines.append(f"    {r!r},")
            lines.append("]")
            lines.append("")
        elif isinstance(val, dict):
            lines.append(f"{name} = {{")
            for k, sub in val.items():
                if isinstance(sub, list):
                    lines.append(f"    {k!r}: [")
                    for r in sub:
                        lines.append(f"        {r!r},")
                    lines.append("    ],")
                elif isinstance(sub, dict):
                    lines.append(f"    {k!r}: {{")
                    for sk, sv in sub.items():
                        if isinstance(sv, list):
                            lines.append(f"        {sk!r}: [")
                            for r in sv:
                                lines.append(f"            {r!r},")
                            lines.append("        ],")
                        else:
                            lines.append(f"        {sk!r}: {sv!r},")
                    lines.append("    },")
            lines.append("}")
            lines.append("")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Wrote {path} ({os.path.getsize(path)} bytes)")


# ============================================================
# 1. ULTRAMAN TRACING
# ============================================================
def trace_ultraman():
    arr = np.array(Image.open(REF_ULTRAMAN).convert("RGB"))
    CHAR_PAL = {
        ".": (0, 0, 0, 0),
        "K": (28, 20, 44, 255),       # Crisp dark outline
        "d": (74, 68, 102, 255),      # Deep metallic slate shadow
        "s": (132, 138, 168, 255),    # Mid metallic silver shadow
        "S": (196, 204, 224, 255),    # Ultraman silver body base
        "W": (240, 246, 255, 255),    # Bright silver-white specular
        "r": (118, 28, 52, 255),      # Deep crimson stripe shade
        "R": (208, 54, 70, 255),      # Classic Ultraman red stripe
        "P": (244, 96, 108, 255),     # Red highlight
        "e": (224, 164, 66, 255),     # Eye amber rim
        "E": (255, 222, 130, 255),    # Glowing yellow-gold eye
        "Y": (255, 248, 206, 255),    # Hot eye core
        "b": (44, 88, 192, 255),      # Color timer / energy deep blue
        "B": (88, 174, 252, 255),     # Spacium cyan-blue glow
        "C": (184, 240, 255, 255),    # Bright ice-cyan core
    }
    PORTRAIT_PAL = {
        **CHAR_PAL,
        "1": (28, 30, 68, 255),       # Deep space indigo
        "2": (48, 62, 128, 255),      # Cosmic mid blue
        "3": (86, 126, 208, 255),     # Nebula blue glow
        "4": (152, 198, 248, 255),    # Planet rim light
    }
    VFX_PAL = {
        ".": (0, 0, 0, 0),
        "1": (42, 78, 188, 165),      # Outer Spacium cobalt aura
        "2": (72, 148, 252, 225),     # Mid Spacium electric blue
        "3": (134, 212, 255, 248),    # Bright cyan energy
        "4": (212, 246, 255, 255),    # Near-white ice core
        "5": (255, 255, 255, 255),    # Pure white plasma core
    }

    poses = {
        "stand_down":  trace_sprite(arr, (594, 51, 643, 151), CHAR_PAL, 44),
        "stand_right": trace_sprite(arr, (843, 52, 887, 149), CHAR_PAL, 44),
        "stand_up":    trace_sprite(arr, (1075, 52, 1123, 151), CHAR_PAL, 44),
        "idle_0":      trace_sprite(arr, (583, 235, 626, 325), CHAR_PAL, 43),
        "idle_1":      trace_sprite(arr, (672, 235, 714, 325), CHAR_PAL, 43),
        "idle_2":      trace_sprite(arr, (757, 245, 800, 325), CHAR_PAL, 43),
        "idle_3":      trace_sprite(arr, (842, 245, 885, 325), CHAR_PAL, 43),
        "walk_0":      trace_sprite(arr, (1058, 235, 1103, 325), CHAR_PAL, 43),
        "walk_1":      trace_sprite(arr, (1138, 246, 1184, 325), CHAR_PAL, 43),
        "walk_2":      trace_sprite(arr, (1221, 247, 1264, 325), CHAR_PAL, 43),
        "walk_3":      trace_sprite(arr, (1301, 247, 1344, 325), CHAR_PAL, 43),
        "walk_4":      trace_sprite(arr, (1380, 247, 1425, 325), CHAR_PAL, 43),
        "run_0":       trace_sprite(arr, (588, 380, 648, 467), CHAR_PAL, 43),
        "run_1":       trace_sprite(arr, (681, 389, 737, 467), CHAR_PAL, 43),
        "run_2":       trace_sprite(arr, (769, 389, 825, 467), CHAR_PAL, 43),
        "fly_0":       trace_sprite(arr, (1183, 377, 1238, 447), CHAR_PAL, 43),
        "fly_1":       trace_sprite(arr, (1272, 362, 1324, 432), CHAR_PAL, 43),
        "atk_0":       trace_sprite(arr, (562, 528, 615, 611), CHAR_PAL, 43),
        "atk_1":       trace_sprite(arr, (735, 528, 793, 609), CHAR_PAL, 43),
        "atk_2":       trace_sprite(arr, (903, 528, 1030, 616), CHAR_PAL, 43, keep_all_large=True, max_w=54),
        "atk_3":       trace_sprite(arr, (1111, 528, 1173, 609), CHAR_PAL, 43),
        "skill_0":     trace_sprite(arr, (469, 673, 541, 764), CHAR_PAL, 43),
        "skill_1":     trace_sprite(arr, (624, 673, 696, 764), CHAR_PAL, 43),
        "skill_2":     trace_sprite(arr, (771, 670, 876, 763), CHAR_PAL, 43, keep_all_large=True, max_w=54),
        "skill_3":     trace_sprite(arr, (938, 674, 1040, 764), CHAR_PAL, 43, keep_all_large=True, max_w=54),
        "skill_4":     trace_sprite(arr, (1086, 670, 1220, 763), CHAR_PAL, 43, keep_all_large=True, max_w=54),
    }
    portrait = trace_portrait(arr, (22, 104, 304, 386), PORTRAIT_PAL, 64)
    vfx = {
        "burst":    trace_vfx(arr, (447, 815, 567, 945), VFX_PAL, 56),
        "ring":     trace_vfx(arr, (618, 845, 748, 945), VFX_PAL, 56),
        "pillar":   trace_vfx(arr, (794, 815, 918, 945), VFX_PAL, 58),
        "crescent": trace_vfx(arr, (977, 839, 1100, 945), VFX_PAL, 56),
        "beam":     trace_vfx(arr, (1134, 861, 1321, 921), VFX_PAL, 62),
        "star":     trace_vfx(arr, (1358, 816, 1498, 945), VFX_PAL, 58),
    }
    write_module(
        os.path.join(TOOLS_DIR, "ultraman_traced_art.py"),
        "1:1 Traced Pure-Palette Pixel Matrices for Skin: Ultraman.",
        {
            "CHAR_PALETTE": CHAR_PAL,
            "PORTRAIT_PALETTE": PORTRAIT_PAL,
            "VFX_PALETTE": VFX_PAL,
            "ULTRAMAN_PORTRAIT": portrait,
            "ULTRAMAN_POSES": poses,
            "ULTRAMAN_VFX": vfx,
        },
    )


# ============================================================
# 2. MIO AKIYAMA TRACING
# ============================================================
def trace_mio():
    arr = np.array(Image.open(REF_MIO).convert("RGB"))
    CHAR_PAL = {
        ".": (0, 0, 0, 0),
        "K": (26, 20, 42, 255),       # Crisp dark outline
        "D": (34, 32, 58, 255),       # Deep midnight hair shadow
        "H": (54, 54, 92, 255),       # Mio silky dark navy-black hair
        "L": (88, 92, 146, 255),      # Hair sheen highlight
        "S": (250, 212, 186, 255),    # Fair peach skin
        "s": (224, 174, 152, 255),    # Skin shadow
        "p": (244, 154, 172, 255),    # Soft pink blush
        "N": (44, 48, 84, 255),       # Navy blazer shadow
        "B": (76, 88, 138, 255),      # Blazer midtone
        "b": (118, 142, 198, 255),    # Ribbon / pleated skirt blue
        "W": (196, 214, 244, 255),    # Collar / light blue highlight
        "w": (246, 248, 255, 255),    # Bright white eye glint / shirt
        "G": (188, 62, 56, 255),      # Elizabass sunburst crimson rim
        "O": (232, 148, 72, 255),     # Elizabass amber sunburst center
        "C": (242, 220, 182, 255),    # Elizabass cream pickguard & neck
        "V": (132, 108, 224, 255),    # Bass energy indigo-violet glow
    }
    PORTRAIT_PAL = {
        **CHAR_PAL,
        "1": (30, 26, 56, 255),       # Deep twilight backdrop
        "2": (52, 46, 94, 255),       # Mid dusk violet
        "3": (86, 78, 148, 255),      # Light lavender rim
        "4": (124, 114, 192, 255),    # Soft halo
    }
    VFX_PAL = {
        ".": (0, 0, 0, 0),
        "1": (74, 52, 168, 170),      # Deep indigo glow
        "2": (126, 92, 242, 225),     # Electric violet
        "3": (172, 146, 255, 248),    # Bright lavender-indigo
        "4": (222, 212, 255, 255),    # Soft white-violet
        "5": (255, 255, 255, 255),    # Pure white note core
        "6": (46, 48, 84, 255),       # Amp cabinet dark metal
        "7": (84, 92, 142, 255),      # Amp grille & speaker rim
        "8": (146, 162, 214, 255),    # Amp metallic highlight
    }

    poses = {
        "stand_down":  trace_sprite(arr, (598, 54, 651, 154), CHAR_PAL, 44),
        "stand_right": trace_sprite(arr, (834, 54, 887, 154), CHAR_PAL, 44),
        "stand_up":    trace_sprite(arr, (1075, 54, 1129, 152), CHAR_PAL, 44),
        "idle_0":      trace_sprite(arr, (587, 246, 638, 325), CHAR_PAL, 43),
        "idle_1":      trace_sprite(arr, (670, 246, 721, 325), CHAR_PAL, 43),
        "idle_2":      trace_sprite(arr, (753, 246, 804, 325), CHAR_PAL, 43),
        "idle_3":      trace_sprite(arr, (836, 246, 887, 325), CHAR_PAL, 43),
        "walk_0":      trace_sprite(arr, (1047, 235, 1104, 325), CHAR_PAL, 43),
        "walk_1":      trace_sprite(arr, (1128, 250, 1184, 325), CHAR_PAL, 43),
        "walk_2":      trace_sprite(arr, (1209, 250, 1265, 325), CHAR_PAL, 43),
        "walk_3":      trace_sprite(arr, (1289, 250, 1346, 325), CHAR_PAL, 43),
        "walk_4":      trace_sprite(arr, (1369, 250, 1426, 325), CHAR_PAL, 43),
        "run_0":       trace_sprite(arr, (584, 392, 648, 465), CHAR_PAL, 43),
        "run_1":       trace_sprite(arr, (674, 392, 738, 465), CHAR_PAL, 43),
        "run_2":       trace_sprite(arr, (762, 392, 827, 465), CHAR_PAL, 43),
        "fly_0":       trace_sprite(arr, (1182, 374, 1243, 442), CHAR_PAL, 43),
        "fly_1":       trace_sprite(arr, (1266, 364, 1327, 440), CHAR_PAL, 43),
        "atk_0":       trace_sprite(arr, (556, 527, 624, 609), CHAR_PAL, 43, keep_all_large=True),
        "atk_1":       trace_sprite(arr, (730, 527, 803, 609), CHAR_PAL, 43, keep_all_large=True),
        "atk_2":       trace_sprite(arr, (907, 527, 1020, 616), CHAR_PAL, 43, keep_all_large=True, max_w=54),
        "atk_3":       trace_sprite(arr, (1115, 527, 1189, 609), CHAR_PAL, 43, keep_all_large=True),
        "skill_0":     trace_sprite(arr, (454, 678, 520, 762), CHAR_PAL, 43, keep_all_large=True),
        "skill_1":     trace_sprite(arr, (626, 678, 726, 762), CHAR_PAL, 43, keep_all_large=True),
        "skill_2":     trace_sprite(arr, (783, 678, 898, 762), CHAR_PAL, 43, keep_all_large=True, max_w=54),
        "skill_3":     trace_sprite(arr, (936, 670, 1071, 762), CHAR_PAL, 43, keep_all_large=True, max_w=54),
    }
    portrait = trace_portrait(arr, (22, 104, 304, 386), PORTRAIT_PAL, 64)
    vfx = {
        "notes":     trace_vfx(arr, (440, 815, 564, 944), VFX_PAL, 56),
        "ring":      trace_vfx(arr, (598, 838, 734, 945), VFX_PAL, 56),
        "equalizer": trace_vfx(arr, (772, 843, 895, 945), VFX_PAL, 56),
        "staff":     trace_vfx(arr, (932, 840, 1126, 931), VFX_PAL, 62),
        "amp":       trace_vfx(arr, (1185, 850, 1292, 940), VFX_PAL, 56),
        "burst":     trace_vfx(arr, (1347, 831, 1493, 945), VFX_PAL, 58),
    }
    write_module(
        os.path.join(TOOLS_DIR, "mio_traced_art.py"),
        "1:1 Traced Pure-Palette Pixel Matrices for Skin: Mio Akiyama (K-ON!).",
        {
            "CHAR_PALETTE": CHAR_PAL,
            "PORTRAIT_PALETTE": PORTRAIT_PAL,
            "VFX_PALETTE": VFX_PAL,
            "MIO_PORTRAIT": portrait,
            "MIO_POSES": poses,
            "MIO_VFX": vfx,
        },
    )


# ============================================================
# 3. 6 DEFAULT SKINS REMAKE TRACING (Image 3)
# ============================================================
def trace_default_skins():
    arr = np.array(Image.open(REF_DEFAULTS).convert("RGB"))
    # Rich unified xianxia palette covering all 6 skins cleanly
    PAL = {
        ".": (0, 0, 0, 0),
        "K": (28, 22, 38, 255),       # Crisp dark pixel outline
        "S": (250, 214, 186, 255),    # Fair skin base
        "s": (222, 174, 148, 255),    # Skin shadow
        "p": (244, 158, 174, 255),    # Cheek blush
        "W": (246, 248, 255, 255),    # Pure white trim / highlight
        "w": (204, 214, 236, 255),    # Soft silver-white shade
        "d": (38, 42, 66, 255),       # Dark hair / navy dark
        "D": (62, 68, 102, 255),      # Hair highlight / charcoal mid
        "1": (42, 88, 158, 255),      # Thanh Vân deep blue robe
        "2": (78, 142, 214, 255),     # Thanh Vân sky blue robe
        "3": (144, 198, 244, 255),    # Light ice blue
        "4": (132, 36, 54, 255),      # Kiếm Tôn deep crimson
        "5": (204, 62, 78, 255),      # Kiếm Tôn bright red
        "6": (172, 112, 34, 255),     # Kim Đan deep amber gold
        "7": (236, 176, 62, 255),     # Kim Đan bright gold
        "8": (254, 224, 128, 255),    # Pale gold highlight
        "a": (92, 178, 168, 255),     # Bạch Liên jade shade
        "A": (152, 226, 214, 255),    # Bạch Liên mint jade
        "c": (212, 248, 240, 255),    # Bạch Liên pale aqua
        "m": (104, 64, 68, 255),      # Hoa Đào chestnut hair dark
        "M": (152, 98, 96, 255),      # Hoa Đào chestnut hair light
        "f": (208, 96, 134, 255),     # Hoa Đào deep pink
        "F": (246, 154, 186, 255),    # Hoa Đào sakura pink
        "g": (254, 212, 228, 255),    # Hoa Đào light pink
        "v": (92, 64, 158, 255),      # Tử Hà deep violet
        "V": (148, 116, 218, 255),    # Tử Hà lavender purple
        "l": (206, 192, 244, 255),    # Tử Hà pale lilac hair/trim
        "b": (24, 32, 58, 255),       # Portrait dark navy backdrop
        "B": (46, 54, 88, 255),       # Portrait mid backdrop
    }

    specs = [
        # (skin_id, portrait_box, stand_box, right_box, back_box)
        ("male_thanhvan",  (24, 141, 200, 348),  (205, 148, 305, 315), (396, 174, 422, 226), (396, 301, 424, 347)),
        ("male_kiemton",   (528, 141, 704, 348), (710, 148, 815, 315), (906, 174, 934, 226), (907, 301, 935, 347)),
        ("male_kimdan",    (1038, 141, 1214, 348),(1220, 148, 1326, 315),(1417, 173, 1445, 226),(1418, 300, 1445, 347)),
        ("female_bachlien",(24, 596, 200, 804),  (214, 598, 304, 766), (398, 625, 425, 673), (398, 747, 426, 797)),
        ("female_hoadao",  (528, 596, 704, 804), (710, 591, 815, 770), (909, 625, 937, 673), (908, 747, 937, 797)),
        ("female_huyennu", (1038, 596, 1214, 804),(1220, 593, 1323, 770),(1420, 625, 1448, 673),(1420, 747, 1447, 797)),
    ]

    skins_out = {}
    for sid, pbox, sbox, rbox, bbox in specs:
        skins_out[sid] = {
            "portrait": trace_portrait(arr, pbox, PAL, 64),
            "down":     trace_sprite(arr, sbox, PAL, 44, bg_thresh=20.0),
            "side":     trace_sprite(arr, rbox, PAL, 43, bg_thresh=20.0),
            "up":       trace_sprite(arr, bbox, PAL, 43, bg_thresh=20.0),
        }

    write_module(
        os.path.join(TOOLS_DIR, "default_skins_traced_art.py"),
        "1:1 Traced Pure-Palette Pixel Matrices for all 6 Default Skins Remake.",
        {
            "PALETTE": PAL,
            "DEFAULT_SKINS": skins_out,
        },
    )


# ============================================================
# 4. 24 REALM BREAKTHROUGH BOSSES TRACING (Image 2)
# ============================================================
def trace_bosses():
    arr = np.array(Image.open(REF_BOSSES).convert("RGB"))
    # Rich 30-color xianxia-celestial boss palette
    BOSS_PAL = {
        ".": (0, 0, 0, 0),
        "K": (24, 18, 40, 255),       # Crisp dark outline
        "W": (250, 252, 255, 255),    # Pure radiant white
        "w": (204, 216, 238, 255),    # Silver-white mid
        "s": (132, 142, 174, 255),    # Steel grey
        "d": (68, 72, 102, 255),      # Dark stone / armor
        "b": (42, 74, 152, 255),      # Deep azure
        "B": (82, 156, 242, 255),     # Bright spirit blue
        "C": (152, 228, 255, 255),    # Ice cyan glow
        "g": (54, 132, 82, 255),      # Forest emerald dark
        "G": (118, 206, 98, 255),     # Leaf green bright
        "t": (66, 174, 166, 255),     # Jade teal
        "r": (142, 42, 46, 255),      # Deep crimson / magma dark
        "R": (222, 84, 62, 255),      # Fiery red-orange
        "o": (246, 148, 56, 255),     # Flame amber
        "Y": (254, 212, 92, 255),     # Imperial gold
        "y": (184, 132, 52, 255),     # Bronze gold shade
        "m": (118, 78, 62, 255),      # Earth brown
        "M": (176, 128, 96, 255),     # Tan / fur light
        "v": (86, 52, 154, 255),      # Void deep purple
        "V": (146, 98, 232, 255),     # Mystic violet
        "L": (206, 174, 254, 255),    # Astral lilac glow
        "p": (232, 134, 168, 255),    # Rose / cherry accent
    }

    # Pick the most iconic boss sprite from each of the 24 realm tiers in Image 2!
    # (realmId, bossName, bossTitle, box)
    boss_specs = [
        (0,  "Huyền Thủy Linh Sĩ",      "Luyện Khí I · Tâm Ma",   (401, 108, 445, 182)),
        (1,  "Huyền Thạch Ma Khôi",     "Luyện Khí II · Thủ Hộ",  (579, 120, 645, 182)),
        (2,  "Thương Lang Yêu Vương",   "Luyện Khí III · Yêu Tướng",(1064, 104, 1157, 183)),
        (3,  "Thanh Mộc Kiếm Khách",    "Luyện Khí IV · Đạo Vệ",  (296, 225, 365, 287)),
        (4,  "Băng Tinh Cự Khôi",       "Luyện Khí V · Hàn Băng", (692, 224, 771, 286)),
        (5,  "Thiết Giáp Chiến Tướng",  "Luyện Khí VI · Kim Giáp",(1206, 224, 1272, 287)),
        (6,  "Bạch Hổ Thánh Thú",       "Luyện Khí VII · Thần Thú",(45, 328, 159, 406)),
        (7,  "Thương Long Hộ Pháp",     "Luyện Khí VIII · Long Vệ",(795, 336, 879, 407)),
        (8,  "Hoàng Kim Cự Nhân",       "Luyện Khí IX · Đỉnh Phong",(1309, 340, 1389, 409)),
        (9,  "Cổ Thạch Thần Khôi",      "Trúc Cơ I · Địa Mạch",   (390, 455, 455, 516)),
        (10, "Huyền Băng Thiết Kỵ",     "Trúc Cơ II · Hàn Uyên",  (795, 451, 845, 517)),
        (11, "Linh Lộc Thần Sứ",        "Trúc Cơ III · Linh Tháp",(1168, 452, 1223, 518)),
        (12, "Dung Nham Viêm Khôi",     "Kim Đan I · Địa Hỏa",    (271, 554, 359, 611)),
        (13, "Chu Tước Hỏa Hoàng",      "Kim Đan II · Niết Bàn",  (667, 550, 730, 613)),
        (14, "Xích Viêm Chiến Thần",    "Kim Đan III · Đan Kiếp", (1170, 549, 1245, 613)),
        (15, "U Minh Tử Đế",            "Nguyên Anh I · Tâm Ma",  (297, 644, 371, 713)),
        (16, "Cửu Dực Thiên Sứ",        "Nguyên Anh II · Thánh Vệ",(681, 645, 769, 713)),
        (17, "Tử Tiêu Hư Không Long",   "Hóa Thần I · Tinh Không",(1167, 645, 1272, 714)),
        (18, "Tinh Hải Cự Kình",        "Hóa Thần II · Thương Hải",(160, 752, 260, 818)),
        (19, "Thái Hư Đạo Tôn",         "Hóa Thần III · Hỗn Độn", (792, 746, 862, 823)),
        (20, "Hoàng Kim Kỳ Lân",        "Đại Thừa I · Thánh Thú", (1164, 746, 1252, 821)),
        (21, "Cửu Thiên Thanh Long",    "Đại Thừa II · Long Vương",(142, 857, 255, 947)),
        (22, "Lôi Đình Kiếp Chủ",       "Độ Kiếp Kỳ · Thiên Phạt",(645, 854, 730, 947)),
        (23, "Thái Cổ Chân Tiên Đế",    "Chân Tiên · Vĩnh Hằng",  (1145, 854, 1230, 948)),
    ]

    bosses_out = {}
    for rid, bname, btitle, box in boss_specs:
        grid = trace_sprite(arr, box, BOSS_PAL, target_h=52, bg_thresh=30.0, keep_all_large=True, fixed_bg=(25.0, 22.0, 45.0), max_w=58)
        bosses_out[str(rid)] = {
            "name": bname,
            "title": btitle,
            "grid": grid,
        }

    write_module(
        os.path.join(TOOLS_DIR, "bosses_traced_art.py"),
        "1:1 Traced Pure-Palette Pixel Matrices for all 24 Realm Breakthrough Bosses.",
        {
            "BOSS_PALETTE": BOSS_PAL,
            "REALM_BOSSES": bosses_out,
        },
    )


if __name__ == "__main__":
    trace_ultraman()
    trace_mio()
    trace_default_skins()
    trace_bosses()
    print("ALL 4 REFERENCE SHEETS TRACED 1:1 SUCCESSFULLY!")
