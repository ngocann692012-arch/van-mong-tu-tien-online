"""
High-precision GrabCut + color/outline silhouette extractor for foreground gates
and bridge balustrades from map.jpg (10880x6120 -> 3840x2160 world coords).
"""
import json
import os
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes

Image.MAX_IMAGE_PIXELS = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP_PATH = os.path.join(ROOT, "map.jpg")
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "map")
PREVIEW_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\scratch"

WORLD_W = 3840
WORLD_H = 2160


def cut_gate_grabcut(bgr_world: np.ndarray, x1: int, y1: int, x2: int, y2: int, arch_open_rect: tuple, side_bg_rects: list, extra_fg_rects: list) -> np.ndarray:
    """
    Precision gate silhouette extractor: keeps ONLY actual gate materials
    (blue roof tiles, gold trim/finials, red wooden pillars, teal brackets, dark signboard)
    plus their dark ink outlines, rejecting 100% of surrounding sky, stairs, grass, sand, and white walls.
    """
    crop = bgr_world[y1:y2, x1:x2]
    h, w = crop.shape[:2]

    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV).astype(np.float32)
    b, g, r = crop[..., 0].astype(np.float32), crop[..., 1].astype(np.float32), crop[..., 2].astype(np.float32)
    hue, sat, val = hsv[..., 0], hsv[..., 1], hsv[..., 2]

    # Gate materials (strictly saturated roof/gold/red/plaque so pale sky & trees NEVER match):
    is_blue_roof = (hue >= 100) & (hue <= 126) & (sat >= 95) & (val >= 42) & (val <= 185) & (b > r + 24)
    is_gold = (hue >= 13) & (hue <= 33) & (sat >= 80) & (val >= 95) & (r > b + 24)
    is_red_pillar = ((hue <= 12) | (hue >= 166)) & (sat >= 70) & (val >= 55) & (r > b + 28)
    # Teal brackets only appear under the lintel (lower 65% of bbox), never above the roof where trees sit!
    yy_idx = np.arange(h)[:, None]
    is_teal = (yy_idx > h * 0.38) & (hue >= 75) & (hue <= 98) & (sat >= 55) & (val >= 55) & (val <= 175) & (g > r + 8)
    is_plaque = (yy_idx > h * 0.30) & (sat >= 55) & (val >= 35) & (val <= 115) & (b > r + 15)

    fg_material = is_blue_roof | is_gold | is_red_pillar | is_teal | is_plaque

    # Explicitly zero out archway opening & background strips before outline dilation
    for (bx1, by1, bx2, by2) in side_bg_rects:
        lx1, ly1 = max(0, bx1 - x1), max(0, by1 - y1)
        lx2, ly2 = min(w, bx2 - x1), min(h, by2 - y1)
        if lx2 > lx1 and ly2 > ly1:
            fg_material[ly1:ly2, lx1:lx2] = False

    ax1, ay1, ax2, ay2 = arch_open_rect
    fg_material[max(0, ay1 - y1):min(h, ay2 - y1), max(0, ax1 - x1):min(w, ax2 - x1)] = False

    # Add interior plaque/pillar cores explicitly
    for (fx1, fy1, fx2, fy2) in extra_fg_rects:
        lx1, ly1 = max(0, fx1 - x1), max(0, fy1 - y1)
        lx2, ly2 = min(w, fx2 - x1), min(h, fy2 - y1)
        if lx2 > lx1 and ly2 > ly1:
            fg_material[ly1:ly2, lx1:lx2] = True

    # Morphological closing (3x3) seals 1px gaps inside roof tiles/plaques without expanding outward
    mask = cv2.morphologyEx(fg_material.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))

    # Keep ONLY the single largest connected component (the gate itself!)
    num_l, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    clean_mask = np.zeros_like(mask)
    if num_l > 1:
        largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        clean_mask[labels == largest] = 1

    # Add 2px dark ink outline pixels strictly touching the gate silhouette
    dilated = cv2.dilate(clean_mask, np.ones((5, 5), np.uint8), iterations=1)
    dark_outline = (val < 95) & (dilated > 0) & (clean_mask == 0)
    clean_mask[dark_outline] = 1

    # Fill any enclosed dark shadow holes under roof eaves/lintel (e.g. above SƠN MÔN plaque)
    clean_mask = binary_fill_holes(clean_mask).astype(np.uint8)

    # Re-mask archway floor & background strips so openings stay 100% hollow
    for (bx1, by1, bx2, by2) in side_bg_rects:
        lx1, ly1 = max(0, bx1 - x1), max(0, by1 - y1)
        lx2, ly2 = min(w, bx2 - x1), min(h, by2 - y1)
        if lx2 > lx1 and ly2 > ly1:
            clean_mask[ly1:ly2, lx1:lx2] = 0
    clean_mask[max(0, ay1 - y1):min(h, ay2 - y1), max(0, ax1 - x1):min(w, ax2 - x1)] = 0

    alpha = cv2.GaussianBlur(clean_mask.astype(np.float32) * 255.0, (3, 3), 0)
    alpha = np.clip(alpha, 0, 255).astype(np.uint8)

    rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2RGBA)
    rgba[..., 3] = alpha
    return rgba


def cut_bridge_railing(bgr_world: np.ndarray, x1: int, y1: int, x2: int, y2: int, poly_pts: list) -> np.ndarray:
    """
    Tightly mask the curved front stone balustrade of a bridge, stripping blue sky/cloud beneath the curve.
    """
    crop = bgr_world[y1:y2, x1:x2]
    h, w = crop.shape[:2]
    mask = np.zeros((h, w), dtype=np.uint8)
    local = np.array([(px - x1, py - y1) for px, py in poly_pts], dtype=np.int32)
    cv2.fillPoly(mask, [local], 255)

    # Strip any pale blue sky/white mist under the arch
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV).astype(np.float32)
    b_c, r_c = crop[..., 0].astype(np.float32), crop[..., 2].astype(np.float32)
    is_sky = ((hsv[..., 2] > 180) & (hsv[..., 1] < 80) & (b_c > r_c + 8))
    dist_in = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    keep = (mask > 0) & ~((dist_in < 10) & is_sky)
    alpha = np.clip(cv2.GaussianBlur(keep.astype(np.float32) * 255.0, (3, 3), 0), 0, 255).astype(np.uint8)

    rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2RGBA)
    rgba[..., 3] = alpha
    return rgba


def main():
    print("Loading map.jpg for precision gate & bridge slicing...")
    pil_world = Image.open(MAP_PATH).convert("RGB").resize((WORLD_W, WORLD_H), Image.Resampling.LANCZOS)
    bgr_world = cv2.cvtColor(np.array(pil_world), cv2.COLOR_RGB2BGR)

    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    gates = [
        {
            "id": "occ-son-mon-gate",
            "islandId": "son-mon",
            "sortY": 1872,
            "bbox": (1704, 1635, 2142, 1874),
            "arch_open": (1874, 1770, 1994, 1874),
            "side_bg": [
                (1704, 1635, 1838, 1708),   # Top-left sky/stairs/banner above side roof
                (2002, 1635, 2142, 1682),   # Top-right banner pole & stairs above upper eave
                (2014, 1635, 2142, 1708),   # Top-right sky/stairs/banner above side roof
                (1704, 1765, 1760, 1874),   # Outer left white wall/grass
                (1782, 1765, 1852, 1874),   # Left side bay opening
                (2014, 1765, 2076, 1874),   # Right side bay opening
                (2098, 1765, 2142, 1874),   # Outer right white wall/grass
            ],
            "extra_fg": [
                (1856, 1735, 1871, 1866),   # Left main red pillar
                (1997, 1735, 2011, 1866),   # Right main red pillar
                (1764, 1758, 1778, 1840),   # Far-left pillar
                (2080, 1758, 2094, 1840),   # Far-right pillar
                (1886, 1728, 1984, 1765),   # SƠN MÔN plaque
            ],
        },
        {
            "id": "occ-luyen-dan-gate",
            "islandId": "luyen-dan-duoc-vien",
            "sortY": 1554,
            "bbox": (568, 1404, 792, 1558),
            "arch_open": (626, 1490, 718, 1558),
            "side_bg": [
                (568, 1404, 610, 1445),
                (745, 1404, 792, 1445),
                (568, 1490, 604, 1558),
                (736, 1490, 792, 1558),
            ],
            "extra_fg": [
                (605, 1465, 625, 1550),
                (718, 1465, 736, 1550),
            ],
        },
        {
            "id": "occ-dien-vo-south-gate",
            "islandId": "dien-vo-truong",
            "sortY": 1534,
            "bbox": (3112, 1386, 3338, 1538),
            "arch_open": (3178, 1470, 3268, 1538),
            "side_bg": [
                (3112, 1386, 3155, 1425),
                (3295, 1386, 3338, 1425),
                (3112, 1468, 3160, 1538),
                (3288, 1468, 3338, 1538),
            ],
            "extra_fg": [
                (3163, 1445, 3175, 1528),
                (3272, 1445, 3284, 1528),
            ],
        },
        {
            "id": "occ-dien-vo-north-gate",
            "islandId": "dien-vo-truong",
            "sortY": 1038,
            "bbox": (3112, 896, 3338, 1042),
            "arch_open": (3180, 976, 3272, 1042),
            "side_bg": [
                (3112, 896, 3338, 912),    # Trees/sky right above north roof
                (3112, 896, 3155, 935),
                (3295, 896, 3338, 935),
                (3112, 974, 3160, 1042),
                (3290, 974, 3338, 1042),
            ],
            "extra_fg": [
                (3162, 955, 3178, 1034),
                (3272, 955, 3288, 1034),
            ],
        },
    ]

    # Keep ONLY gate occluders (never slice bridges — characters walk cleanly over bridge decks!)
    bridges = []

    new_occluders = []

    # Preview montage on dark slate background so we can visually inspect every gate!
    montage = Image.new("RGBA", (1100, 620), (42, 48, 60, 255))
    mx, my = 20, 20

    for g in gates:
        x1, y1, x2, y2 = g["bbox"]
        rgba = cut_gate_grabcut(bgr_world, x1, y1, x2, y2, g["arch_open"], g["side_bg"], g["extra_fg"])
        pil = Image.fromarray(rgba)
        out_file = f"{g['id']}.webp"
        pil.save(os.path.join(OUT_DIR, out_file), "WEBP", quality=92, method=4)
        new_occluders.append({
            "id": g["id"],
            "islandId": g["islandId"],
            "file": f"/assets/map/{out_file}",
            "x": x1,
            "y": y1,
            "w": x2 - x1,
            "h": y2 - y1,
            "sortY": g["sortY"],
        })
        montage.alpha_composite(pil, dest=(mx, my))
        mx += (x2 - x1) + 24
        if mx > 800:
            mx = 20
            my += 260
        print(f"GrabCut Gate {g['id']}: {x2-x1}x{y2-y1}")

    for b in bridges:
        xs = [p[0] for p in b["poly"]]
        ys = [p[1] for p in b["poly"]]
        x1, y1, x2, y2 = min(xs) - 2, min(ys) - 2, max(xs) + 2, max(ys) + 2
        rgba = cut_bridge_railing(bgr_world, x1, y1, x2, y2, b["poly"])
        pil = Image.fromarray(rgba)
        out_file = f"{b['id']}.webp"
        pil.save(os.path.join(OUT_DIR, out_file), "WEBP", quality=92, method=4)
        new_occluders.append({
            "id": b["id"],
            "islandId": b["islandId"],
            "file": f"/assets/map/{out_file}",
            "x": x1,
            "y": y1,
            "w": x2 - x1,
            "h": y2 - y1,
            "sortY": b["sortY"],
        })
        print(f"Bridge Railing {b['id']}: {x2-x1}x{y2-y1}")

    manifest["occluders"] = new_occluders
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    os.makedirs(PREVIEW_DIR, exist_ok=True)
    montage.convert("RGB").save(os.path.join(PREVIEW_DIR, "gates_grabcut_preview.jpg"), quality=92)
    print("Saved gates_grabcut_preview.jpg")


if __name__ == "__main__":
    main()
