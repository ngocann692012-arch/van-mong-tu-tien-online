"""
High-Resolution (256x256 per frame) Literal 1:1 Pixel-Art Blueprint Tracer & Multi-Phase Animator
for SS2 Hidden Boss:
  BOSS: Dị Hợp Thể · Tam Nguyệt (Thanh Huyền + Chưởng Quỹ Chợ Đen + Trưởng Lão Tàng Kinh)

Improvements in v2:
  - 256x256 pixel grid per frame (1024x1536 sheet, 4 cols x 6 rows) for razor-sharp 12-18m boss detail!
  - Seamless organic tendril/robe reconstruction over the tiny bottom-center human silhouette
    (ZERO ugly square cutout at the feet!).
  - Full preservation of all 3 NPC faces (Chưởng Quỹ straw hat left, Thanh Huyền pale center,
    Trưởng Lão golden headdress right).
"""
import json
import math
import os
from collections import deque
import numpy as np
from PIL import Image

TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(TOOLS_DIR)
SPRITES_DIR = os.path.join(ROOT_DIR, "client", "public", "assets", "sprites")
REF_IMG = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded\media_1798212483963_36925bb6.jpg"

PALETTE = {
    "k": (14, 5, 24),       # deepest void ink outline
    "d": (36, 14, 58),      # dark bruised plum shadow
    "p": (68, 32, 108),     # deep violet core
    "v": (108, 60, 164),    # mid eldritch violet
    "l": (154, 104, 212),   # light lavender flesh
    "w": (208, 174, 240),   # pale bone-lavender highlight
    "h": (244, 226, 252),   # stark pale flesh / sclera glow
    "r": (98, 18, 56),      # dried blood crimson
    "m": (176, 36, 104),    # torn magenta tissue
    "f": (242, 78, 156),    # neon crimson-pink tear
    "b": (44, 64, 114),     # Chưởng Quỹ dark blue robe
    "c": (88, 122, 188),    # Chưởng Quỹ mid blue trim
    "s": (136, 94, 52),     # straw hat / dark gold shadow
    "g": (198, 152, 84),    # Trưởng Lão gold robe / straw hat mid
    "y": (238, 206, 134),   # bright gold highlight
    "t": (162, 116, 106),   # pale bruised skin tone
    "e": (218, 178, 166),   # light ghostly skin tone
    "a": (92, 232, 252),    # glitch cyan eye glint
    "z": (255, 255, 255),   # pure specular eye dot
}
PAL_KEYS = list(PALETTE.keys())
PAL_ARR = np.array([PALETTE[k] for k in PAL_KEYS], dtype=float)
FRAME_SIZE = 256


def nearest_key(rgb: np.ndarray) -> str:
    dr = PAL_ARR[:, 0] - rgb[0]
    dg = PAL_ARR[:, 1] - rgb[1]
    db = PAL_ARR[:, 2] - rgb[2]
    dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
    return PAL_KEYS[int(np.argmin(dist))]


def extract_fg_mask(crop_rgb: np.ndarray, bg_thresh: float = 34.0, dark_cut: float = 28.0) -> np.ndarray:
    h, w, _ = crop_rgb.shape
    border = np.concatenate([crop_rgb[0, :], crop_rgb[-1, :], crop_rgb[:, 0], crop_rgb[:, -1]], axis=0)
    bg = np.percentile(border, 25, axis=0)
    diff = np.sqrt(np.sum((crop_rgb.astype(float) - bg) ** 2, axis=2))
    lum = crop_rgb[:, :, 0] * 0.299 + crop_rgb[:, :, 1] * 0.587 + crop_rgb[:, :, 2] * 0.114
    is_bg_cand = (diff < bg_thresh) | (lum < dark_cut)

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


def keep_largest_component(fg: np.ndarray, min_ratio: float = 0.04) -> np.ndarray:
    h, w = fg.shape
    labels = np.zeros((h, w), dtype=np.int32)
    counts = []
    cur = 0
    for y in range(h):
        for x in range(w):
            if fg[y, x] and labels[y, x] == 0:
                cur += 1
                q = deque([(y, x)])
                labels[y, x] = cur
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and labels[ny, nx] == 0:
                            labels[ny, nx] = cur
                            q.append((ny, nx))
                counts.append((cur, cnt))
    if not counts:
        return fg
    max_cnt = max(c for _, c in counts)
    keep_ids = {cid for cid, c in counts if c >= max_cnt * min_ratio}
    out = np.zeros_like(fg)
    for cid in keep_ids:
        out |= (labels == cid)
    return out


def clean_and_outline(grid: list[str], add_outline: bool = True) -> list[str]:
    h = len(grid)
    w = len(grid[0]) if h else 0
    arr = [list(r) for r in grid]
    for y in range(h):
        for x in range(w):
            if arr[y][x] != ".":
                nb = 0
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and arr[ny][nx] != ".":
                        nb += 1
                if nb <= 1:
                    arr[y][x] = "."
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if arr[y][x] == ".":
                nbs = [arr[y - 1][x], arr[y + 1][x], arr[y][x - 1], arr[y][x + 1]]
                if all(c != "." for c in nbs):
                    arr[y][x] = nbs[0]
    if add_outline:
        out = [row[:] for row in arr]
        for y in range(h):
            for x in range(w):
                if arr[y][x] == ".":
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = y + dy, x + dx
                        if 0 <= ny < h and 0 <= nx < w and arr[ny][nx] != ".":
                            out[y][x] = "k"
                            break
        arr = out
    return ["".join(r) for r in arr]


def trace_region_to_grid(
    img_arr: np.ndarray,
    box: tuple[int, int, int, int],
    out_w: int,
    out_h: int,
    bg_thresh: float = 34.0,
    dark_cut: float = 26.0,
    keep_bg: bool = False,
    add_outline: bool = True,
    exclude_rects: list[tuple[float, float, float, float]] | None = None,
    strip_bright_ring: bool = False,
    largest_only_ratio: float = 0.04,
    heal_bottom_silhouette: bool = False,
) -> list[str]:
    x1, y1, x2, y2 = box
    crop = img_arr[y1:y2, x1:x2].copy()
    ch, cw, _ = crop.shape
    if keep_bg:
        fg = np.ones((ch, cw), dtype=bool)
    else:
        fg = extract_fg_mask(crop, bg_thresh=bg_thresh, dark_cut=dark_cut)
        if strip_bright_ring:
            # Precisely strip ONLY the circular pale-white moon halo arc above the shoulders & corner glitch bars
            cx_ring, cy_ring = cw * 0.495, ch * 0.145
            r_ring = cw * 0.255
            yy, xx = np.ogrid[:ch, :cw]
            dist_ring = np.sqrt((xx - cx_ring) ** 2 + (yy - cy_ring) ** 2)
            # Only pixels on the thin bright ring outside the head silhouettes
            in_ring = (np.abs(dist_ring - r_ring) < 11) & (yy < ch * 0.20) & ((xx < cw * 0.34) | (xx > cw * 0.67) | (yy < ch * 0.04))
            fg[in_ring] = False
            fg[0:int(ch * 0.12), int(cw * 0.74):] = False
            fg[0:int(ch * 0.12), 0:int(cw * 0.22)] = False

        if heal_bottom_silhouette:
            # Instead of cutting a flat square box at the bottom center (where the tiny human stood),
            # erase ONLY the dark/glowing human silhouette + bright floor mist below y=90% and taper
            # organic hanging robe tendrils cleanly to natural jagged points!
            sil_x1, sil_x2 = int(cw * 0.455), int(cw * 0.565)
            sil_y1 = int(ch * 0.875)
            for yy in range(sil_y1, ch):
                ny = (yy - sil_y1) / max(1, ch - sil_y1)
                for xx in range(sil_x1, sil_x2):
                    px = crop[yy, xx]
                    lum = px[0] * 0.299 + px[1] * 0.587 + px[2] * 0.114
                    # Remove the dark silhouette figure & bright white floor spotlight behind it
                    if lum < 95 or (lum > 188 and ny > 0.28):
                        fg[yy, xx] = False
            # Also organically feather the bottom 4% floor reflection strip into natural jagged hanging tendrils
            bot_y = int(ch * 0.945)
            for xx in range(cw):
                taper = int(ch * (0.945 + 0.052 * (0.5 + 0.5 * math.sin(xx * 0.14) * math.cos(xx * 0.07))))
                if taper < ch:
                    fg[taper:ch, xx] = False

    if exclude_rects:
        for rx1, ry1, rx2, ry2 in exclude_rects:
            fg[int(ry1 * ch):int(ry2 * ch), int(rx1 * cw):int(rx2 * cw)] = False

    if not keep_bg:
        fg = keep_largest_component(fg, min_ratio=largest_only_ratio)

    ys, xs = np.where(fg)
    if len(xs) == 0:
        return ["." * out_w for _ in range(out_h)]
    if not keep_bg:
        minx, maxx = int(xs.min()), int(xs.max()) + 1
        miny, maxy = int(ys.min()), int(ys.max()) + 1
        crop = crop[miny:maxy, minx:maxx]
        fg = fg[miny:maxy, minx:maxx]

    sh, sw, _ = crop.shape
    pad = 6 if add_outline else 0
    avail_w = out_w - pad * 2
    avail_h = out_h - pad * 2
    scale = min(avail_w / max(1, sw), avail_h / max(1, sh))
    tw = max(1, int(round(sw * scale)))
    th = max(1, int(round(sh * scale)))
    ox = (out_w - tw) // 2
    oy = out_h - pad - th if not keep_bg else (out_h - th) // 2

    grid = [["." for _ in range(out_w)] for _ in range(out_h)]
    for gy in range(th):
        sy0 = int(gy / scale)
        sy1 = min(sh, max(sy0 + 1, int((gy + 1) / scale)))
        for gx in range(tw):
            sx0 = int(gx / scale)
            sx1 = min(sw, max(sx0 + 1, int((gx + 1) / scale)))
            sub_fg = fg[sy0:sy1, sx0:sx1]
            if sub_fg.mean() >= 0.42:
                sub_rgb = crop[sy0:sy1, sx0:sx1][sub_fg]
                med = np.median(sub_rgb, axis=0)
                grid[oy + gy][ox + gx] = nearest_key(med)

    if heal_bottom_silhouette:
        # Weave natural hanging violet-crimson tendrils down through any remaining gap at the bottom hem
        for t_i in range(5):
            tx0 = int(out_w * (0.455 + t_i * 0.022))
            start_y = int(out_h * 0.84)
            t_len = int(out_h * (0.09 + (t_i % 3) * 0.028))
            for step in range(t_len):
                yy = start_y + step
                if yy >= out_h - 6:
                    break
                xx = tx0 + int(round(math.sin(step * 0.25 + t_i * 1.3) * 2.4))
                thick = 3 if step < t_len * 0.45 else 2 if step < t_len * 0.8 else 1
                for dx in range(thick):
                    if 4 <= xx + dx < out_w - 4:
                        grid[yy][xx + dx] = "w" if dx == 0 and step % 4 == 0 else "v" if dx == 0 else "p" if step % 3 != 0 else "m"

    raw_lines = ["".join(r) for r in grid]
    return clean_and_outline(raw_lines, add_outline=add_outline) if not keep_bg else raw_lines


def grid_to_image(grid: list[str]) -> Image.Image:
    h = len(grid)
    w = len(grid[0])
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if ch != ".":
                r, g, b = PALETTE[ch]
                px[x, y] = (r, g, b, 255)
    return im


def deform_grid_breathing(grid: list[str], phase_idx: int, amp_x: float = 2.4, amp_y: float = 2.4, tendril_wave: float = 3.5) -> list[str]:
    h = len(grid)
    w = len(grid[0])
    ang = phase_idx * (math.pi / 2.0)
    out = [["." for _ in range(w)] for _ in range(h)]
    for y in range(h):
        ny = y / max(1, h - 1)
        dy = int(round(math.sin(ang) * amp_y * (1.0 - ny * 0.72)))
        wave_x = math.sin(ang + ny * 5.2) * tendril_wave * (0.3 + ny * 0.85)
        for x in range(w):
            nx = (x - w / 2) / (w / 2)
            head_dx = 0
            head_dy = 0
            if ny < 0.42:
                if nx < -0.18:
                    head_dy = int(round(math.sin(ang + 1.1) * 2.8))
                    head_dx = int(round(math.cos(ang + 1.1) * 1.8))
                elif nx > 0.18:
                    head_dy = int(round(math.sin(ang + 2.4) * 2.8))
                    head_dx = int(round(math.cos(ang + 2.4) * 1.8))
                else:
                    head_dy = int(round(math.sin(ang) * 3.0))
            sx = int(round(x - (wave_x * abs(nx) + head_dx + math.sin(ang + nx * 2.5) * amp_x * 0.4)))
            sy = int(round(y - dy - head_dy))
            if 0 <= sy < h and 0 <= sx < w:
                ch = grid[sy][sx]
                if ch != ".":
                    out[y][x] = ch
    return clean_and_outline(["".join(r) for r in out], add_outline=False)


def tear_away_right_elder_head(grid: list[str], phase_idx: int) -> list[str]:
    h = len(grid)
    w = len(grid[0])
    arr = [list(r) for r in grid]
    for y in range(int(h * 0.14), int(h * 0.39)):
        for x in range(int(w * 0.61), int(w * 0.90)):
            dx = (x - w * 0.73) / (w * 0.13)
            dy = (y - h * 0.25) / (h * 0.11)
            jag = 0.28 * math.sin(y * 0.4 + x * 0.18 + phase_idx * 1.4)
            d = dx * dx + dy * dy
            if d < 0.88 + jag:
                arr[y][x] = "."
            elif d < 1.15 + jag and arr[y][x] != ".":
                arr[y][x] = "f" if (x + y + phase_idx) % 3 == 0 else "m"
    for t_i in range(5):
        bx = int(w * (0.63 + t_i * 0.036))
        by = int(h * (0.34 - t_i * 0.018))
        for step in range(18):
            tx = bx + int(round(math.sin(step * 0.35 + phase_idx + t_i) * 4.5 + step * 0.75))
            ty = by - int(round(step * 0.85))
            if 3 <= ty < h - 3 and 3 <= tx < w - 3:
                arr[ty][tx] = "f" if step % 3 == 0 else "m" if step % 2 == 0 else "v"
                arr[ty][tx + 1] = "r"
                arr[ty + 1][tx] = "m"
    return clean_and_outline(["".join(r) for r in arr], add_outline=True)


def overlay_devour_maw(base_grid: list[str], maw_grid: list[str], scale_open: float, frame_idx: int) -> list[str]:
    h = len(base_grid)
    w = len(base_grid[0])
    arr = [list(r) for r in base_grid]
    mh = len(maw_grid)
    mw = len(maw_grid[0])
    cx = w // 2
    cy = int(h * 0.53)
    target_w = int(mw * (0.72 + scale_open * 0.48))
    target_h = int(mh * (0.55 + scale_open * 0.65))
    x0 = cx - target_w // 2
    y0 = cy - target_h // 2
    for dy in range(target_h):
        sy = min(mh - 1, int(dy * mh / max(1, target_h)))
        for dx in range(target_w):
            sx = min(mw - 1, int(dx * mw / max(1, target_w)))
            ch = maw_grid[sy][sx]
            if ch != ".":
                tx = x0 + dx
                ty = y0 + dy
                if 0 <= ty < h and 0 <= tx < w:
                    arr[ty][tx] = "z" if (ch in ("h", "w", "z") and (dy + frame_idx) % 2 == 0) else ch
    return ["".join(r) for r in arr]


def mutate_overdrive_eye(grid: list[str], frame_idx: int) -> list[str]:
    h = len(grid)
    w = len(grid[0])
    base = deform_grid_breathing(grid, frame_idx, amp_x=4.2, amp_y=3.6, tendril_wave=5.8)
    arr = [list(r) for r in base]
    if frame_idx % 2 == 1:
        for band_y in (int(h * 0.34), int(h * 0.62)):
            shift = 6 if frame_idx == 1 else -6
            for yy in range(band_y, min(h, band_y + 7)):
                row = arr[yy][:]
                for x in range(w):
                    sx = x - shift
                    arr[yy][x] = row[sx] if 0 <= sx < w else "."
    cx, cy = w // 2, int(h * 0.46)
    for y in range(max(0, cy - 18), min(h, cy + 18)):
        for x in range(max(0, cx - 18), min(w, cx + 18)):
            d2 = (x - cx) ** 2 + (y - cy) ** 2
            if d2 <= 32 and arr[y][x] in ("k", "d", "p"):
                arr[y][x] = "f" if frame_idx % 2 == 0 else "a"
            elif d2 <= 6 and arr[y][x] != ".":
                arr[y][x] = "z"
    return ["".join(r) for r in arr]


def main():
    os.makedirs(SPRITES_DIR, exist_ok=True)
    im = Image.open(REF_IMG).convert("RGB")
    arr = np.array(im)

    print(f"Tracing HIGH-RES {FRAME_SIZE}x{FRAME_SIZE} Hero Full-Body Tam Nguyet (NO bottom square cutout!)...")
    hero_p1 = trace_region_to_grid(
        arr,
        box=(442, 48, 916, 734),
        out_w=FRAME_SIZE,
        out_h=FRAME_SIZE,
        bg_thresh=38.0,
        dark_cut=30.0,
        add_outline=True,
        strip_bright_ring=True,
        largest_only_ratio=0.08,
        heal_bottom_silhouette=True,
        exclude_rects=[
            (0.0, 0.24, 0.11, 0.45),  # "≈ 12 - 18 m" scale text on left
        ],
    )

    print(f"Tracing HIGH-RES {FRAME_SIZE}x{FRAME_SIZE} Phase 3 Eye Mass...")
    p3_eye = trace_region_to_grid(
        arr,
        box=(1354, 634, 1516, 728),
        out_w=FRAME_SIZE,
        out_h=FRAME_SIZE,
        bg_thresh=30.0,
        dark_cut=24.0,
        largest_only_ratio=0.15,
    )

    maw_open = trace_region_to_grid(arr, box=(1342, 350, 1422, 396), out_w=128, out_h=96, bg_thresh=30.0, dark_cut=22.0, add_outline=False, largest_only_ratio=0.20)
    maw_wide = trace_region_to_grid(arr, box=(1434, 350, 1516, 396), out_w=128, out_h=96, bg_thresh=30.0, dark_cut=22.0, add_outline=False, largest_only_ratio=0.20)

    row0 = [deform_grid_breathing(hero_p1, i, amp_x=2.2, amp_y=2.4, tendril_wave=3.2) for i in range(4)]
    row1 = [deform_grid_breathing(hero_p1, i, amp_x=5.0, amp_y=3.8, tendril_wave=6.6) for i in range(4)]
    row2 = [deform_grid_breathing(tear_away_right_elder_head(hero_p1, i), i, amp_x=3.2, amp_y=2.8, tendril_wave=4.8) for i in range(4)]
    row3 = [
        overlay_devour_maw(row2[0], maw_open, 0.15, 0),
        overlay_devour_maw(row2[1], maw_open, 0.55, 1),
        overlay_devour_maw(row2[2], maw_wide, 0.95, 2),
        overlay_devour_maw(row2[3], maw_wide, 0.72, 3),
    ]
    row4 = [deform_grid_breathing(p3_eye, i, amp_x=3.6, amp_y=3.2, tendril_wave=5.2) for i in range(4)]
    row5 = [mutate_overdrive_eye(p3_eye, i) for i in range(4)]

    rows = [row0, row1, row2, row3, row4, row5]
    sheet = Image.new("RGBA", (FRAME_SIZE * 4, FRAME_SIZE * 6), (0, 0, 0, 0))
    for r_idx, r_frames in enumerate(rows):
        for c_idx, g in enumerate(r_frames):
            sheet.paste(grid_to_image(g), (c_idx * FRAME_SIZE, r_idx * FRAME_SIZE))

    sheet_path = os.path.join(SPRITES_DIR, "tam_nguyet_sheet.png")
    sheet.save(sheet_path, optimize=True)
    with open(os.path.join(SPRITES_DIR, "tam_nguyet_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "frameWidth": FRAME_SIZE,
                "frameHeight": FRAME_SIZE,
                "cols": 4,
                "rows": [
                    "phase1_idle",
                    "phase1_move",
                    "phase2_torn",
                    "phase2_devour",
                    "phase3_eye",
                    "phase3_overdrive",
                ],
            },
            f,
            indent=2,
        )

    # Also save a single 256x256 preview of frame (0,0) in scratch for immediate visual inspection
    grid_to_image(row0[0]).save(r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\scratch\tam_nguyet_p1_256.png")
    print(f"DONE! High-Res sheet ({FRAME_SIZE*4}x{FRAME_SIZE*6}) = {os.path.getsize(sheet_path)}B")


if __name__ == "__main__":
    main()
