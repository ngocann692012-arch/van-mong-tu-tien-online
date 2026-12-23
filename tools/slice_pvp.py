"""
Slice D:/Documents/gametutien/pvpmap.jpg (10880x6120) into layered WebP assets
for the PvP Arena (Đấu Trường PvP) including sky backdrop, floating corner islands,
main central arena, and the foreground ĐẤU TRƯỜNG PVP gate occluder.
"""
import json
import os
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes

Image.MAX_IMAGE_PIXELS = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PVP_PATH = os.path.join(ROOT, "pvpmap.jpg")
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "pvp")
PREVIEW_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\scratch"

WORLD_W = 3840
WORLD_H = 2160


def cut_pvp_south_gate(bgr_world: np.ndarray) -> dict:
    """
    Extract the foreground roof + 'ĐẤU TRƯỜNG PVP' plaque + red pillars of the
    bottom PvP gate so characters entering/exiting walk underneath cleanly.
    """
    x1, y1, x2, y2 = 1755, 1848, 2085, 2022
    crop = bgr_world[y1:y2, x1:x2]
    h, w = crop.shape[:2]

    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV).astype(np.float32)
    b, g, r = crop[..., 0].astype(np.float32), crop[..., 1].astype(np.float32), crop[..., 2].astype(np.float32)
    hue, sat, val = hsv[..., 0], hsv[..., 1], hsv[..., 2]

    is_blue_roof = (hue >= 100) & (hue <= 126) & (sat >= 85) & (val >= 40) & (val <= 185) & (b > r + 20)
    is_gold = (hue >= 13) & (hue <= 34) & (sat >= 75) & (val >= 95) & (r > b + 20)
    is_red_pillar = ((hue <= 14) | (hue >= 165)) & (sat >= 65) & (val >= 55) & (r > b + 24)
    yy_idx = np.arange(h)[:, None]
    is_plaque = (yy_idx > h * 0.25) & (sat >= 45) & (val >= 35) & (val <= 120) & (b > r + 12)

    fg_material = is_blue_roof | is_gold | is_red_pillar | is_plaque

    # Arch opening (1876..1964, 1954..2022) keeps full 'ĐẤU TRƯỜNG PVP' plaque intact!
    ax1, ay1, ax2, ay2 = 1876 - x1, 1954 - y1, 1964 - x1, 2022 - y1
    fg_material[ay1:ay2, ax1:ax2] = False
    # Outer left/right wall/grass strips
    fg_material[1954 - y1 :, 0 : 1850 - x1] = False
    fg_material[1954 - y1 :, 1990 - x1 :] = False

    # Explicit plaque + pillar cores
    fg_material[1902 - y1 : 1952 - y1, 1876 - x1 : 1964 - x1] = True
    fg_material[1910 - y1 : 2005 - y1, 1854 - x1 : 1870 - x1] = True
    fg_material[1910 - y1 : 2005 - y1, 1970 - x1 : 1986 - x1] = True

    mask = cv2.morphologyEx(fg_material.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    num_l, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    clean_mask = np.zeros_like(mask)
    if num_l > 1:
        largest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        clean_mask[labels == largest] = 1

    dilated = cv2.dilate(clean_mask, np.ones((5, 5), np.uint8), iterations=1)
    dark_outline = (val < 92) & (dilated > 0) & (clean_mask == 0)
    clean_mask[dark_outline] = 1
    clean_mask = binary_fill_holes(clean_mask).astype(np.uint8)
    clean_mask[ay1:ay2, ax1:ax2] = 0
    clean_mask[1954 - y1 :, 0 : 1850 - x1] = 0
    clean_mask[1954 - y1 :, 1990 - x1 :] = 0

    alpha = np.clip(cv2.GaussianBlur(clean_mask.astype(np.float32) * 255.0, (3, 3), 0), 0, 255).astype(np.uint8)
    rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2RGBA)
    rgba[..., 3] = alpha

    out_file = "occ-pvp-south-gate.webp"
    Image.fromarray(rgba).save(os.path.join(OUT_DIR, out_file), "WEBP", quality=92, method=4)
    return {
        "id": "occ-pvp-south-gate",
        "islandId": "pvp-arena-main",
        "file": f"/assets/pvp/{out_file}",
        "x": x1,
        "y": y1,
        "w": x2 - x1,
        "h": y2 - y1,
        "sortY": 2005,
    }


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(PREVIEW_DIR, exist_ok=True)

    print("Loading pvpmap.jpg...")
    pil_world = Image.open(PVP_PATH).convert("RGB").resize((WORLD_W, WORLD_H), Image.Resampling.LANCZOS)
    bgr_world = cv2.cvtColor(np.array(pil_world), cv2.COLOR_RGB2BGR)

    # Save crisp full-arena base (with subtle atmospheric night-blue sky backdrop for parallax)
    arena_path = os.path.join(OUT_DIR, "pvp-arena-main.webp")
    Image.fromarray(cv2.cvtColor(bgr_world, cv2.COLOR_BGR2RGB)).save(arena_path, "WEBP", quality=90, method=4)

    # Also extract 4 corner floating mini-arenas with subtle hover bobbing for 2.5D life!
    corners = [
        ("pvp-corner-nw", (260, 180, 900, 740)),
        ("pvp-corner-ne", (2940, 180, 3580, 740)),
        ("pvp-corner-sw", (260, 1480, 920, 2060)),
        ("pvp-corner-se", (2920, 1480, 3580, 2060)),
    ]
    floating_overlays = []
    for cid, (x1, y1, x2, y2) in corners:
        crop = bgr_world[y1:y2, x1:x2]
        # Elliptical soft edge so corner overlays blend seamlessly if bobbing
        ch, cw = crop.shape[:2]
        yy, xx = np.ogrid[:ch, :cw]
        nx = (xx - cw / 2.0) / (cw / 2.0)
        ny = (yy - ch / 2.0) / (ch / 2.0)
        vig = np.clip((1.0 - (nx * nx + ny * ny)) * 3.2, 0.0, 1.0)
        rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2BGRA)
        rgba[..., 3] = (vig * 255).astype(np.uint8)
        out_file = f"{cid}.webp"
        Image.fromarray(cv2.cvtColor(rgba, cv2.COLOR_BGRA2RGBA)).save(os.path.join(OUT_DIR, out_file), "WEBP", quality=88, method=4)
        floating_overlays.append({
            "id": cid,
            "file": f"/assets/pvp/{out_file}",
            "x": x1,
            "y": y1,
            "w": x2 - x1,
            "h": y2 - y1,
            "bobAmp": 3.5,
            "bobSpeed": 0.85,
        })

    gate_occ = cut_pvp_south_gate(bgr_world)
    print("PvP South Gate occ saved:", gate_occ["w"], gate_occ["h"])

    manifest = {
        "worldWidth": WORLD_W,
        "worldHeight": WORLD_H,
        "skyBackdrop": "/assets/pvp/pvp-arena-main.webp",
        "clouds": [
            {"id": "cloud-3", "file": "/assets/map/cloud-3.webp", "w": 650, "h": 340},
            {"id": "cloud-4", "file": "/assets/map/cloud-4.webp", "w": 640, "h": 510},
        ],
        "islands": [
            {
                "id": "pvp-arena-main",
                "name": "Đấu Trường PvP · Vân Mộng",
                "file": "/assets/pvp/pvp-arena-main.webp",
                "x": 0,
                "y": 0,
                "w": WORLD_W,
                "h": WORLD_H,
                "z": 10,
                "layer": "main_island",
                "bobAmp": 0,
                "bobSpeed": 0,
            },
            *[{**o, "name": o["id"], "z": 15, "layer": "corner"} for o in floating_overlays],
        ],
        "occluders": [gate_occ],
    }

    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print("PvP map manifest saved!")


if __name__ == "__main__":
    main()
