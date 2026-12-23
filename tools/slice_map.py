"""
Slice D:/Documents/gametutien/map.jpg (10880x6120) into layered transparent WebP/PNG assets
for multi-plane 2.5D parallax depth and interactive cultivation sect zones.
"""
import json
import os
import cv2
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAP_PATH = os.path.join(ROOT, "map.jpg")
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "map")
PREVIEW_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\scratch"

# Target world dimensions (exact 16:9, half-res of 10880x6120 -> 5440x3060, or 3840x2160)
# 3840x2160 gives super crisp 4K detail while keeping WebP total size small & GPU-friendly (max texture <= 4096).
WORLD_W = 3840
WORLD_H = 2160

# Normalized polygon definitions (0..1000) carefully traced from map_grid.jpg
# Each region includes a tight polygon around the island/structure + bridge connectors.
# Within each polygon, we also do soft cloud/sky chroma+luminance matting near the outer boundary
# so wisps of clouds blend smoothly into transparency instead of hard polygon edges!
REGIONS = [
    {
        "id": "vong-tien-dinh-1",
        "name": "Vọng Tiên Đình · Tây",
        "layer": "far_island",
        "z": 10,
        "bobAmp": 7.0,
        "bobSpeed": 0.9,
        "poly": [(572, 22), (655, 22), (668, 128), (620, 148), (576, 122)],
        "feather": 10,
        "stripOuterSky": True,
    },
    {
        "id": "vong-tien-dinh-3",
        "name": "Vọng Tiên Đình · Đông",
        "layer": "far_island",
        "z": 10,
        "bobAmp": 8.0,
        "bobSpeed": 1.05,
        "poly": [(750, 38), (805, 38), (808, 132), (750, 132)],
        "feather": 10,
        "stripOuterSky": True,
    },
    {
        "id": "vong-tien-dinh-2",
        "name": "Vọng Tiên Đình",
        "layer": "far_island",
        "z": 12,
        "bobAmp": 6.0,
        "bobSpeed": 0.8,
        "poly": [
            (655, 28), (755, 28), (795, 138), (785, 210), (710, 260),
            (695, 310), (655, 310), (645, 225), (582, 240), (576, 195),
            (625, 150), (632, 95)
        ],
        "feather": 12,
        "stripOuterSky": True,
    },
    {
        "id": "tang-kinh-cac",
        "name": "Tàng Kinh Các",
        "layer": "mid_island",
        "z": 20,
        "bobAmp": 3.5,
        "bobSpeed": 0.65,
        "poly": [
            (460, 28), (535, 28), (602, 140), (602, 285), (540, 338),
            (465, 345), (398, 325), (350, 318), (348, 250), (398, 248),
            (400, 145)
        ],
        "feather": 12,
        "stripOuterSky": True,
    },
    {
        "id": "linh-mach-dong",
        "name": "Linh Mạch Động Phủ",
        "layer": "mid_island",
        "z": 22,
        "bobAmp": 2.5,
        "bobSpeed": 0.55,
        "poly": [
            (0, 35), (245, 35), (350, 130), (378, 225), (370, 355),
            (325, 425), (322, 488), (288, 488), (280, 420), (215, 442),
            (130, 405), (55, 445), (0, 430)
        ],
        "feather": 14,
        "stripOuterSky": True,
    },
    {
        "id": "linh-thu-vien",
        "name": "Linh Thú Viên",
        "layer": "mid_island",
        "z": 24,
        "bobAmp": 2.8,
        "bobSpeed": 0.6,
        "poly": [
            (795, 110), (998, 110), (1000, 440), (915, 445), (845, 435),
            (770, 420), (705, 435), (650, 468), (642, 425), (675, 385),
            (658, 310), (710, 255), (785, 185)
        ],
        "feather": 14,
        "stripOuterSky": True,
    },
    {
        "id": "dai-dien",
        "name": "Đại Điện · Sơn Môn",
        "layer": "main_island",
        "z": 35,
        "bobAmp": 1.5,
        "bobSpeed": 0.5,
        "poly": [
            (465, 330), (540, 330), (575, 395), (658, 405), (695, 515),
            (730, 545), (728, 635), (675, 675), (605, 725), (545, 735),
            (455, 735), (395, 725), (325, 675), (272, 635), (272, 545),
            (315, 505), (345, 405), (430, 395)
        ],
        "feather": 12,
        "stripOuterSky": True,
    },
    {
        "id": "dien-vo-truong",
        "name": "Diễn Võ Trường",
        "layer": "main_island",
        "z": 38,
        "bobAmp": 1.8,
        "bobSpeed": 0.55,
        "poly": [
            (795, 418), (935, 418), (985, 510), (985, 670), (910, 735),
            (865, 775), (812, 775), (770, 730), (712, 685), (710, 520)
        ],
        "feather": 12,
        "stripOuterSky": True,
    },
    {
        "id": "luyen-dan-duoc-vien",
        "name": "Luyện Đan Các & Dược Viên",
        "layer": "main_island",
        "z": 40,
        "bobAmp": 1.5,
        "bobSpeed": 0.5,
        "poly": [
            (0, 425), (125, 425), (255, 455), (295, 540), (285, 650),
            (355, 720), (355, 885), (315, 985), (250, 985), (175, 965),
            (65, 965), (0, 935)
        ],
        "feather": 14,
        "stripOuterSky": True,
    },
    {
        "id": "phuong-thi",
        "name": "Phường Thị · Chợ Đen",
        "layer": "main_island",
        "z": 42,
        "bobAmp": 1.6,
        "bobSpeed": 0.52,
        "poly": [
            (675, 705), (765, 705), (890, 725), (965, 765), (975, 910),
            (875, 975), (725, 970), (630, 920), (635, 780)
        ],
        "feather": 14,
        "stripOuterSky": True,
    },
    {
        "id": "son-mon",
        "name": "Cổng Sơn Môn",
        "layer": "front_island",
        "z": 45,
        "bobAmp": 1.2,
        "bobSpeed": 0.48,
        "poly": [
            (445, 730), (555, 730), (645, 815), (655, 925), (620, 1000),
            (380, 1000), (345, 925), (355, 815)
        ],
        "feather": 14,
        "stripOuterSky": True,
    },
]

# Foreground occluders (gate roofs, lintels, side pillars, and front bridge railings)
# Drawn AFTER any entity whose Y < sortY so players walk UNDER gate arches & BEHIND front bridge railings!
OCCLUDERS = [
    {
        "id": "occ-son-mon-gate",
        "sortY": 1872,
        "islandId": "son-mon",
        # Tight roof silhouette + full SƠN MÔN plaque (down to y=1770) + left/right pillars, leaving stairs behind roof visible!
        "polys": [
            [(1840, 1648), (1998, 1648), (2045, 1692), (2135, 1712), (2135, 1768), (1705, 1768), (1705, 1712), (1795, 1692)],
            [(1848, 1764), (1878, 1764), (1878, 1874), (1848, 1874)],
            [(1993, 1764), (2024, 1764), (2024, 1874), (1993, 1874)],
            [(1752, 1764), (1788, 1764), (1788, 1848), (1752, 1848)],
            [(2068, 1764), (2104, 1764), (2104, 1848), (2068, 1848)],
        ],
    },
    {
        "id": "occ-luyen-dan-gate",
        "sortY": 1554,
        "islandId": "luyen-dan-duoc-vien",
        "polys": [
            [(570, 1405), (790, 1405), (790, 1490), (570, 1490)],
            [(600, 1485), (626, 1485), (626, 1556), (600, 1556)],
            [(714, 1485), (740, 1485), (740, 1556), (714, 1556)],
        ],
    },
    {
        "id": "occ-dien-vo-south-gate",
        "sortY": 1534,
        "islandId": "dien-vo-truong",
        "polys": [
            [(3112, 1388), (3338, 1388), (3338, 1468), (3112, 1468)],
            [(3158, 1464), (3184, 1464), (3184, 1536), (3158, 1536)],
            [(3266, 1464), (3292, 1464), (3292, 1536), (3266, 1536)],
        ],
    },
    {
        "id": "occ-dien-vo-north-gate",
        "sortY": 1038,
        "islandId": "dien-vo-truong",
        "polys": [
            [(3112, 898), (3338, 898), (3338, 976), (3112, 976)],
            [(3156, 972), (3182, 972), (3182, 1040), (3156, 1040)],
            [(3268, 972), (3294, 972), (3294, 1040), (3268, 1040)],
        ],
    },
    {
        "id": "occ-bridge-dai-dien-left",
        "sortY": 1278,
        "islandId": "dai-dien",
        "polys": [
            [(1050, 1244), (1120, 1228), (1205, 1220), (1285, 1228), (1355, 1246), (1355, 1288), (1285, 1270), (1205, 1262), (1120, 1270), (1050, 1288)],
        ],
    },
    {
        "id": "occ-bridge-dai-dien-right",
        "sortY": 1278,
        "islandId": "dai-dien",
        "polys": [
            [(2480, 1246), (2550, 1228), (2635, 1220), (2715, 1228), (2785, 1244), (2785, 1288), (2715, 1270), (2635, 1262), (2550, 1270), (2480, 1288)],
        ],
    },
    {
        "id": "occ-bridge-son-mon-left",
        "sortY": 1858,
        "islandId": "son-mon",
        "polys": [
            [(1335, 1815), (1420, 1795), (1505, 1788), (1590, 1795), (1675, 1815), (1675, 1858), (1590, 1838), (1505, 1830), (1420, 1838), (1335, 1858)],
        ],
    },
    {
        "id": "occ-bridge-son-mon-right",
        "sortY": 1858,
        "islandId": "son-mon",
        "polys": [
            [(2165, 1815), (2260, 1795), (2360, 1788), (2460, 1795), (2555, 1815), (2555, 1858), (2460, 1838), (2360, 1830), (2260, 1838), (2165, 1858)],
        ],
    },
]


def build_sky_backdrop(bgr_world: np.ndarray) -> np.ndarray:
    """
    Create a clean 3840x2160 distant sky + misty mountains + cloud-sea backdrop
    without dark inpainting smudges from removed islands.
    """
    h, w = bgr_world.shape[:2]
    sw, sh = 960, 540
    small = cv2.resize(bgr_world, (sw, sh), interpolation=cv2.INTER_AREA)

    # Mask out islands aggressively AND also mask out non-sky dark pixels
    mask = np.zeros((sh, sw), dtype=np.uint8)
    for reg in REGIONS:
        pts = np.array([(int(px * sw / 1000), int(py * sh / 1000)) for px, py in reg["poly"]], dtype=np.int32)
        cv2.fillPoly(mask, [pts], 255)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21))
    mask_dilated = cv2.dilate(mask, kernel, iterations=2)

    # Build a clean vertical sky-to-cloud-sea atmospheric gradient matching map.jpg
    # Top sky: soft azure-blue (BGR ~ 242, 224, 198), mid: misty mountain blue (226, 206, 184), bottom: soft white-blue cloud sea (238, 228, 218)
    y_norm = np.linspace(0.0, 1.0, sh, dtype=np.float32)[:, None, None]
    top_col = np.array([242, 224, 196], dtype=np.float32)
    mid_col = np.array([224, 204, 182], dtype=np.float32)
    bot_col = np.array([236, 226, 214], dtype=np.float32)
    grad = np.where(
        y_norm < 0.45,
        top_col * (1.0 - y_norm / 0.45) + mid_col * (y_norm / 0.45),
        mid_col * (1.0 - (y_norm - 0.45) / 0.55) + bot_col * ((y_norm - 0.45) / 0.55),
    )

    # Blend genuine upper distant mountains/sky (unmasked areas) smoothly onto the clean gradient
    keep = (mask_dilated == 0).astype(np.float32)
    # Only keep bright sky/distant mountain tones (avoid stray edge rock chunks)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV).astype(np.float32)
    is_sky_or_distant = ((hsv[..., 2] > 145) & (hsv[..., 1] < 95)).astype(np.float32)
    keep = keep * is_sky_or_distant
    keep = cv2.GaussianBlur(keep, (31, 31), 0)[..., None]

    # Soften kept sky slightly for depth-of-field parallax
    soft_small = cv2.GaussianBlur(small, (9, 9), 0).astype(np.float32)
    result_small = np.clip(grad * (1.0 - keep * 0.85) + soft_small * (keep * 0.85), 0, 255).astype(np.uint8)
    return cv2.resize(result_small, (w, h), interpolation=cv2.INTER_CUBIC)


def extract_cloud_sprites(bgr_world: np.ndarray):
    """
    Extract real painted cloud wisps from the corner/mid cloud areas of map.jpg
    as transparent RGBA cloud overlays for parallax drifting.
    """
    cloud_boxes = [
        ("cloud-1", (0, 0, 550, 350)),
        ("cloud-2", (3150, 0, 3840, 420)),
        ("cloud-3", (0, 1820, 650, 2160)),
        ("cloud-4", (3200, 1650, 3840, 2160)),
        ("cloud-5", (1300, 480, 1650, 820)),
    ]
    clouds_meta = []
    for cid, (x1, y1, x2, y2) in cloud_boxes:
        crop = bgr_world[y1:y2, x1:x2]
        hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV).astype(np.float32)
        h_c, s_c, v_c = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        # Clouds are bright & low-saturation white/pale blue
        cloud_score = np.clip((v_c - 185.0) / 55.0, 0.0, 1.0) * np.clip((65.0 - s_c) / 45.0, 0.0, 1.0)
        # Soft elliptical vignette so cloud edges fade to 0 seamlessly
        ch, cw = crop.shape[:2]
        yy, xx = np.ogrid[:ch, :cw]
        ny = (yy - ch / 2.0) / (ch / 2.0)
        nx = (xx - cw / 2.0) / (cw / 2.0)
        vignette = np.clip(1.0 - (nx * nx + ny * ny) ** 1.4, 0.0, 1.0)
        alpha = np.clip(cloud_score * vignette * 255.0, 0, 230).astype(np.uint8)
        alpha = cv2.GaussianBlur(alpha, (15, 15), 0)

        rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2BGRA)
        rgba[..., 3] = alpha
        out_path = os.path.join(OUT_DIR, f"{cid}.webp")
        Image.fromarray(cv2.cvtColor(rgba, cv2.COLOR_BGRA2RGBA)).save(out_path, "WEBP", quality=85, method=6)
        clouds_meta.append({"id": cid, "file": f"/assets/map/{cid}.webp", "w": cw, "h": ch})
    return clouds_meta


def strip_outer_sky_and_clouds(crop_bgr: np.ndarray, poly_mask: np.ndarray, feather_px: int) -> np.ndarray:
    """
    Remove pale blue sky / white mist around the outer boundary of an island polygon
    while strictly preserving interior water, cyan formations, white waterfalls, and roofs!
    """
    ch, cw = crop_bgr.shape[:2]
    # Distance from outside of polygon inward (pixels inside polygon have dist > 0)
    dist_in = cv2.distanceTransform(poly_mask, cv2.DIST_L2, 5)

    # Identify outer rim zone (within 56px of polygon border)
    rim_band = (poly_mask > 0) & (dist_in < 56.0)

    hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    s = hsv[..., 1]
    v = hsv[..., 2]

    # Sky/mist characteristics: bright & desaturated OR pale sky blue (B > R+12, not dark roof)
    b, g, r = crop_bgr[..., 0].astype(np.float32), crop_bgr[..., 1].astype(np.float32), crop_bgr[..., 2].astype(np.float32)
    is_pale_mist = ((v > 180) & (s < 65)) | ((v > 170) & (s < 105) & (b > r + 12))

    # Only allow mist/sky removal in the rim band or pixels connected to the outside border!
    seed_bg = (poly_mask == 0)
    candidate_bg = seed_bg | (rim_band & is_pale_mist)

    # Connected component from outside polygon so interior pools/waterfalls are NEVER eaten.
    # IMPORTANT: label 0 in connectedComponents is the foreground (where candidate_bg == 0), so exclude 0!
    num_labels, labels = cv2.connectedComponents(candidate_bg.astype(np.uint8), connectivity=8)
    outside_labels = set(np.unique(labels[poly_mask == 0]))
    outside_labels.discard(0)
    bg_mask = np.isin(labels, list(outside_labels)) | (poly_mask == 0)

    fg_mask = np.where(bg_mask, 0.0, 1.0).astype(np.float32)

    # Soften alpha edge cleanly
    k = max(3, feather_px | 1)
    alpha = cv2.GaussianBlur(fg_mask, (k, k), 0)
    # Slightly tighten semi-transparent fringe to remove white halo
    alpha = np.clip((alpha - 0.15) / 0.85, 0.0, 1.0)
    return (alpha * 255.0).astype(np.uint8)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(PREVIEW_DIR, exist_ok=True)

    print("Loading map.jpg...")
    pil_src = Image.open(MAP_PATH).convert("RGB")
    pil_world = pil_src.resize((WORLD_W, WORLD_H), Image.Resampling.LANCZOS)
    bgr_world = cv2.cvtColor(np.array(pil_world), cv2.COLOR_RGB2BGR)

    print("Building sky & distant mountain backdrop...")
    sky_bgr = build_sky_backdrop(bgr_world)
    sky_path = os.path.join(OUT_DIR, "sky-backdrop.webp")
    Image.fromarray(cv2.cvtColor(sky_bgr, cv2.COLOR_BGR2RGB)).save(sky_path, "WEBP", quality=86, method=6)

    print("Extracting drifting cloud layers...")
    clouds_meta = extract_cloud_sprites(bgr_world)

    manifest = {
        "worldWidth": WORLD_W,
        "worldHeight": WORLD_H,
        "skyBackdrop": "/assets/map/sky-backdrop.webp",
        "clouds": clouds_meta,
        "islands": [],
        "occluders": [],
    }

    # Also render a composite verification image on top of sky_bgr
    composite = Image.fromarray(cv2.cvtColor(sky_bgr, cv2.COLOR_BGR2RGB)).convert("RGBA")

    for reg in sorted(REGIONS, key=lambda r: r["z"]):
        pts = np.array([(int(px * WORLD_W / 1000.0), int(py * WORLD_H / 1000.0)) for px, py in reg["poly"]], dtype=np.int32)
        x, y, w, h = cv2.boundingRect(pts)
        pad = 18
        x1 = max(0, x - pad)
        y1 = max(0, y - pad)
        x2 = min(WORLD_W, x + w + pad)
        y2 = min(WORLD_H, y + h + pad)

        crop_bgr = bgr_world[y1:y2, x1:x2]
        local_pts = pts - np.array([[x1, y1]], dtype=np.int32)
        poly_mask = np.zeros((y2 - y1, x2 - x1), dtype=np.uint8)
        cv2.fillPoly(poly_mask, [local_pts], 255)

        alpha = strip_outer_sky_and_clouds(crop_bgr, poly_mask, reg["feather"])

        # Defringe bright white pixels along very edge (alpha in 1..200)
        rgba = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGBA)
        rgba[..., 3] = alpha

        out_file = f"{reg['id']}.webp"
        out_path = os.path.join(OUT_DIR, out_file)
        pil_island = Image.fromarray(rgba)
        pil_island.save(out_path, "WEBP", quality=88, method=3)

        composite.alpha_composite(pil_island, dest=(x1, y1))

        manifest["islands"].append({
            "id": reg["id"],
            "name": reg["name"],
            "file": f"/assets/map/{out_file}",
            "x": x1,
            "y": y1,
            "w": x2 - x1,
            "h": y2 - y1,
            "z": reg["z"],
            "layer": reg["layer"],
            "bobAmp": reg["bobAmp"],
            "bobSpeed": reg["bobSpeed"],
        })
        print(f"Saved {reg['id']}: {x2-x1}x{y2-y1} at ({x1},{y1})")

    # Slice foreground gate & bridge railing occluders (pixel coords in 3840x2160)
    for occ in OCCLUDERS:
        all_pts = [pt for poly in occ["polys"] for pt in poly]
        xs = [p[0] for p in all_pts]
        ys = [p[1] for p in all_pts]
        x1 = max(0, min(xs) - 4)
        y1 = max(0, min(ys) - 4)
        x2 = min(WORLD_W, max(xs) + 4)
        y2 = min(WORLD_H, max(ys) + 4)

        crop_bgr = bgr_world[y1:y2, x1:x2]
        mask = np.zeros((y2 - y1, x2 - x1), dtype=np.uint8)
        for poly in occ["polys"]:
            local_pts = np.array([(px - x1, py - y1) for px, py in poly], dtype=np.int32)
            cv2.fillPoly(mask, [local_pts], 255)

        # Strip sky/bright clouds on upper gate roof edges if any
        hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
        b_c, r_c = crop_bgr[..., 0].astype(np.float32), crop_bgr[..., 2].astype(np.float32)
        is_sky = (hsv[..., 2] > 180) & (hsv[..., 1] < 85) & (b_c > r_c + 10)
        dist_in = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
        alpha_f = np.where((mask > 0) & ~((dist_in < 14) & is_sky), 1.0, 0.0).astype(np.float32)
        alpha_u8 = (cv2.GaussianBlur(alpha_f, (3, 3), 0) * 255.0).astype(np.uint8)

        rgba = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGBA)
        rgba[..., 3] = alpha_u8
        out_file = f"{occ['id']}.webp"
        Image.fromarray(rgba).save(os.path.join(OUT_DIR, out_file), "WEBP", quality=92, method=3)

        manifest["occluders"].append({
            "id": occ["id"],
            "islandId": occ["islandId"],
            "file": f"/assets/map/{out_file}",
            "x": x1,
            "y": y1,
            "w": x2 - x1,
            "h": y2 - y1,
            "sortY": occ["sortY"],
        })
        print(f"Saved occluder {occ['id']}: {x2-x1}x{y2-y1} sortY={occ['sortY']}")

    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    # Save composite preview for visual inspection
    preview = composite.convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
    preview.save(os.path.join(PREVIEW_DIR, "sliced_composite_preview.jpg"), quality=88)
    print("Done! Composite preview saved.")


if __name__ == "__main__":
    main()
