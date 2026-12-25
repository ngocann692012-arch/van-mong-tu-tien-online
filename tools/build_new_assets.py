"""
Compiles all 1:1 Traced Blueprints into game-ready pixel-art spritesheets & portraits:
  - Ultraman (row 8 in cultivator_sheet.png, ultraman_portrait.png, ultraman_vfx_sheet.png/json)
  - Mio Akiyama (row 9 in cultivator_sheet.png, mio_portrait.png, mio_vfx_sheet.png/json)
  - 6 Default Skins Remake (rows 0..5 in cultivator_sheet.png + 6 crisp 64x64 portraits)
  - 24 Realm Breakthrough Bosses (boss_sheet.png + boss_sheet.json, 64x64 x 4 frames per boss)
  - Dedicated Breakthrough Tribulation Arena map (client/public/assets/trial/...)
"""
import json
import math
import os
from PIL import Image, ImageDraw
from build_yui_skin import animate_vertical_walk_feet, paste_aligned, render_grid

from ultraman_traced_art import (
    CHAR_PALETTE as ULTRA_CHAR_PAL,
    PORTRAIT_PALETTE as ULTRA_PORT_PAL,
    VFX_PALETTE as ULTRA_VFX_PAL,
    ULTRAMAN_PORTRAIT,
    ULTRAMAN_POSES,
    ULTRAMAN_VFX,
)
from mio_traced_art import (
    CHAR_PALETTE as MIO_CHAR_PAL,
    PORTRAIT_PALETTE as MIO_PORT_PAL,
    VFX_PALETTE as MIO_VFX_PAL,
    MIO_PORTRAIT,
    MIO_POSES,
    MIO_VFX,
)
from default_skins_traced_art import (
    PALETTE as DEF_PAL,
    DEFAULT_SKINS,
)
from bosses_traced_art import (
    BOSS_PALETTE,
    REALM_BOSSES,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "sprites")
TRIAL_DIR = os.path.join(ROOT, "client", "public", "assets", "trial")


def pset(img: Image.Image, x: int, y: int, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def prect(img: Image.Image, x: int, y: int, w: int, h: int, c):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            pset(img, xx, yy, c)


def phline(img: Image.Image, x0: int, x1: int, y: int, c):
    if x1 < x0:
        x0, x1 = x1, x0
    for xx in range(x0, x1 + 1):
        pset(img, xx, y, c)


def draw_hover_sword(cell: Image.Image, cx: int, sy: int, frame: int, color_main, color_hi):
    """Crisp pixel flying sword/board beneath character during Ngự Kiếm."""
    phline(cell, cx - 15, cx + 15, sy + 2, (24, 20, 40, 255))
    phline(cell, cx - 14, cx + 14, sy + 1, color_main)
    phline(cell, cx - 12, cx + 12, sy, color_hi)
    prect(cell, cx - 15, sy, 3, 3, (245, 202, 82, 255))
    gw = [9, 11, 13, 11][frame % 4]
    phline(cell, cx - gw, cx + gw, sy + 4, color_hi)


def draw_hover_elizabass(cell: Image.Image, cx: int, gy: int, frame: int):
    """Mio's left-handed Sunburst Elizabass hovering beneath her during Ngự Kiếm."""
    prect(cell, cx - 14, gy, 13, 5, (188, 62, 56, 255))
    prect(cell, cx - 12, gy + 1, 9, 3, (232, 148, 72, 255))
    prect(cell, cx - 8, gy + 2, 4, 2, (242, 220, 182, 255))
    phline(cell, cx - 1, cx + 12, gy + 2, (54, 34, 30, 255))
    phline(cell, cx - 1, cx + 12, gy + 1, (242, 220, 182, 255))
    prect(cell, cx + 12, gy + 1, 3, 3, (54, 34, 30, 255))
    gw = [10, 12, 14, 12][frame % 4]
    phline(cell, cx - gw, cx + gw, gy + 6, (152, 118, 255, 240))
    phline(cell, cx - gw + 3, cx + gw - 3, gy + 7, (224, 214, 255, 255))


def draw_ultraman_frame(anim: str, direction: str, frame: int) -> Image.Image:
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if anim == "idle":
        if direction == "down":
            spr = render_grid(ULTRAMAN_POSES[f"idle_{frame % 4}"], ULTRA_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49)
        elif direction == "up":
            spr = render_grid(ULTRAMAN_POSES["stand_up"], ULTRA_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49 + [0, 0, 1, 0][frame % 4])
        else:
            spr = render_grid(ULTRAMAN_POSES["stand_right"], ULTRA_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49 + [0, 0, 1, 0][frame % 4])
        return cell

    if anim == "walk":
        if direction == "side":
            seq = ["walk_0", "walk_1", "walk_2", "walk_3", "walk_4", "run_1"]
            spr = render_grid(ULTRAMAN_POSES[seq[frame % 6]], ULTRA_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49 + [0, -1, 0, 0, -1, 0][frame % 6])
        elif direction == "up":
            spr = animate_vertical_walk_feet(render_grid(ULTRAMAN_POSES["stand_up"], ULTRA_CHAR_PAL), frame)
            paste_aligned(cell, spr, foot_y=49 + [0, -1, 0, 0, -1, 0][frame % 6])
        else:
            spr = animate_vertical_walk_feet(render_grid(ULTRAMAN_POSES["stand_down"], ULTRA_CHAR_PAL), frame)
            paste_aligned(cell, spr, foot_y=49 + [0, -1, 0, 0, -1, 0][frame % 6])
        return cell

    if anim == "ngukiem":
        # Ultraman flies directly with cyan thruster rings — iconic superhero flight!
        hover = [0, -2, -3, -1][frame % 4]
        key = "stand_up" if direction == "up" else ("fly_0" if frame % 2 == 0 else "fly_1") if direction == "side" else "stand_down"
        spr = render_grid(ULTRAMAN_POSES[key], ULTRA_CHAR_PAL)
        gw = [9, 12, 14, 11][frame % 4]
        phline(cell, 28 - gw, 28 + gw, 47 + hover, (88, 174, 252, 230))
        phline(cell, 28 - gw + 3, 28 + gw - 3, 48 + hover, (212, 246, 255, 255))
        paste_aligned(cell, spr, foot_y=45 + hover)
        return cell

    if anim == "cast":
        seq = ["skill_0", "skill_1", "skill_2", "skill_3", "skill_4", "atk_2"]
        spr = render_grid(ULTRAMAN_POSES[seq[frame % 6]], ULTRA_CHAR_PAL)
        paste_aligned(cell, spr, foot_y=49)
        return cell

    if anim == "meditate":
        spr = render_grid(ULTRAMAN_POSES[f"idle_{frame % 4}"], ULTRA_CHAR_PAL)
        hover = [0, -1, -2, -1][frame % 4]
        phline(cell, 16, 40, 50, (88, 174, 252, 210))
        phline(cell, 20, 36, 51, (184, 240, 255, 240))
        paste_aligned(cell, spr, foot_y=47 + hover)
        return cell

    # breakthrough
    spr = render_grid(ULTRAMAN_POSES["skill_2" if frame % 2 == 0 else "fly_1"], ULTRA_CHAR_PAL)
    paste_aligned(cell, spr, foot_y=46 + [0, -2, -3, -1][frame % 4])
    phline(cell, 14, 42, 50, (184, 240, 255, 240))
    return cell


def draw_mio_frame(anim: str, direction: str, frame: int) -> Image.Image:
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if anim == "idle":
        if direction == "down":
            spr = render_grid(MIO_POSES[f"idle_{frame % 4}"], MIO_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49)
        elif direction == "up":
            spr = render_grid(MIO_POSES["stand_up"], MIO_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49 + [0, 0, 1, 0][frame % 4])
        else:
            spr = render_grid(MIO_POSES["stand_right"], MIO_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49 + [0, 0, 1, 0][frame % 4])
        return cell

    if anim == "walk":
        if direction == "side":
            seq = ["walk_0", "walk_1", "walk_2", "walk_3", "walk_4", "run_1"]
            spr = render_grid(MIO_POSES[seq[frame % 6]], MIO_CHAR_PAL)
            paste_aligned(cell, spr, foot_y=49 + [0, -1, 0, 0, -1, 0][frame % 6])
        elif direction == "up":
            spr = animate_vertical_walk_feet(render_grid(MIO_POSES["stand_up"], MIO_CHAR_PAL), frame)
            paste_aligned(cell, spr, foot_y=49 + [0, -1, 0, 0, -1, 0][frame % 6])
        else:
            spr = animate_vertical_walk_feet(render_grid(MIO_POSES["stand_down"], MIO_CHAR_PAL), frame)
            paste_aligned(cell, spr, foot_y=49 + [0, -1, 0, 0, -1, 0][frame % 6])
        return cell

    if anim == "ngukiem":
        hover = [0, -2, -3, -1][frame % 4]
        draw_hover_elizabass(cell, 28, 45 + hover, frame)
        key = "stand_up" if direction == "up" else "stand_right" if direction == "side" else "stand_down"
        spr = render_grid(MIO_POSES[key], MIO_CHAR_PAL)
        paste_aligned(cell, spr, foot_y=46 + hover)
        return cell

    if anim == "cast":
        seq = ["atk_0", "atk_1", "atk_2", "skill_1", "skill_2", "skill_3"]
        spr = render_grid(MIO_POSES[seq[frame % 6]], MIO_CHAR_PAL)
        paste_aligned(cell, spr, foot_y=49)
        return cell

    if anim == "meditate":
        spr = render_grid(MIO_POSES[f"idle_{frame % 4}"], MIO_CHAR_PAL)
        hover = [0, -1, -2, -1][frame % 4]
        phline(cell, 16, 40, 50, (132, 108, 224, 220))
        phline(cell, 20, 36, 51, (224, 214, 255, 240))
        paste_aligned(cell, spr, foot_y=47 + hover)
        return cell

    spr = render_grid(MIO_POSES["skill_2" if frame % 2 == 0 else "fly_1"], MIO_CHAR_PAL)
    paste_aligned(cell, spr, foot_y=46 + [0, -2, -3, -1][frame % 4])
    phline(cell, 14, 42, 50, (172, 146, 255, 240))
    return cell


DEFAULT_AURA = {
    "male_thanhvan":   ((82, 168, 235, 225), (176, 228, 255, 255)),
    "male_kiemton":    ((208, 62, 78, 225),  (255, 198, 122, 255)),
    "male_kimdan":     ((236, 176, 62, 225), (255, 238, 164, 255)),
    "female_bachlien": ((92, 214, 194, 225), (212, 255, 246, 255)),
    "female_hoadao":   ((244, 134, 174, 225),(255, 218, 234, 255)),
    "female_huyennu":  ((158, 114, 236, 225),(228, 210, 255, 255)),
}


def draw_default_skin_frame(skin_id: str, anim: str, direction: str, frame: int) -> Image.Image:
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sk = DEFAULT_SKINS[skin_id]
    c_main, c_hi = DEFAULT_AURA[skin_id]
    dir_key = "up" if direction == "up" else "side" if direction == "side" else "down"
    base = render_grid(sk[dir_key], DEF_PAL)

    if anim == "idle":
        bob = [0, 0, 1, 0][frame % 4]
        paste_aligned(cell, base, foot_y=49 + bob)
        return cell

    if anim == "walk":
        spr = animate_vertical_walk_feet(base, frame)
        bob = [0, -1, 0, 0, -1, 0][frame % 6]
        xoff = [0, 1, 0, 0, -1, 0][frame % 6] if dir_key == "side" else 0
        paste_aligned(cell, spr, foot_y=49 + bob, x_offset=xoff)
        return cell

    if anim == "ngukiem":
        hover = [0, -2, -3, -1][frame % 4]
        draw_hover_sword(cell, 28, 46 + hover, frame, c_main, c_hi)
        paste_aligned(cell, base, foot_y=46 + hover)
        return cell

    if anim == "cast":
        side_spr = render_grid(sk["side"], DEF_PAL)
        lunge = [0, 2, 3, 2, 1, 0][frame % 6]
        paste_aligned(cell, side_spr, foot_y=49, x_offset=lunge)
        if frame in (1, 2, 3):
            prect(cell, 39 + lunge, 24, 5, 5, c_main)
            prect(cell, 40 + lunge, 25, 3, 3, c_hi)
        return cell

    if anim == "meditate":
        down_spr = render_grid(sk["down"], DEF_PAL)
        hover = [0, -1, -2, -1][frame % 4]
        phline(cell, 16, 40, 50, c_main)
        phline(cell, 20, 36, 51, c_hi)
        paste_aligned(cell, down_spr, foot_y=47 + hover)
        return cell

    # breakthrough
    down_spr = render_grid(sk["down"], DEF_PAL)
    hover = [0, -2, -3, -1][frame % 4]
    phline(cell, 14, 42, 50, c_hi)
    paste_aligned(cell, down_spr, foot_y=46 + hover)
    return cell


def build_vfx_sheet(out_dir: str, prefix: str, vfx_dict: dict, palette: dict):
    keys = list(vfx_dict.keys())
    cell_sz = 64
    sheet = Image.new("RGBA", (len(keys) * cell_sz, cell_sz), (0, 0, 0, 0))
    meta = {"cellSize": cell_sz, "sprites": {}}
    for idx, k in enumerate(keys):
        spr = render_grid(vfx_dict[k], palette)
        dx = idx * cell_sz + (cell_sz - spr.width) // 2
        dy = (cell_sz - spr.height) // 2
        sheet.alpha_composite(spr, dest=(dx, dy))
        meta["sprites"][k] = {"col": idx, "x": idx * cell_sz, "y": 0, "w": cell_sz, "h": cell_sz}
    sheet.save(os.path.join(out_dir, f"{prefix}_vfx_sheet.png"))
    with open(os.path.join(out_dir, f"{prefix}_vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)


def build_portraits(out_dir: str):
    render_grid(ULTRAMAN_PORTRAIT, ULTRA_PORT_PAL).save(os.path.join(out_dir, "ultraman_portrait.png"))
    render_grid(MIO_PORTRAIT, MIO_PORT_PAL).save(os.path.join(out_dir, "mio_portrait.png"))
    for sid, sk in DEFAULT_SKINS.items():
        render_grid(sk["portrait"], DEF_PAL).save(os.path.join(out_dir, f"{sid}_portrait.png"))


def build_boss_sheet(out_dir: str):
    """Builds 64x64 x 4 frames animated spritesheet for all 24 Realm Breakthrough Bosses."""
    fw, fh = 64, 64
    frames = 4
    rows = 24
    sheet = Image.new("RGBA", (frames * fw, rows * fh), (0, 0, 0, 0))
    meta = {"frameWidth": fw, "frameHeight": fh, "frames": frames, "bosses": {}}
    aura_colors = [
        (92, 208, 255, 220),  # Luyện Khí (0-8)
        (82, 232, 178, 220),  # Trúc Cơ (9-11)
        (252, 172, 68, 230),  # Kim Đan (12-14)
        (194, 122, 255, 230), # Nguyên Anh (15-16)
        (255, 112, 212, 230), # Hóa Thần (17-19)
        (255, 224, 118, 235), # Đại Thừa (20-21)
        (178, 128, 255, 240), # Độ Kiếp (22)
        (255, 242, 174, 245), # Chân Tiên (23)
    ]

    for rid in range(rows):
        b = REALM_BOSSES[str(rid)]
        base = render_grid(b["grid"], BOSS_PALETTE)
        tier_idx = (
            0 if rid <= 8 else 1 if rid <= 11 else 2 if rid <= 14 else 3 if rid <= 16
            else 4 if rid <= 19 else 5 if rid <= 21 else 6 if rid == 22 else 7
        )
        ac = aura_colors[tier_idx]
        meta["bosses"][str(rid)] = {"row": rid, "name": b["name"], "title": b["title"], "frames": frames}
        for f in range(frames):
            cell = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
            bob = [0, -2, -3, -1][f]
            # Ground glowing rune ellipse
            gw = [16, 19, 22, 19][f]
            phline(cell, 32 - gw, 32 + gw, 59, ac)
            phline(cell, 32 - gw + 4, 32 + gw - 4, 60, (255, 255, 255, 200))
            dx = (fw - base.width) // 2
            dy = 58 - base.height + bob
            cell.alpha_composite(base, dest=(dx, max(1, dy)))
            # Rising spirit sparks around boss
            for sp in range(3):
                sx = 12 + ((rid * 11 + f * 9 + sp * 17) % 40)
                sy = 54 - ((f * 10 + sp * 15) % 42)
                prect(cell, sx, sy, 2, 2, ac)
            sheet.alpha_composite(cell, dest=(f * fw, rid * fh))

    sheet.save(os.path.join(out_dir, "boss_sheet.png"))
    with open(os.path.join(out_dir, "boss_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print(f"Built boss_sheet.png ({sheet.size}) for 24 realm bosses!")


def build_trial_arena_assets():
    """Creates a dramatic pixel-art Celestial Tribulation Arena map for Breakthrough Boss fights."""
    os.makedirs(TRIAL_DIR, exist_ok=True)
    # 1) Deep Cosmic Lightning Sky Backdrop (960x540 upscaled cleanly to 3840x2160)
    bw, bh = 960, 540
    sky = Image.new("RGB", (bw, bh), (10, 11, 28))
    sd = ImageDraw.Draw(sky)
    for y in range(bh):
        t = y / bh
        r = int(12 + 24 * (1 - abs(t - 0.5) * 1.6))
        g = int(12 + 18 * (1 - t))
        b = int(34 + 54 * (1 - abs(t - 0.45)))
        sd.line([(0, y), (bw, y)], fill=(max(8, r), max(10, g), max(28, b)))
    # Distant pixel nebula streaks & stars
    for i in range(180):
        sx = (i * 197 + 31) % bw
        sy = (i * 113 + 17) % bh
        sc = (224, 214, 255) if i % 3 == 0 else (142, 218, 255) if i % 3 == 1 else (255, 224, 138)
        sz = 2 if i % 7 == 0 else 1
        sd.rectangle([sx, sy, sx + sz, sy + sz], fill=sc)
    sky.save(os.path.join(TRIAL_DIR, "trial-sky.webp"), "WEBP", quality=86)

    # 2) Floating Celestial Tribulation Platform (1440x920 drawn at x=1200, y=620 around center 1920, 1080)
    pw, ph = 720, 460
    plat = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    pd = ImageDraw.Draw(plat)
    cx, cy = pw // 2, ph // 2 - 12

    # Rocky floating island base underneath
    rock_pts = [
        (cx - 290, cy + 40), (cx - 240, cy + 125), (cx - 120, cy + 185),
        (cx, cy + 210), (cx + 130, cy + 180), (cx + 250, cy + 120), (cx + 290, cy + 40),
    ]
    pd.polygon(rock_pts, fill=(26, 28, 52, 255), outline=(14, 14, 30, 255))
    pd.polygon([(cx - 240, cy + 55), (cx - 110, cy + 165), (cx, cy + 188), (cx + 120, cy + 160), (cx + 230, cy + 55)],
               fill=(38, 42, 74, 255))

    # Main octagonal/elliptical jade-obsidian arena floor
    pd.ellipse([cx - 310, cy - 165, cx + 310, cy + 165], fill=(32, 38, 68, 255), outline=(112, 162, 232, 255), width=4)
    pd.ellipse([cx - 292, cy - 152, cx + 292, cy + 152], fill=(42, 50, 86, 255), outline=(245, 198, 86, 235), width=3)
    pd.ellipse([cx - 210, cy - 108, cx + 210, cy + 108], fill=(34, 42, 76, 255), outline=(124, 214, 255, 210), width=2)
    pd.ellipse([cx - 115, cy - 60, cx + 115, cy + 60], fill=(28, 34, 66, 255), outline=(186, 134, 255, 225), width=2)

    # Radial Bagua rune lines
    for i in range(8):
        ang = i * (math.pi / 4)
        x1 = cx + int(math.cos(ang) * 115)
        y1 = cy + int(math.sin(ang) * 60)
        x2 = cx + int(math.cos(ang) * 288)
        y2 = cy + int(math.sin(ang) * 148)
        pd.line([(x1, y1), (x2, y2)], fill=(96, 144, 214, 150), width=2)

    # 4 Celestial Lightning Pillars at corners
    for ox, oy in [(-240, -95), (240, -95), (-240, 85), (240, 85)]:
        px0, py0 = cx + ox, cy + oy
        pd.rectangle([px0 - 16, py0 - 78, px0 + 16, py0 + 8], fill=(48, 56, 94, 255), outline=(20, 22, 42, 255), width=2)
        pd.rectangle([px0 - 10, py0 - 72, px0 + 10, py0 + 2], fill=(74, 88, 138, 255))
        pd.rectangle([px0 - 18, py0 - 84, px0 + 18, py0 - 74], fill=(238, 188, 72, 255), outline=(24, 20, 38, 255))
        pd.ellipse([px0 - 10, py0 - 104, px0 + 10, py0 - 84], fill=(138, 232, 255, 255), outline=(255, 255, 255, 255))

    plat_hi = plat.resize((1440, 920), Image.Resampling.NEAREST)
    plat_hi.save(os.path.join(TRIAL_DIR, "trial-arena.webp"), "WEBP", quality=90)

    manifest = {
        "worldWidth": 3840,
        "worldHeight": 2160,
        "skyBackdrop": "/assets/trial/trial-sky.webp",
        "clouds": [],
        "islands": [
            {
                "id": "trial-arena",
                "file": "/assets/trial/trial-arena.webp",
                "x": 1200,
                "y": 620,
                "w": 1440,
                "h": 920,
                "bobAmp": 5,
                "bobSpeed": 0.9,
                "z": 1,
            }
        ],
        "occluders": [],
    }
    with open(os.path.join(TRIAL_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("Built Celestial Tribulation Arena assets in client/public/assets/trial/!")
