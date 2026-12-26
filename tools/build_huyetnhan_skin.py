"""
1:1 Pixel-Art Tracer & High-FPS Smooth VFX Builder for Special SSS Skin:
  Skin: Thần Toán · Huyết Nhãn [SSS] (special_huyetnhan)
  Weapon: Huyết Bài · Thiên Cơ (huyet_bai)

Outputs:
  - Appends/Updates Row 10 in client/public/assets/sprites/cultivator_sheet.png & .json
  - client/public/assets/sprites/huyetnhan_portrait.png (64x64 crisp traced portrait)
  - client/public/assets/sprites/huyetnhan_vfx_sheet.png & .json (smooth 8-frame high-FPS VFX rows)
  - Preview image in artifact directory for visual QA
"""
import json
import math
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from build_yui_skin import animate_vertical_walk_feet, paste_aligned

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "sprites")
UPLOAD_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded"
ARTIFACT_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c"

REF_SHEET = os.path.join(UPLOAD_DIR, "media_1798284582819_07cde702.jpg")
REF_VFX = os.path.join(UPLOAD_DIR, "media_1798284600869_0655ddd7.jpg")

# Hand-curated authentic Thần Toán · Huyết Nhãn pixel palette (sampled from ref swatches)
CHAR_PALETTE = [
    (22, 8, 18),     # deep plum-black outline
    (46, 14, 28),    # dark wine hair shadow
    (82, 20, 40),    # dark crimson hair / inner cloak
    (128, 26, 48),   # deep blood robe
    (178, 36, 62),   # mid crimson robe
    (226, 56, 84),   # bright scarlet highlight
    (255, 118, 134), # blazing pink-red rim
    (255, 224, 204), # pale skin highlight
    (234, 178, 152), # warm skin mid
    (184, 122, 102), # skin shadow
    (252, 220, 120), # bright gold coin veil
    (216, 154, 62),  # antique gold coin mid
    (148, 88, 36),   # gold coin shadow
    (246, 236, 226), # ivory inner robe / mahjong tile
    (196, 172, 166), # ivory shadow
    (96, 52, 74),    # muted purple sash shadow
]
CHAR_PAL_ARR = np.array(CHAR_PALETTE, dtype=float)

VFX_PALETTE = [
    (255, 244, 240), # pure hot core
    (255, 176, 186), # rose-white glow
    (255, 84, 112),  # bright crimson energy
    (228, 30, 66),   # vivid blood red
    (168, 16, 44),   # deep crimson
    (102, 10, 32),   # dark wine
    (52, 6, 22),     # void shadow crimson
    (252, 214, 118), # gold talisman gleam
    (244, 232, 222), # mahjong ivory
    (184, 148, 144), # mahjong shade
]
VFX_PAL_ARR = np.array(VFX_PALETTE, dtype=float)


def quantize_rgb(rgb: np.ndarray, pal_arr: np.ndarray) -> np.ndarray:
    """Vectorized perceptual nearest-color quantization."""
    flat = rgb.reshape(-1, 3).astype(float)
    dr = flat[:, None, 0] - pal_arr[None, :, 0]
    dg = flat[:, None, 1] - pal_arr[None, :, 1]
    db = flat[:, None, 2] - pal_arr[None, :, 2]
    dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11
    idx = np.argmin(dist, axis=1)
    return pal_arr[idx].astype(np.uint8).reshape(rgb.shape)


def extract_fg_floodfill(crop_rgb: np.ndarray, bg_thresh: float = 28.0) -> np.ndarray:
    h, w, _ = crop_rgb.shape
    border = np.concatenate([crop_rgb[0, :], crop_rgb[-1, :], crop_rgb[:, 0], crop_rgb[:, -1]], axis=0)
    bg = np.median(border, axis=0).astype(float)
    diff = np.sqrt(np.sum((crop_rgb.astype(float) - bg) ** 2, axis=2))
    # Also mark neon-magenta panel border artifacts if any near edge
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


def trace_char_sprite(sheet_arr: np.ndarray, box, target_h: int = 44, bg_thresh: float = 26.0) -> Image.Image:
    x0, y0, x1, y1 = box
    crop = sheet_arr[y0:y1, x0:x1]
    fg = extract_fg_floodfill(crop, bg_thresh=bg_thresh)
    ys, xs = np.where(fg)
    if len(xs) == 0:
        return Image.new("RGBA", (24, target_h), (0, 0, 0, 0))
    crop = crop[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    fg = fg[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

    rgba = np.zeros((crop.shape[0], crop.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = crop
    rgba[:, :, 3] = np.where(fg, 255, 0)

    sh, sw = crop.shape[:2]
    tw = max(14, min(52, round(sw * (target_h / max(1, sh)))))
    # Downscale with LANCZOS for clean proportions then hard-alpha & quantize to crisp pixel art
    pil_scaled = Image.fromarray(rgba, "RGBA").resize((tw, target_h), Image.Resampling.LANCZOS)
    s_arr = np.array(pil_scaled)
    alpha = s_arr[:, :, 3] >= 115
    q_rgb = quantize_rgb(s_arr[:, :, :3], CHAR_PAL_ARR)

    # Remove isolated 1-pixel stray specks
    cleaned = alpha.copy()
    for y in range(target_h):
        for x in range(tw):
            if alpha[y, x]:
                nb = 0
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < target_h and 0 <= nx < tw and alpha[ny, nx]:
                        nb += 1
                if nb == 0:
                    cleaned[y, x] = False

    out = np.zeros((target_h, tw, 4), dtype=np.uint8)
    out[:, :, :3] = q_rgb
    out[:, :, 3] = np.where(cleaned, 255, 0)
    return Image.fromarray(out, "RGBA")


def trace_portrait(sheet_arr: np.ndarray) -> Image.Image:
    # Inner portrait content inside the magenta frame on the left of Image 1
    crop = sheet_arr[118:536, 18:340]
    # Center-square crop biased upward so head + coin veil + shoulders fill 64x64 heroically
    h, w, _ = crop.shape
    side = min(h, w)
    crop_sq = crop[0:side, (w - side) // 2:(w - side) // 2 + side]
    small = Image.fromarray(crop_sq, "RGB").resize((64, 64), Image.Resampling.LANCZOS)
    q_rgb = quantize_rgb(np.array(small), CHAR_PAL_ARR)
    out = Image.fromarray(q_rgb, "RGB").convert("RGBA")
    # Crisp crimson-gold pixel frame rim
    d = ImageDraw.Draw(out)
    d.rectangle([0, 0, 63, 63], outline=(22, 8, 18, 255))
    d.rectangle([1, 1, 62, 62], outline=(178, 36, 62, 255))
    return out


def extract_vfx_glow_sprite(arr: np.ndarray, box, out_size=(128, 128), min_lum: int = 24, keep_aspect: bool = True) -> Image.Image:
    """Extract crimson/gold glowing VFX from dark background with smooth alpha matting + pixel quantization."""
    x0, y0, x1, y1 = box
    crop = arr[y0:y1, x0:x1].astype(float)
    # Subtract dark plum backdrop (~16, 4, 14)
    bg = np.array([17.0, 5.0, 16.0])
    diff = np.maximum(0.0, crop - bg)
    # Perceptual energy intensity (crimson red + gold + ivory)
    energy = np.maximum(diff[:, :, 0], np.maximum(diff[:, :, 1] * 1.15, diff[:, :, 2] * 0.9))
    alpha = np.clip((energy - min_lum) / 95.0, 0.0, 1.0)
    # Smooth power curve so soft dark haze disappears cleanly while glows stay rich
    alpha = np.power(alpha, 1.15)
    # Remove magenta panel border lines if near outer 3px
    alpha[:3, :] = 0
    alpha[-3:, :] = 0
    alpha[:, :3] = 0
    alpha[:, -3:] = 0

    ys, xs = np.where(alpha > 0.14)
    if len(xs) == 0:
        return Image.new("RGBA", out_size, (0, 0, 0, 0))
    pad = 4
    y_a, y_b = max(0, ys.min() - pad), min(crop.shape[0], ys.max() + pad + 1)
    x_a, x_b = max(0, xs.min() - pad), min(crop.shape[1], xs.max() + pad + 1)
    sub_rgb = np.clip(crop[y_a:y_b, x_a:x_b], 0, 255).astype(np.uint8)
    sub_a = (alpha[y_a:y_b, x_a:x_b] * 255.0).astype(np.uint8)

    # Quantize foreground color slightly toward authentic crimson/gold/ivory VFX palette (blend 65% quantized + 35% original for vibrant glow)
    q_rgb = quantize_rgb(sub_rgb, VFX_PAL_ARR)
    blended_rgb = np.clip(q_rgb.astype(float) * 0.65 + sub_rgb.astype(float) * 0.35, 0, 255).astype(np.uint8)

    rgba = np.dstack([blended_rgb, sub_a])
    pil = Image.fromarray(rgba, "RGBA")
    ow, oh = out_size
    if keep_aspect:
        scale = min((ow - 8) / max(1, pil.width), (oh - 8) / max(1, pil.height))
        nw, nh = max(4, int(round(pil.width * scale))), max(4, int(round(pil.height * scale)))
        # Pixel-art stepped scale: downscale to half-res pixel grid then nearest-neighbor up for crisp pixel aesthetic!
        px_w, px_h = max(4, nw // 2), max(4, nh // 2)
        pil_px = pil.resize((px_w, px_h), Image.Resampling.BILINEAR).resize((nw, nh), Image.Resampling.NEAREST)
        canvas = Image.new("RGBA", out_size, (0, 0, 0, 0))
        canvas.alpha_composite(pil_px, ((ow - nw) // 2, (oh - nh) // 2))
        return canvas
    return pil.resize(out_size, Image.Resampling.BILINEAR)


def blend_vfx_frames(a: Image.Image, b: Image.Image, t: float, scale_boost: float = 1.0, rot_deg: float = 0.0, dx: int = 0, dy: int = 0) -> Image.Image:
    """Create smooth intermediate animation frame between two keyframes with optional motion transform."""
    aa = np.array(a, dtype=float)
    bb = np.array(b, dtype=float)
    mix = np.zeros_like(aa)
    mix[:, :, :3] = aa[:, :, :3] * (1.0 - t) + bb[:, :, :3] * t
    mix[:, :, 3] = np.clip(aa[:, :, 3] * (1.0 - t) + bb[:, :, 3] * t * 1.05, 0, 255)
    img = Image.fromarray(mix.astype(np.uint8), "RGBA")
    if abs(rot_deg) > 0.1 or abs(scale_boost - 1.0) > 0.01 or dx != 0 or dy != 0:
        w, h = img.size
        if abs(scale_boost - 1.0) > 0.01:
            nw, nh = max(4, int(round(w * scale_boost))), max(4, int(round(h * scale_boost)))
            scaled = img.resize((nw, nh), Image.Resampling.NEAREST)
            tmp = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            tmp.alpha_composite(scaled, ((w - nw) // 2 + dx, (h - nh) // 2 + dy))
            img = tmp
        elif dx != 0 or dy != 0:
            tmp = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            tmp.alpha_composite(img, (dx, dy))
            img = tmp
        if abs(rot_deg) > 0.1:
            img = img.rotate(rot_deg, resample=Image.Resampling.NEAREST, expand=False)
    return img


def draw_mahjong_board(cell: Image.Image, cx: int, y: int, frame: int):
    """Floating glowing ivory & crimson Mahjong tile '南' under feet during Ngự Kiếm."""
    d = ImageDraw.Draw(cell)
    # Dark outline
    d.rectangle([cx - 13, y, cx + 13, y + 6], fill=(22, 8, 18, 255))
    # Ivory tile face
    d.rectangle([cx - 12, y + 1, cx + 12, y + 5], fill=(246, 236, 226, 255))
    # Crimson bevel bottom
    d.rectangle([cx - 12, y + 4, cx + 12, y + 5], fill=(178, 36, 62, 255))
    # Tiny crimson rune mark in center
    d.rectangle([cx - 3, y + 2, cx + 3, y + 3], fill=(226, 56, 84, 255))
    # Pulsing crimson blood-mist aura beneath
    gw = [9, 12, 14, 11][frame % 4]
    d.line([(cx - gw, y + 7), (cx + gw, y + 7)], fill=(255, 72, 102, 220))
    d.line([(cx - gw + 3, y + 8), (cx + gw - 3, y + 8)], fill=(252, 214, 118, 200))


def draw_orbiting_tiles_and_eye(cell: Image.Image, cx: int, cy: int, frame: int, big_eye: bool = False):
    """Floating Mahjong fortune tiles + crimson eye aura for meditate / breakthrough."""
    d = ImageDraw.Draw(cell)
    if big_eye:
        # Glowing crimson Eye of Destiny behind character during breakthrough
        r = [14, 16, 18, 16][frame % 4]
        d.ellipse([cx - r, cy - 18 - r // 2, cx + r, cy - 18 + r // 2], outline=(255, 72, 102, 235), width=2)
        d.ellipse([cx - 4, cy - 22, cx + 4, cy - 14], fill=(255, 224, 140, 255), outline=(226, 56, 84, 255))
    for i in range(4):
        ang = (frame * 0.78) + i * (math.pi / 2)
        tx = int(round(cx + math.cos(ang) * 19))
        ty = int(round(cy + math.sin(ang) * 7))
        d.rectangle([tx - 3, ty - 4, tx + 3, ty + 4], fill=(246, 236, 226, 255), outline=(22, 8, 18, 255))
        d.rectangle([tx - 1, ty - 2, tx + 1, ty + 1], fill=(226, 56, 84, 255))


def build_skin_and_vfx():
    sheet_arr = np.array(Image.open(REF_SHEET).convert("RGB"))
    vfx_arr = np.array(Image.open(REF_VFX).convert("RGB"))

    # 1. Trace all character poses cleanly from Image 1 exact bounding boxes (tight y-bounds exclude Vietnamese labels!)
    poses = {
        "down": trace_char_sprite(sheet_arr, (792, 42, 872, 146), target_h=44),
        "right": trace_char_sprite(sheet_arr, (980, 42, 1060, 146), target_h=44),
        "up": trace_char_sprite(sheet_arr, (1162, 42, 1242, 146), target_h=44),
        "idle_0": trace_char_sprite(sheet_arr, (812, 240, 898, 336), target_h=44),
        "idle_1": trace_char_sprite(sheet_arr, (932, 240, 1016, 336), target_h=44),
        "idle_2": trace_char_sprite(sheet_arr, (1168, 240, 1255, 336), target_h=44),
        "idle_3": trace_char_sprite(sheet_arr, (1408, 240, 1492, 336), target_h=44),
        "walk_0": trace_char_sprite(sheet_arr, (798, 434, 878, 520), target_h=43),
        "walk_1": trace_char_sprite(sheet_arr, (888, 434, 970, 520), target_h=43),
        "walk_2": trace_char_sprite(sheet_arr, (980, 434, 1062, 520), target_h=43),
        "walk_3": trace_char_sprite(sheet_arr, (1164, 434, 1246, 520), target_h=43),
        "walk_4": trace_char_sprite(sheet_arr, (1256, 434, 1336, 520), target_h=43),
        "walk_5": trace_char_sprite(sheet_arr, (1438, 434, 1515, 520), target_h=43),
        "atk_0": trace_char_sprite(sheet_arr, (924, 616, 1002, 712), target_h=44),
        "atk_1": trace_char_sprite(sheet_arr, (1154, 612, 1244, 712), target_h=44),
        "atk_2": trace_char_sprite(sheet_arr, (1276, 594, 1394, 712), target_h=46),
        "atk_3": trace_char_sprite(sheet_arr, (1398, 592, 1514, 712), target_h=46),
    }

    def render_cell(anim: str, direction: str, frame: int) -> Image.Image:
        cell = Image.new("RGBA", (56, 56), (0, 0, 0, 0))
        if anim == "idle":
            if direction == "down":
                paste_aligned(cell, poses[f"idle_{frame % 4}"], foot_y=50)
            elif direction == "up":
                paste_aligned(cell, poses["up"], foot_y=50 + [0, 0, 1, 0][frame % 4])
            else:
                paste_aligned(cell, poses["right"], foot_y=50 + [0, 0, 1, 0][frame % 4])
            return cell
        if anim == "walk":
            if direction == "side":
                paste_aligned(cell, poses[f"walk_{frame % 6}"], foot_y=50 + [0, -1, 0, 0, -1, 0][frame % 6])
            elif direction == "up":
                spr = animate_vertical_walk_feet(poses["up"], frame)
                paste_aligned(cell, spr, foot_y=50 + [0, -1, 0, 0, -1, 0][frame % 6])
            else:
                spr = animate_vertical_walk_feet(poses["down"], frame)
                paste_aligned(cell, spr, foot_y=50 + [0, -1, 0, 0, -1, 0][frame % 6])
            return cell
        if anim == "meditate":
            hover = [0, -1, -2, -1][frame % 4]
            draw_orbiting_tiles_and_eye(cell, 28, 36 + hover, frame, big_eye=False)
            paste_aligned(cell, poses[f"idle_{frame % 4}"], foot_y=47 + hover)
            return cell
        if anim == "ngukiem":
            hover = [0, -2, -3, -1][frame % 4]
            draw_mahjong_board(cell, 28, 45 + hover, frame)
            spr = poses["up"] if direction == "up" else (poses["right"] if direction == "side" else poses["down"])
            paste_aligned(cell, spr, foot_y=45 + hover)
            return cell
        if anim == "cast":
            paste_aligned(cell, poses[f"atk_{frame % 4}"], foot_y=50)
            return cell
        # breakthrough
        hover = [-2, -4, -5, -3][frame % 4]
        draw_orbiting_tiles_and_eye(cell, 28, 34 + hover, frame, big_eye=True)
        paste_aligned(cell, poses[f"idle_{frame % 4}"], foot_y=47 + hover)
        return cell

    # 2. Update cultivator_sheet.png (append/update Row 10 for special_huyetnhan)
    sheet_path = os.path.join(OUT_DIR, "cultivator_sheet.png")
    json_path = os.path.join(OUT_DIR, "cultivator_sheet.json")
    cur_sheet = Image.open(sheet_path).convert("RGBA")
    with open(json_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    row_idx = 10
    needed_h = (row_idx + 1) * 56
    if cur_sheet.height < needed_h:
        new_sheet = Image.new("RGBA", (cur_sheet.width, needed_h), (0, 0, 0, 0))
        new_sheet.paste(cur_sheet, (0, 0))
        cur_sheet = new_sheet
    else:
        # Clear row 10 cleanly
        clear_row = Image.new("RGBA", (cur_sheet.width, 56), (0, 0, 0, 0))
        cur_sheet.paste(clear_row, (0, row_idx * 56))

    seq_spec = [
        ("idle", "down", 4),
        ("idle", "up", 4),
        ("idle", "side", 4),
        ("walk", "down", 6),
        ("walk", "up", 6),
        ("walk", "side", 6),
        ("meditate", "down", 4),
        ("ngukiem", "down", 4),
        ("ngukiem", "up", 4),
        ("ngukiem", "side", 4),
        ("cast", "down", 4),
        ("breakthrough", "down", 4),
    ]
    col = 0
    for anim, direction, count in seq_spec:
        for fi in range(count):
            cell = render_cell(anim, direction, fi)
            cur_sheet.paste(cell, (col * 56, row_idx * 56))
            col += 1

    cur_sheet.save(sheet_path)
    if not any(s.get("id") == "special_huyetnhan" for s in meta["skins"]):
        meta["skins"].append({
            "id": "special_huyetnhan",
            "label": "Thần Toán · Huyết Nhãn [SSS]",
            "gender": "male",
            "adminOnly": True,
        })
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)

    # 3. Save crisp 64x64 portrait
    portrait = trace_portrait(sheet_arr)
    portrait.save(os.path.join(OUT_DIR, "huyetnhan_portrait.png"))

    # 4. Build HIGH-FPS SMOOTH 8-FRAME VFX SPRITE SHEET (1024 x 672)
    # Rows 0..3: 8 frames x 128x128 = 1024x512
    # Row 4 (Ultimate Thần Long · Huyết Ảnh): 4 wide cinema keyframes + 4 interpolated frames = 8 frames x 256x160?
    # Keep atlas compact (1024 wide): 8 frames of 128x128 for rows 0..3, and 8 frames of 192x128 (or 2 rows of 4 x 256x160 = 1024x320)!
    # Total atlas: 1024 x 832 (fast GPU upload, super crisp!)
    vfx_atlas = Image.new("RGBA", (1024, 832), (0, 0, 0, 0))

    # Keyframes from Image 2 (1536x1024):
    # Skill 1 (Huyết Trảo) box ~(18, 92..282, x=24..505): 3 stages
    k_trao_1 = extract_vfx_glow_sprite(vfx_arr, (180, 175, 320, 275), (128, 128), min_lum=20)
    k_trao_2 = extract_vfx_glow_sprite(vfx_arr, (335, 165, 495, 278), (128, 128), min_lum=20)
    # Skill 5 (Dòng Huyết) spinning blood scythes ~(515..1015, y=365..505)
    k_dong_1 = extract_vfx_glow_sprite(vfx_arr, (612, 388, 718, 488), (128, 128), min_lum=20)
    k_dong_2 = extract_vfx_glow_sprite(vfx_arr, (718, 378, 845, 492), (128, 128), min_lum=20)
    k_dong_3 = extract_vfx_glow_sprite(vfx_arr, (845, 368, 1005, 498), (128, 128), min_lum=20)

    # Row 0 (huyet_trao): 8 smooth frames combining Huyết Trảo -> Dòng Huyết crescent rip!
    row0 = [
        blend_vfx_frames(k_trao_1, k_trao_1, 0.0, scale_boost=0.68, rot_deg=-18, dx=-10),
        blend_vfx_frames(k_trao_1, k_trao_2, 0.22, scale_boost=0.88, rot_deg=-8),
        blend_vfx_frames(k_trao_1, k_trao_2, 0.65, scale_boost=1.02, rot_deg=2),
        k_trao_2,
        blend_vfx_frames(k_trao_2, k_dong_2, 0.48, scale_boost=1.06, rot_deg=8),
        blend_vfx_frames(k_dong_2, k_dong_3, 0.55, scale_boost=1.08, rot_deg=14),
        k_dong_3,
        blend_vfx_frames(k_dong_3, Image.new("RGBA", (128, 128), (0, 0, 0, 0)), 0.52, scale_boost=1.14, rot_deg=22),
    ]

    # Row 1 (huyet_lien): Skill 3 (Huyết Liên spikes) + Skill 7 (Thập Tự Huyết cross-explosion) -> 8 smooth frames!
    k_lien_1 = extract_vfx_glow_sprite(vfx_arr, (1055, 185, 1164, 280), (128, 128), min_lum=22)
    k_lien_2 = extract_vfx_glow_sprite(vfx_arr, (1186, 170, 1316, 280), (128, 128), min_lum=22)
    k_lien_3 = extract_vfx_glow_sprite(vfx_arr, (1334, 160, 1492, 280), (128, 128), min_lum=22)
    k_cross_1 = extract_vfx_glow_sprite(vfx_arr, (188, 592, 322, 700), (128, 128), min_lum=24)
    k_cross_2 = extract_vfx_glow_sprite(vfx_arr, (338, 578, 494, 700), (128, 128), min_lum=24)
    row1 = [
        blend_vfx_frames(k_lien_1, k_lien_1, 0.0, scale_boost=0.72),
        blend_vfx_frames(k_lien_1, k_lien_2, 0.45, scale_boost=0.90),
        k_lien_2,
        blend_vfx_frames(k_lien_2, k_lien_3, 0.50, scale_boost=1.02),
        k_lien_3,
        blend_vfx_frames(k_lien_3, k_cross_1, 0.52, scale_boost=1.04),
        k_cross_2,
        blend_vfx_frames(k_cross_2, Image.new("RGBA", (128, 128), (0, 0, 0, 0)), 0.50, scale_boost=1.10),
    ]

    # Row 2 (huyet_an_nhan_gioi): Skill 4 (Huyết Ấn · Nhãn Giới) + Image 1 Eye Sigil -> 8 smooth frames!
    k_eye_1 = extract_vfx_glow_sprite(vfx_arr, (34, 390, 150, 492), (128, 128), min_lum=22)
    k_eye_2 = extract_vfx_glow_sprite(vfx_arr, (176, 380, 312, 492), (128, 128), min_lum=22)
    k_eye_3 = extract_vfx_glow_sprite(vfx_arr, (330, 370, 492, 496), (128, 128), min_lum=22)
    k_eye_big = extract_vfx_glow_sprite(sheet_arr, (1142, 786, 1276, 956), (128, 128), min_lum=24)
    row2 = [
        blend_vfx_frames(k_eye_1, k_eye_1, 0.0, scale_boost=0.65),
        k_eye_1,
        blend_vfx_frames(k_eye_1, k_eye_2, 0.50, scale_boost=0.95),
        k_eye_2,
        blend_vfx_frames(k_eye_2, k_eye_3, 0.48, scale_boost=1.02),
        k_eye_3,
        blend_vfx_frames(k_eye_3, k_eye_big, 0.42, scale_boost=1.06),
        blend_vfx_frames(k_eye_3, Image.new("RGBA", (128, 128), (0, 0, 0, 0)), 0.46, scale_boost=1.10),
    ]

    # Row 3 (vuc_huyet_bai): Skill 8 (Bài Huyết · Thiên Cơ) + Skill 9 (Vực Huyết) -> 8 smooth frames!
    k_bai_1 = extract_vfx_glow_sprite(vfx_arr, (598, 592, 696, 696), (128, 128), min_lum=24)
    k_bai_2 = extract_vfx_glow_sprite(vfx_arr, (710, 588, 822, 696), (128, 128), min_lum=24)
    k_bai_3 = extract_vfx_glow_sprite(vfx_arr, (842, 574, 1002, 698), (128, 128), min_lum=24)
    k_vuc_1 = extract_vfx_glow_sprite(vfx_arr, (1176, 588, 1314, 698), (128, 128), min_lum=24)
    k_vuc_2 = extract_vfx_glow_sprite(vfx_arr, (1338, 574, 1496, 698), (128, 128), min_lum=24)
    row3 = [
        k_bai_1,
        blend_vfx_frames(k_bai_1, k_bai_2, 0.55, rot_deg=18),
        k_bai_2,
        blend_vfx_frames(k_bai_2, k_vuc_1, 0.55, rot_deg=32),
        k_vuc_1,
        blend_vfx_frames(k_vuc_1, k_vuc_2, 0.55, rot_deg=45, scale_boost=1.04),
        k_vuc_2,
        blend_vfx_frames(k_vuc_2, k_bai_3, 0.58, scale_boost=1.08),
    ]

    for ri, frames in enumerate([row0, row1, row2, row3]):
        for fi, frm in enumerate(frames):
            vfx_atlas.paste(frm, (fi * 128, ri * 128))

    # Row 4 & 5 (Ultimate: Thần Long · Huyết Ảnh — 8 wide 256x160 cinema frames packed in 2x4 grid at y=512..832!)
    k_drg_1 = extract_vfx_glow_sprite(vfx_arr, (42, 864, 224, 986), (256, 160), min_lum=22)
    k_drg_2 = extract_vfx_glow_sprite(vfx_arr, (248, 842, 476, 986), (256, 160), min_lum=22)
    k_drg_3 = extract_vfx_glow_sprite(vfx_arr, (514, 774, 766, 986), (256, 160), min_lum=22)
    k_drg_4 = extract_vfx_glow_sprite(vfx_arr, (780, 748, 1072, 986), (256, 160), min_lum=22)
    k_drg_5 = extract_vfx_glow_sprite(vfx_arr, (1054, 742, 1506, 986), (256, 160), min_lum=22)
    dragon_frames = [
        k_drg_1,
        blend_vfx_frames(k_drg_1, k_drg_2, 0.52, scale_boost=0.96),
        k_drg_2,
        blend_vfx_frames(k_drg_2, k_drg_3, 0.52, scale_boost=1.02),
        k_drg_3,
        blend_vfx_frames(k_drg_3, k_drg_4, 0.52, scale_boost=1.04),
        k_drg_4,
        k_drg_5,
    ]
    for fi, frm in enumerate(dragon_frames):
        gx = (fi % 4) * 256
        gy = 512 + (fi // 4) * 160
        vfx_atlas.paste(frm, (gx, gy))

    vfx_atlas.save(os.path.join(OUT_DIR, "huyetnhan_vfx_sheet.png"))
    vfx_meta = {
        "standard": {"frameWidth": 128, "frameHeight": 128, "frames": 8},
        "effects": {
            "huyet_trao": {"row": 0, "frames": 8, "fps": 18},
            "huyet_lien": {"row": 1, "frames": 8, "fps": 16},
            "huyet_an": {"row": 2, "frames": 8, "fps": 14},
            "vuc_huyet": {"row": 3, "frames": 8, "fps": 16},
            "than_long": {"gridY": 512, "cols": 4, "frameWidth": 256, "frameHeight": 160, "frames": 8, "fps": 12},
        },
    }
    with open(os.path.join(OUT_DIR, "huyetnhan_vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(vfx_meta, f, ensure_ascii=False, indent=2)

    # 5. Build visual QA preview image
    prev = Image.new("RGBA", (1100, 740), (14, 6, 18, 255))
    pd = ImageDraw.Draw(prev)
    # Portrait 3x
    prev.alpha_composite(portrait.resize((192, 192), Image.Resampling.NEAREST), (20, 20))
    # Character poses 2x (idle, walk, meditate, ngukiem, cast, breakthrough)
    sample_cols = [0, 4, 8, 12, 24, 26, 28, 30, 34, 46, 48, 49, 50, 52]
    for idx, c in enumerate(sample_cols):
        tile = cur_sheet.crop((c * 56, row_idx * 56, (c + 1) * 56, (row_idx + 1) * 56))
        x = 230 + (idx % 7) * 120
        y = 18 + (idx // 7) * 116
        pd.rectangle([x, y, x + 112, y + 112], outline=(90, 28, 52, 255))
        prev.alpha_composite(tile.resize((112, 112), Image.Resampling.NEAREST), (x, y))
    # VFX preview (all 4 standard rows + 4 dragon frames scaled down cleanly)
    prev.alpha_composite(vfx_atlas.resize((768, 624), Image.Resampling.NEAREST).crop((0, 0, 768, 468)), (20, 260))
    # Also show bottom right dragon frames clearly
    prev.alpha_composite(dragon_frames[4].resize((240, 150), Image.Resampling.NEAREST), (820, 280))
    prev.alpha_composite(dragon_frames[7].resize((240, 150), Image.Resampling.NEAREST), (820, 460))
    prev.save(os.path.join(ARTIFACT_DIR, "huyetnhan_skin_preview.png"))
    print("SUCCESS: Built special_huyetnhan (row 10), huyetnhan_portrait.png, and 8-frame high-FPS huyetnhan_vfx_sheet.png!")


if __name__ == "__main__":
    build_skin_and_vfx()
