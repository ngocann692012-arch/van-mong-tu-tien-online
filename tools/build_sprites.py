"""
Procedural 2D pixel-art spritesheet compiler for Vân Mộng Tu Tiên Online.
Generates high-craft 56x56 pixel cultivator spritesheets across 6 Male & Female skins
with true 2D 4-directional animations (down/front, up/back, side profile) + entities + 128x128 VFX.
"""
import json
import math
import os
from PIL import Image, ImageDraw
from build_yui_skin import build_yui_portrait, build_yui_vfx_sheet, draw_yui_frame
from build_thanhhuyen_skin import (
    build_thanhhuyen_portrait,
    build_thanhhuyen_vfx_sheet,
    draw_thanhhuyen_frame,
)
from build_new_assets import (
    build_boss_sheet,
    build_portraits,
    build_trial_arena_assets,
    build_vfx_sheet as build_custom_vfx_sheet,
    draw_default_skin_frame,
    draw_mio_frame,
    draw_ultraman_frame,
    MIO_VFX,
    MIO_VFX_PAL,
    ULTRAMAN_VFX,
    ULTRA_VFX_PAL,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "sprites")

OUTLINE = (18, 20, 34, 255)
SKIN = (246, 212, 182, 255)
SKIN_SHADE = (218, 174, 140, 255)
SKIN_BLUSH = (244, 168, 164, 255)
WHITE = (245, 248, 255, 255)
EYE = (22, 26, 44, 255)
BOOTS = (38, 34, 48, 255)
BOOTS_HI = (68, 62, 84, 255)

SKINS = {
    "male_thanhvan": {
        "gender": "male",
        "label": "Nam · Thanh Vân",
        "hair": (36, 42, 64, 255),
        "hair_hi": (68, 78, 114, 255),
        "robe": (52, 134, 204, 255),
        "robe_dark": (30, 82, 146, 255),
        "robe_hi": (104, 184, 242, 255),
        "inner": (232, 244, 252, 255),
        "band": (82, 232, 202, 255),
        "sash": (246, 202, 82, 255),
        "aura": (88, 238, 212, 210),
    },
    "male_kiemton": {
        "gender": "male",
        "label": "Nam · Kiếm Tôn",
        "hair": (28, 30, 44, 255),
        "hair_hi": (62, 68, 96, 255),
        "robe": (58, 64, 92, 255),
        "robe_dark": (34, 38, 58, 255),
        "robe_hi": (98, 108, 148, 255),
        "inner": (212, 64, 78, 255),
        "band": (246, 202, 82, 255),
        "sash": (208, 54, 68, 255),
        "aura": (146, 186, 255, 215),
    },
    "male_kimdan": {
        "gender": "male",
        "label": "Nam · Kim Đan",
        "hair": (48, 38, 36, 255),
        "hair_hi": (88, 72, 68, 255),
        "robe": (218, 156, 46, 255),
        "robe_dark": (156, 98, 24, 255),
        "robe_hi": (254, 208, 98, 255),
        "inner": (252, 242, 216, 255),
        "band": (255, 228, 118, 255),
        "sash": (196, 52, 58, 255),
        "aura": (255, 215, 92, 215),
    },
    "female_bachlien": {
        "gender": "female",
        "label": "Nữ · Bạch Liên",
        "hair": (32, 38, 58, 255),
        "hair_hi": (70, 82, 118, 255),
        "robe": (222, 242, 248, 255),
        "robe_dark": (154, 204, 222, 255),
        "robe_hi": (250, 254, 255, 255),
        "inner": (72, 208, 178, 255),
        "band": (88, 238, 206, 255),
        "sash": (64, 186, 162, 255),
        "aura": (122, 255, 225, 215),
    },
    "female_hoadao": {
        "gender": "female",
        "label": "Nữ · Hoa Đào",
        "hair": (44, 30, 42, 255),
        "hair_hi": (86, 58, 82, 255),
        "robe": (236, 128, 162, 255),
        "robe_dark": (182, 74, 112, 255),
        "robe_hi": (254, 182, 206, 255),
        "inner": (252, 240, 245, 255),
        "band": (252, 208, 92, 255),
        "sash": (212, 58, 88, 255),
        "aura": (255, 164, 204, 215),
    },
    "female_huyennu": {
        "gender": "female",
        "label": "Nữ · Tử Hà",
        "hair": (228, 232, 248, 255),  # Silver-white immortal hair!
        "hair_hi": (255, 255, 255, 255),
        "robe": (126, 82, 202, 255),
        "robe_dark": (78, 46, 142, 255),
        "robe_hi": (178, 136, 244, 255),
        "inner": (238, 228, 254, 255),
        "band": (110, 238, 248, 255),
        "sash": (246, 202, 82, 255),
        "aura": (196, 134, 255, 215),
    },
    "admin_yui": {
        "gender": "female",
        "label": "K-ON! · Yui (Admin)",
        "adminOnly": True,
        "hair": (132, 82, 59, 255),
        "hair_hi": (172, 114, 82, 255),
        "robe": (93, 105, 152, 255),
        "robe_dark": (51, 55, 84, 255),
        "robe_hi": (143, 176, 224, 255),
        "inner": (211, 226, 245, 255),
        "band": (245, 202, 82, 255),
        "sash": (255, 146, 204, 255),
        "aura": (255, 146, 204, 220),
    },
    "special_thanhhuyen": {
        "gender": "male",
        "label": "Thanh Huyền · Dạ Ngọc",
        "adminOnly": True,
        "hair": (195, 182, 208, 255),
        "hair_hi": (244, 246, 252, 255),
        "robe": (41, 62, 83, 255),
        "robe_dark": (28, 36, 56, 255),
        "robe_hi": (97, 175, 177, 255),
        "inner": (241, 227, 226, 255),
        "band": (175, 219, 218, 255),
        "sash": (63, 133, 145, 255),
        "aura": (132, 236, 222, 225),
    },
    "special_ultraman": {
        "gender": "male",
        "label": "Ultraman · Quang Chiến Sĩ",
        "adminOnly": True,
        "hair": (196, 204, 224, 255),
        "hair_hi": (240, 246, 255, 255),
        "robe": (208, 54, 70, 255),
        "robe_dark": (118, 28, 52, 255),
        "robe_hi": (244, 96, 108, 255),
        "inner": (196, 204, 224, 255),
        "band": (88, 174, 252, 255),
        "sash": (255, 222, 130, 255),
        "aura": (88, 174, 252, 230),
    },
    "special_mio": {
        "gender": "female",
        "label": "K-ON! · Mio Akiyama",
        "adminOnly": True,
        "hair": (54, 54, 92, 255),
        "hair_hi": (88, 92, 146, 255),
        "robe": (76, 88, 138, 255),
        "robe_dark": (44, 48, 84, 255),
        "robe_hi": (118, 142, 198, 255),
        "inner": (246, 248, 255, 255),
        "band": (132, 108, 224, 255),
        "sash": (172, 146, 255, 255),
        "aura": (152, 118, 255, 230),
    },
}


def px_rect(img: Image.Image, x: int, y: int, w: int, h: int, color):
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if 0 <= xx < img.width and 0 <= yy < img.height:
                img.putpixel((xx, yy), color)


def px(img: Image.Image, x: int, y: int, color):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), color)


def add_pixel_outline(img: Image.Image, outline_color=OUTLINE) -> Image.Image:
    w, h = img.size
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                has_opaque = False
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 180:
                        has_opaque = True
                        break
                if has_opaque:
                    dst[x, y] = outline_color
    return out


def draw_head(img: Image.Image, cx: int, top_y: int, pal: dict, direction: str, blink: bool = False):
    is_fem = pal["gender"] == "female"
    hcol, hhi = pal["hair"], pal["hair_hi"]

    if direction == "up":
        # Back view of head: rich cascading hair + ornament/hairpin + ribbons!
        if is_fem:
            # Twin buns + gold/jade ornaments + cascading hair
            px_rect(img, cx - 7, top_y + 1, 4, 4, hcol)
            px_rect(img, cx + 4, top_y + 1, 4, 4, hcol)
            px_rect(img, cx - 6, top_y + 2, 2, 2, pal["band"])
            px_rect(img, cx + 5, top_y + 2, 2, 2, pal["band"])
            px_rect(img, cx - 6, top_y + 3, 13, 12, hcol)
            px_rect(img, cx - 5, top_y + 4, 11, 4, hhi)
            px_rect(img, cx - 5, top_y + 14, 11, 6, hcol)  # long back hair!
            px_rect(img, cx - 4, top_y + 15, 3, 4, hhi)
            # Trailing hair ribbons
            px_rect(img, cx - 7, top_y + 5, 2, 10, pal["band"])
            px_rect(img, cx + 6, top_y + 5, 2, 10, pal["band"])
        else:
            # Daoist topknot + hairpin + back hair lock
            px_rect(img, cx - 2, top_y, 5, 4, hcol)
            px(img, cx - 1, top_y + 1, hhi)
            px_rect(img, cx - 5, top_y + 2, 11, 1, pal["band"])
            px_rect(img, cx - 6, top_y + 4, 13, 11, hcol)
            px_rect(img, cx - 4, top_y + 5, 9, 4, hhi)
            px_rect(img, cx - 5, top_y + 6, 11, 2, WHITE)  # headband tie
            px_rect(img, cx - 2, top_y + 15, 5, 4, hcol)   # ponytail back
            px_rect(img, cx - 1, top_y + 8, 3, 5, pal["band"])
        return

    if direction == "side":
        # Facing RIGHT profile (will flip for LEFT!)
        if is_fem:
            px_rect(img, cx - 6, top_y + 1, 5, 4, hcol)  # back bun
            px_rect(img, cx - 7, top_y + 3, 2, 2, pal["band"])
            px_rect(img, cx - 5, top_y + 3, 10, 4, hcol)
            px_rect(img, cx - 3, top_y + 4, 7, 2, hhi)
            # Long trailing hair behind ear + ribbon
            px_rect(img, cx - 6, top_y + 6, 4, 12, hcol)
            px_rect(img, cx - 8, top_y + 6, 2, 11, pal["band"])
        else:
            px_rect(img, cx - 3, top_y, 5, 4, hcol)
            px_rect(img, cx - 5, top_y + 1, 8, 1, pal["band"])
            px_rect(img, cx - 5, top_y + 4, 10, 3, hcol)
            px_rect(img, cx - 5, top_y + 6, 10, 2, WHITE)
            px_rect(img, cx - 1, top_y + 6, 4, 2, pal["band"])
            px_rect(img, cx - 6, top_y + 7, 4, 8, hcol)

        # Side face facing right
        px_rect(img, cx - 3, top_y + 7, 8, 8, SKIN)
        px_rect(img, cx - 3, top_y + 13, 8, 2, SKIN_SHADE)
        px(img, cx + 5, top_y + 11, SKIN)  # cute pixel nose!
        # Single visible eye on right side
        if blink:
            px_rect(img, cx + 1, top_y + 10, 2, 1, EYE)
        else:
            px_rect(img, cx + 1, top_y + 9, 2, 3, EYE)
            px(img, cx + 1, top_y + 9, WHITE)
        if is_fem:
            px_rect(img, cx, top_y + 12, 2, 1, SKIN_BLUSH)
        return

    # FRONT ("down") view
    if is_fem:
        # Twin hair buns + hairpin flowers + side locks
        px_rect(img, cx - 7, top_y + 1, 4, 4, hcol)
        px_rect(img, cx + 4, top_y + 1, 4, 4, hcol)
        px_rect(img, cx - 6, top_y + 2, 2, 2, pal["band"])
        px_rect(img, cx + 5, top_y + 2, 2, 2, pal["band"])
        px_rect(img, cx - 5, top_y + 3, 11, 4, hcol)
        px_rect(img, cx - 3, top_y + 4, 7, 2, hhi)
        # Cute bangs
        px_rect(img, cx - 4, top_y + 6, 3, 2, hcol)
        px_rect(img, cx + 2, top_y + 6, 3, 2, hcol)
        px_rect(img, cx - 1, top_y + 6, 3, 1, pal["band"])
    else:
        px_rect(img, cx - 2, top_y, 5, 3, hcol)
        px(img, cx - 1, top_y, hhi)
        px_rect(img, cx - 5, top_y + 1, 11, 1, pal["band"])
        px_rect(img, cx - 5, top_y + 3, 11, 3, hcol)
        px_rect(img, cx - 5, top_y + 5, 11, 2, WHITE)
        px_rect(img, cx - 1, top_y + 5, 3, 2, pal["band"])

    # Face
    px_rect(img, cx - 5, top_y + 7, 11, 8, SKIN)
    px_rect(img, cx - 5, top_y + 13, 11, 2, SKIN_SHADE)
    px_rect(img, cx - 6, top_y + 6, 2, 9 if is_fem else 6, hcol)
    px_rect(img, cx + 5, top_y + 6, 2, 9 if is_fem else 6, hcol)

    # Expressive Eyes with white highlight
    if blink:
        px_rect(img, cx - 3, top_y + 10, 2, 1, EYE)
        px_rect(img, cx + 2, top_y + 10, 2, 1, EYE)
    else:
        px_rect(img, cx - 3, top_y + 9, 2, 3 if is_fem else 2, EYE)
        px_rect(img, cx + 2, top_y + 9, 2, 3 if is_fem else 2, EYE)
        px(img, cx - 3, top_y + 9, WHITE)
        px(img, cx + 2, top_y + 9, WHITE)

    if is_fem:
        px_rect(img, cx - 4, top_y + 12, 2, 1, SKIN_BLUSH)
        px_rect(img, cx + 3, top_y + 12, 2, 1, SKIN_BLUSH)
    px(img, cx, top_y + 13, (178, 112, 96, 255))


def draw_cultivator_frame(anim: str, direction: str, frame: int, pal: dict) -> Image.Image:
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cx = 28
    is_fem = pal["gender"] == "female"

    if anim == "idle":
        bob = 1 if frame in (1, 2) else 0
        sway = 1 if frame in (2, 3) else 0
        hy = 10 + bob
        ty = hy + 15

        if direction == "side":
            px_rect(cell, cx - 5, ty, 10, 10, pal["robe"])
            px_rect(cell, cx + 1, ty, 4, 6, pal["inner"])
            px_rect(cell, cx - 5, ty + 8, 10, 2, pal["sash"])
            # Trailing sash ribbon behind
            px_rect(cell, cx - 8 - sway, ty + 9, 4, 7, pal["band"])
            # Side sleeve
            px_rect(cell, cx - 3, ty + 2, 5, 7 + sway, pal["robe_dark"])
            px_rect(cell, cx - 1, ty + 8 + sway, 3, 2, SKIN)
            # Skirt
            px_rect(cell, cx - 6, ty + 10, 12, 9 - bob, pal["robe_dark"])
            px_rect(cell, cx - 4, ty + 10, 8, 9 - bob, pal["robe"])
            px_rect(cell, cx - 3, 47, 4, 3, BOOTS)
            px_rect(cell, cx + 1, 47, 4, 3, BOOTS)
            draw_head(cell, cx, hy, pal, "side", blink=(frame == 3))
        else:
            # Front ("down") or Back ("up")
            px_rect(cell, cx - 7, ty, 15, 10, pal["robe"])
            if direction == "down":
                px_rect(cell, cx - 3, ty, 7, 5, pal["inner"])
                px_rect(cell, cx - 2, ty + 2, 5, 3, pal["robe_hi"])
            else:
                px_rect(cell, cx - 5, ty + 1, 11, 6, pal["robe_hi"])
            px_rect(cell, cx - 7, ty + 8, 15, 2, pal["sash"])
            px_rect(cell, cx + 2, ty + 10, 2, 5, pal["band"])
            # Flowing sleeves
            px_rect(cell, cx - 10, ty + 1, 3, 8 + sway, pal["robe_dark"])
            px_rect(cell, cx + 8, ty + 1, 3, 8 + sway, pal["robe_dark"])
            px_rect(cell, cx - 10, ty + 8 + sway, 2, 2, SKIN)
            px_rect(cell, cx + 9, ty + 8 + sway, 2, 2, SKIN)
            # Female fairy ribbon / Male long coat tail
            if is_fem:
                px_rect(cell, cx - 12, ty + 5 + sway, 2, 9, pal["band"])
                px_rect(cell, cx + 11, ty + 5 + sway, 2, 9, pal["band"])
            # Skirt
            px_rect(cell, cx - 7, ty + 10, 15, 9 - bob, pal["robe_dark"])
            px_rect(cell, cx - 5, ty + 10, 11, 9 - bob, pal["robe"])
            if direction == "down":
                px_rect(cell, cx - 2, ty + 10, 5, 8 - bob, pal["inner"])
            px_rect(cell, cx - 5, 47, 3, 3, BOOTS)
            px_rect(cell, cx + 3, 47, 3, 3, BOOTS)
            draw_head(cell, cx, hy, pal, direction, blink=(frame == 3))

    elif anim == "walk":
        step = [0, -1, 0, 0, -1, 0][frame]
        stride = [-4, -2, 2, 4, 2, -2][frame]
        hy = 10 + step
        ty = hy + 15

        if direction == "side":
            px_rect(cell, cx - 5, ty, 10, 10, pal["robe"])
            px_rect(cell, cx + 1, ty, 4, 6, pal["inner"])
            px_rect(cell, cx - 5, ty + 8, 10, 2, pal["sash"])
            # Fluttering tail & ribbon
            px_rect(cell, cx - 10 - (frame % 2), ty + 9, 5, 6, pal["band"])
            # Swinging arm
            px_rect(cell, cx - 2 + stride // 2, ty + 2, 5, 7, pal["robe_dark"])
            px_rect(cell, cx - 1 + stride // 2, ty + 8, 3, 2, SKIN)
            px_rect(cell, cx - 6, ty + 10, 12, 8, pal["robe"])
            px_rect(cell, cx - 5 + stride, 46, 4, 3, BOOTS)
            px_rect(cell, cx + 1 - stride, 46, 4, 3, BOOTS)
            draw_head(cell, cx, hy, pal, "side")
        else:
            px_rect(cell, cx - 7, ty, 15, 10, pal["robe"])
            if direction == "down":
                px_rect(cell, cx - 3, ty, 7, 5, pal["inner"])
            else:
                px_rect(cell, cx - 5, ty + 1, 11, 6, pal["robe_hi"])
            px_rect(cell, cx - 7, ty + 8, 15, 2, pal["sash"])
            px_rect(cell, cx - 10, ty + 1 + (1 if stride > 0 else 0), 3, 8, pal["robe_dark"])
            px_rect(cell, cx + 8, ty + 1 + (1 if stride < 0 else 0), 3, 8, pal["robe_dark"])
            if is_fem:
                px_rect(cell, cx - 12, ty + 5 + (frame % 2), 2, 9, pal["band"])
                px_rect(cell, cx + 11, ty + 5 + ((frame + 1) % 2), 2, 9, pal["band"])
            px_rect(cell, cx - 8, ty + 10, 17, 8, pal["robe"])
            px_rect(cell, cx - 3, ty + 10, 7, 8, pal["robe_hi"])
            # Alternating boots up/down
            l_off = -2 if stride > 0 else 1
            r_off = -2 if stride < 0 else 1
            px_rect(cell, cx - 5, 46 + l_off, 4, 3, BOOTS)
            px_rect(cell, cx + 2, 46 + r_off, 4, 3, BOOTS)
            draw_head(cell, cx, hy, pal, direction)

    elif anim == "meditate":
        float_y = [0, -1, -2, -1][frame]
        hy = 15 + float_y
        ty = hy + 15
        px_rect(cell, cx - 7, ty, 15, 9, pal["robe"])
        px_rect(cell, cx - 3, ty, 7, 4, pal["inner"])
        px_rect(cell, cx - 7, ty + 7, 15, 2, pal["sash"])
        px_rect(cell, cx - 9, ty + 2, 3, 6, pal["robe_dark"])
        px_rect(cell, cx + 7, ty + 2, 3, 6, pal["robe_dark"])
        px_rect(cell, cx - 3, ty + 5, 7, 3, SKIN)
        px_rect(cell, cx - 10, ty + 9, 21, 5, pal["robe_dark"])
        px_rect(cell, cx - 8, ty + 9, 17, 4, pal["robe"])
        draw_head(cell, cx, hy, pal, "down", blink=True)

    elif anim == "ngukiem":
        bob = [0, -1, 0, 1][frame]
        hy = 7 + bob
        ty = hy + 15
        px_rect(cell, cx - 6, ty, 13, 10, pal["robe"])
        if direction != "up":
            px_rect(cell, cx - 3, ty, 7, 5, pal["inner"])
        px_rect(cell, cx - 6, ty + 8, 13, 2, pal["sash"])
        trail = 1 if frame % 2 == 0 else 0
        if direction == "side":
            px_rect(cell, cx - 13 - trail, ty + 2, 7, 7, pal["robe_dark"])
            px_rect(cell, cx - 16 - trail, ty + 4, 5, 4, pal["band"])
            px_rect(cell, cx + 4, ty + 1, 3, 7, pal["robe_dark"])
        else:
            px_rect(cell, cx - 11 - trail, ty + 2, 4, 8, pal["band"])
            px_rect(cell, cx + 8 + trail, ty + 2, 4, 8, pal["band"])
        px_rect(cell, cx - 7, ty + 10, 15, 7, pal["robe"])
        px_rect(cell, cx - 4, ty + 17, 3, 2, BOOTS)
        px_rect(cell, cx + 2, ty + 17, 3, 2, BOOTS)
        draw_head(cell, cx, hy, pal, direction)

    elif anim == "cast":
        hy = 10
        ty = hy + 15
        px_rect(cell, cx - 7, ty, 15, 10, pal["robe"])
        px_rect(cell, cx - 3, ty, 7, 5, pal["inner"])
        px_rect(cell, cx - 7, ty + 8, 15, 2, pal["sash"])
        px_rect(cell, cx - 7, ty + 10, 15, 9, pal["robe"])
        px_rect(cell, cx - 5, 47, 3, 3, BOOTS)
        px_rect(cell, cx + 3, 47, 3, 3, BOOTS)
        raise_y = [3, 1, 0, 1][frame]
        px_rect(cell, cx - 10, ty + 2, 3, 7, pal["robe_dark"])
        px_rect(cell, cx + 8, ty - 2 + raise_y, 4, 7, pal["robe_hi"])
        px_rect(cell, cx + 10, ty - 4 + raise_y, 2, 3, SKIN)
        draw_head(cell, cx, hy, pal, "side" if direction == "side" else "down")

    elif anim == "breakthrough":
        float_y = [0, -2, -3, -2][frame]
        hy = 9 + float_y
        ty = hy + 15
        px_rect(cell, cx - 7, ty, 15, 10, pal["robe_hi"])
        px_rect(cell, cx - 7, ty + 8, 15, 2, (246, 202, 82, 255))
        px_rect(cell, cx - 11, ty - 3, 4, 7, pal["robe"])
        px_rect(cell, cx + 8, ty - 3, 4, 7, pal["robe"])
        px_rect(cell, cx - 8, ty + 10, 17, 9, pal["robe"])
        draw_head(cell, cx, hy, pal, "down")

    outlined = add_pixel_outline(cell)

    if anim == "meditate":
        angle = frame * math.pi / 2.0
        for i in range(4):
            a = angle + i * math.pi / 2.0
            ox = int(cx + math.cos(a) * 16)
            oy = int(41 + math.sin(a) * 4)
            px_rect(outlined, ox, oy, 2, 2, pal["aura"])
    elif anim == "ngukiem":
        sy = 43 + ([0, -1, 0, 1][frame])
        if direction in ("up", "down"):
            # Vertical / angled sword under feet
            px_rect(outlined, cx - 2, sy - 6, 4, 15, (195, 232, 255, 255))
            px_rect(outlined, cx - 1, sy - 5, 2, 13, WHITE)
            px_rect(outlined, cx - 5, sy + 5, 10, 2, (246, 202, 82, 255))
            px_rect(outlined, cx - 1, sy + 7, 3, 3, pal["band"])
        else:
            # Horizontal flying sword pointing right
            px_rect(outlined, 8, sy, 38, 3, (195, 232, 255, 255))
            px_rect(outlined, 12, sy + 1, 32, 1, WHITE)
            px_rect(outlined, 46, sy + 1, 4, 1, (140, 245, 255, 255))
            px_rect(outlined, 9, sy - 2, 2, 7, (246, 202, 82, 255))
            px_rect(outlined, 6, sy, 3, 3, pal["band"])
            px(outlined, 4 - frame, sy + 1, pal["aura"])
            px(outlined, 7 - frame, sy + 3, pal["aura"])
    elif anim == "cast":
        gy = 21 + ([3, 1, 0, 1][frame])
        px_rect(outlined, cx + 12, gy, 3, 3, pal["aura"])
        px(outlined, cx + 13, gy + 1, WHITE)
    elif anim == "breakthrough":
        for i in range(8):
            yy = 8 + ((i * 7 + frame * 3) % 42)
            xx = cx - 14 + ((i * 9) % 29)
            px_rect(outlined, xx, yy, 2, 3, (255, 230, 110, 225))

    return outlined


def build_cultivator_sheet():
    anims = [
        ("idle_down", "idle", "down", 4, 4),
        ("idle_up", "idle", "up", 4, 4),
        ("idle_side", "idle", "side", 4, 4),
        ("walk_down", "walk", "down", 6, 8),
        ("walk_up", "walk", "up", 6, 8),
        ("walk_side", "walk", "side", 6, 8),
        ("meditate", "meditate", "down", 4, 4),
        ("ngukiem_down", "ngukiem", "down", 4, 5),
        ("ngukiem_up", "ngukiem", "up", 4, 5),
        ("ngukiem_side", "ngukiem", "side", 4, 5),
        ("cast", "cast", "down", 4, 8),
        ("breakthrough", "breakthrough", "down", 4, 6),
    ]
    W, H = 56, 56
    total_cols = sum(cnt for _, _, _, cnt, _ in anims)
    skin_keys = list(SKINS.keys())
    sheet = Image.new("RGBA", (total_cols * W, len(skin_keys) * H), (0, 0, 0, 0))
    meta = {
        "frameWidth": W,
        "frameHeight": H,
        "skins": [
            {
                "id": k,
                "label": SKINS[k]["label"],
                "gender": SKINS[k]["gender"],
                **({"adminOnly": True} if SKINS[k].get("adminOnly") else {}),
            }
            for k in skin_keys
        ],
        "animations": {},
    }

    col = 0
    for key, anim_name, direction, count, fps in anims:
        meta["animations"][key] = {"startCol": col, "frames": count, "fps": fps}
        for row, sname in enumerate(skin_keys):
            pal = SKINS[sname]
            for f in range(count):
                if sname == "admin_yui":
                    tile = draw_yui_frame(anim_name, direction, f)
                elif sname == "special_thanhhuyen":
                    tile = draw_thanhhuyen_frame(anim_name, direction, f)
                elif sname == "special_ultraman":
                    tile = draw_ultraman_frame(anim_name, direction, f)
                elif sname == "special_mio":
                    tile = draw_mio_frame(anim_name, direction, f)
                else:
                    tile = draw_default_skin_frame(sname, anim_name, direction, f)
                sheet.alpha_composite(tile, dest=((col + f) * W, row * H))
        col += count

    sheet.save(os.path.join(OUT_DIR, "cultivator_sheet.png"))
    with open(os.path.join(OUT_DIR, "cultivator_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)


def draw_npc_tile(kind: str, frame: int) -> Image.Image:
    cell = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    cx = 24
    bob = 1 if frame % 2 == 1 else 0

    if kind in ("elder", "alchemist", "merchant"):
        pal = {
            "elder": SKINS["male_kimdan"],
            "alchemist": SKINS["female_huyennu"],
            "merchant": SKINS["male_thanhvan"],
        }[kind]
        hy = 6 + bob
        draw_head(cell, cx, hy, pal, "down")
        if kind == "elder":
            px_rect(cell, cx - 3, hy + 14, 7, 4, WHITE)
            px_rect(cell, cx - 2, hy + 18, 5, 3, (220, 226, 236, 255))
        if kind == "merchant":
            px_rect(cell, cx - 9, hy + 2, 19, 2, (206, 168, 92, 255))
            px_rect(cell, cx - 6, hy, 13, 2, (228, 192, 114, 255))
            px_rect(cell, cx - 2, hy - 2, 5, 2, (186, 142, 68, 255))
        ty = hy + 15
        px_rect(cell, cx - 6, ty, 13, 18 - bob, pal["robe"])
        px_rect(cell, cx - 6, ty + 7, 13, 2, pal["sash"])
        px_rect(cell, cx - 9, ty + 1, 3, 7, pal["robe_dark"])
        px_rect(cell, cx + 7, ty + 1, 3, 7, pal["robe_dark"])
        if kind == "alchemist":
            px_rect(cell, cx + 9, ty + 6, 4, 5, (218, 152, 62, 255))
            px_rect(cell, cx + 10, ty + 4, 2, 2, (246, 202, 82, 255))
        px_rect(cell, cx - 4, 41, 3, 2, BOOTS)
        px_rect(cell, cx + 2, 41, 3, 2, BOOTS)
        return add_pixel_outline(cell)

    elif kind == "dummy":
        tilt = [-1, 0, 1, 0][frame % 4]
        px_rect(cell, cx - 2, 36, 5, 7, (118, 76, 44, 255))
        px_rect(cell, cx - 6, 41, 13, 3, (94, 58, 34, 255))
        px_rect(cell, cx - 5 + tilt, 18, 11, 18, (168, 112, 64, 255))
        px_rect(cell, cx - 5 + tilt, 24, 11, 3, (124, 78, 42, 255))
        px_rect(cell, cx - 10 + tilt, 21, 5, 3, (152, 98, 54, 255))
        px_rect(cell, cx + 6 + tilt, 21, 5, 3, (152, 98, 54, 255))
        px_rect(cell, cx - 4 + tilt, 10, 9, 8, (186, 128, 76, 255))
        px_rect(cell, cx - 2 + tilt, 13, 2, 2, (82, 46, 24, 255))
        px_rect(cell, cx + 1 + tilt, 13, 2, 2, (82, 46, 24, 255))
        return add_pixel_outline(cell)

    elif kind == "demon_beast":
        step = [0, -1, 0, 1][frame % 4]
        px_rect(cell, 14, 24 + step, 18, 10, (74, 46, 108, 255))
        px_rect(cell, 16, 22 + step, 14, 6, (108, 68, 158, 255))
        px_rect(cell, 28, 16 + step, 10, 9, (92, 54, 138, 255))
        px_rect(cell, 29, 12 + step, 2, 4, (220, 92, 118, 255))
        px_rect(cell, 34, 12 + step, 2, 4, (220, 92, 118, 255))
        px_rect(cell, 33, 19 + step, 3, 2, (255, 88, 92, 255))
        px_rect(cell, 8, 20 + step, 6, 4, (148, 86, 208, 255))
        px_rect(cell, 15, 34, 3, 7, (58, 34, 88, 255))
        px_rect(cell, 21, 34, 3, 7, (58, 34, 88, 255))
        px_rect(cell, 27, 34, 3, 7, (58, 34, 88, 255))
        return add_pixel_outline(cell)

    elif kind == "crane":
        wing_y = [-3, -1, 2, 0][frame % 4]
        px_rect(cell, 18, 24, 12, 7, WHITE)
        px_rect(cell, 20, 20 + wing_y, 8, 6, (218, 238, 252, 255))
        px_rect(cell, 28, 15, 3, 10, WHITE)
        px_rect(cell, 29, 13, 4, 4, WHITE)
        px(cell, 31, 13, (224, 58, 68, 255))
        px_rect(cell, 33, 15, 4, 2, (246, 202, 82, 255))
        px_rect(cell, 21, 31, 2, 7, (78, 86, 102, 255))
        px_rect(cell, 25, 31, 2, 7, (78, 86, 102, 255))
        return add_pixel_outline(cell)

    elif kind == "fox":
        bob = [0, -1, 0, -1][frame % 4]
        px_rect(cell, 17, 27 + bob, 12, 8, (238, 126, 62, 255))
        px_rect(cell, 26, 20 + bob, 8, 8, (246, 148, 82, 255))
        px_rect(cell, 26, 17 + bob, 2, 3, (218, 92, 42, 255))
        px_rect(cell, 31, 17 + bob, 2, 3, (218, 92, 42, 255))
        px_rect(cell, 28, 24 + bob, 5, 3, WHITE)
        px_rect(cell, 30, 22 + bob, 2, 2, EYE)
        px_rect(cell, 10, 22 + bob, 7, 7, (252, 176, 98, 255))
        px_rect(cell, 10, 22 + bob, 3, 3, WHITE)
        px_rect(cell, 18, 35, 2, 5, (192, 88, 42, 255))
        px_rect(cell, 26, 35, 2, 5, (192, 88, 42, 255))
        return add_pixel_outline(cell)

    elif kind == "herb":
        glow = [0, -1, -2, -1][frame % 4]
        px_rect(cell, 22, 28 + glow, 4, 10, (52, 172, 118, 255))
        px_rect(cell, 17, 24 + glow, 5, 5, (86, 228, 168, 255))
        px_rect(cell, 26, 24 + glow, 5, 5, (86, 228, 168, 255))
        px_rect(cell, 21, 18 + glow, 6, 7, (148, 255, 222, 255))
        px_rect(cell, 23, 20 + glow, 2, 3, WHITE)
        return add_pixel_outline(cell)

    return cell


def build_entities_sheet():
    kinds = ["elder", "alchemist", "merchant", "dummy", "demon_beast", "crane", "fox", "herb"]
    frames = 4
    sheet = Image.new("RGBA", (frames * 48, len(kinds) * 48), (0, 0, 0, 0))
    meta = {"frameWidth": 48, "frameHeight": 48, "entities": {}}
    for row, kind in enumerate(kinds):
        meta["entities"][kind] = {"row": row, "frames": frames}
        for f in range(frames):
            tile = draw_npc_tile(kind, f)
            sheet.alpha_composite(tile, dest=(f * 48, row * 48))

    sheet.save(os.path.join(OUT_DIR, "entities_sheet.png"))
    with open(os.path.join(OUT_DIR, "entities_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)


def draw_vfx_frame(kind: str, frame: int, total: int) -> Image.Image:
    S = 128
    cell = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(cell)
    t = frame / max(1, total - 1)
    fade = min(1.0, (1.0 - max(0.0, t - 0.55) / 0.45))
    cx, cy = 64, 64

    if kind == "hothe":
        r_outer = int(42 + math.sin(t * math.pi) * 6)
        r_inner = int(30 + math.sin(t * math.pi) * 4)
        ang1 = t * math.pi * 1.5
        ang2 = -t * math.pi * 2.0
        pts1 = [(cx + math.cos(ang1 + i * math.pi / 4) * r_outer, cy + math.sin(ang1 + i * math.pi / 4) * r_outer) for i in range(8)]
        pts2 = [(cx + math.cos(ang2 + i * math.pi / 4) * r_inner, cy + math.sin(ang2 + i * math.pi / 4) * r_inner) for i in range(8)]
        a_fill = int(55 * fade)
        a_edge = int(245 * fade)
        d.polygon(pts1, fill=(42, 204, 168, a_fill), outline=(108, 255, 218, a_edge))
        d.polygon(pts2, outline=(245, 212, 102, int(210 * fade)))
        for i, p in enumerate(pts1):
            px_rect(cell, int(p[0]) - 2, int(p[1]) - 2, 5, 5, (195, 255, 238, a_edge))
            my = int(p[1] - (frame * 3 + i * 5) % 18)
            px_rect(cell, int(p[0]), my, 2, 3, (140, 255, 220, int(190 * fade)))

    elif kind == "loiphap":
        seed_pts = [(64, 0), (56, 18), (72, 34), (52, 52), (70, 70), (58, 88), (64, 102)]
        jitter = [-3, 4, -4, 3, -2, 2, 0]
        pts = [(x + (jitter[(i + frame) % len(jitter)] if i not in (0, len(seed_pts) - 1) else 0), y) for i, (x, y) in enumerate(seed_pts)]
        a_main = int(255 * fade)
        a_glow = int(160 * fade)
        d.line(pts, fill=(148, 92, 255, a_glow), width=11)
        d.line(pts, fill=(92, 216, 255, a_main), width=6)
        d.line(pts, fill=(255, 255, 255, a_main), width=2)
        if frame < total - 2:
            b1 = [pts[2], (pts[2][0] + 18, pts[2][1] + 14), (pts[2][0] + 28, pts[2][1] + 30)]
            b2 = [pts[3], (pts[3][0] - 20, pts[3][1] + 16), (pts[3][0] - 28, pts[3][1] + 28)]
            d.line(b1, fill=(120, 224, 255, a_main), width=3)
            d.line(b1, fill=(255, 255, 255, a_main), width=1)
            d.line(b2, fill=(170, 120, 255, a_main), width=3)
        sr1 = int(10 + t * 44)
        sr2 = int(6 + t * 28)
        d.ellipse([64 - sr1, 102 - sr1 // 3, 64 + sr1, 102 + sr1 // 3], outline=(135, 232, 255, a_main), width=3)
        d.ellipse([64 - sr2, 102 - sr2 // 3, 64 + sr2, 102 + sr2 // 3], outline=(255, 255, 255, a_main), width=2)
        for i in range(8):
            ang = i * (math.pi / 4) + t
            sx = int(64 + math.cos(ang) * (10 + t * 34))
            sy = int(100 + math.sin(ang) * (4 + t * 12) - math.sin(t * math.pi) * 14)
            px_rect(cell, sx, sy, 3, 3, (215, 248, 255, a_main))

    elif kind == "danhoi":
        a_main = int(245 * fade)
        r_ring = int(18 + math.sin(t * math.pi) * 20)
        d.ellipse([cx - r_ring, 96 - r_ring // 3, cx + r_ring, 96 + r_ring // 3], outline=(88, 235, 168, a_main), width=2)
        for i in range(10):
            ang = t * math.pi * 2.5 + i * (math.pi / 5)
            rx = int(cx + math.cos(ang) * (16 + (i % 3) * 10))
            ry = int(102 - ((t * 78 + i * 9) % 82))
            col = (118, 255, 182, a_main) if i % 2 == 0 else (255, 152, 192, a_main)
            px_rect(cell, rx - 3, ry, 7, 2, col)
            px_rect(cell, rx - 1, ry - 2, 3, 6, col)
            px(cell, rx, ry, (255, 255, 255, a_main))

    elif kind == "vankiem":
        a_main = int(255 * fade)
        if t < 0.75:
            d.ellipse([24, 8, 104, 30], outline=(98, 228, 255, int(210 * (1 - t))), fill=(52, 178, 245, int(45 * (1 - t))), width=2)
        swords = [
            (-36, -18, 0.0), (-14, -26, 0.08), (12, -22, 0.04), (34, -14, 0.12),
            (-24, 0, 0.16), (0, -6, 0.1), (24, 2, 0.18), (-10, 12, 0.22), (16, 14, 0.2)
        ]
        for ox, oy, lag in swords:
            lt = max(0.0, min(1.0, (t - lag) / 0.75))
            if lt <= 0:
                continue
            sx = int(cx + ox - lt * 14)
            sy = int(28 + oy + lt * 64)
            d.line([(sx + 14, sy - 18), (sx - 10, sy + 12)], fill=(72, 198, 255, int(190 * fade)), width=5)
            d.line([(sx + 12, sy - 16), (sx - 10, sy + 12)], fill=(235, 252, 255, a_main), width=2)
            px_rect(cell, sx + 9, sy - 17, 5, 5, (248, 212, 86, a_main))
            if lt > 0.7:
                r_hit = int((lt - 0.7) * 45)
                d.ellipse([sx - 10 - r_hit, sy + 10 - r_hit // 3, sx - 10 + r_hit, sy + 10 + r_hit // 3], outline=(165, 242, 255, a_main), width=2)

    elif kind == "dotpha":
        a_main = int(245 * fade)
        pw = int(24 + math.sin(t * math.pi) * 24)
        d.rectangle([cx - pw // 2, 0, cx + pw // 2, 114], fill=(255, 206, 78, int(95 * fade)))
        d.rectangle([cx - pw // 4, 0, cx + pw // 4, 114], fill=(255, 248, 196, int(175 * fade)))
        for k in range(3):
            rr = int(12 + ((t + k * 0.3) % 1.0) * 44)
            d.ellipse([cx - rr, 98 - rr // 3, cx + rr, 98 + rr // 3], outline=(255, 226, 110, a_main), width=3)
        for i in range(12):
            ang = t * math.pi * 3 + i * (math.pi / 6)
            lx = int(cx + math.cos(ang) * (18 + t * 28))
            ly = int(102 - (i * 9 + frame * 8) % 96)
            px_rect(cell, lx - 2, ly - 2, 4, 5, (255, 242, 148, a_main))

    elif kind == "kiemkhi":
        a_main = int(255 * fade)
        ang_start = -math.pi * 0.45 + t * 0.3
        ang_end = math.pi * 0.45 + t * 0.3
        r1 = int(26 + t * 24)
        pts_outer = []
        pts_inner = []
        for step in range(9):
            a = ang_start + (ang_end - ang_start) * (step / 8)
            pts_outer.append((cx - 10 + math.cos(a) * r1, cy + math.sin(a) * r1))
            pts_inner.append((cx - 14 + math.cos(a) * (r1 - 10), cy + math.sin(a) * (r1 - 10)))
        poly = pts_outer + list(reversed(pts_inner))
        d.polygon(poly, fill=(92, 228, 255, int(190 * fade)), outline=(235, 252, 255, a_main))
        for i in range(5):
            sp_a = ang_start + (ang_end - ang_start) * (i / 4)
            px_rect(cell, int(cx - 8 + math.cos(sp_a) * (r1 + 4)), int(cy + math.sin(sp_a) * (r1 + 4)), 3, 3, (248, 212, 92, a_main))

    return cell


def build_vfx_sheet():
    vfx_list = [("hothe", 10), ("loiphap", 10), ("danhoi", 10), ("vankiem", 10), ("dotpha", 10), ("kiemkhi", 8)]
    max_frames = max(c for _, c in vfx_list)
    sheet = Image.new("RGBA", (max_frames * 128, len(vfx_list) * 128), (0, 0, 0, 0))
    meta = {"frameWidth": 128, "frameHeight": 128, "effects": {}}
    for row, (name, count) in enumerate(vfx_list):
        meta["effects"][name] = {"row": row, "frames": count, "fps": 18 if name == "kiemkhi" else 15}
        for f in range(count):
            tile = draw_vfx_frame(name, f, count)
            sheet.alpha_composite(tile, dest=(f * 128, row * 128))

    sheet.save(os.path.join(OUT_DIR, "vfx_sheet.png"))
    with open(os.path.join(OUT_DIR, "vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    build_cultivator_sheet()
    build_yui_portrait(OUT_DIR)
    build_yui_vfx_sheet(OUT_DIR)
    build_thanhhuyen_portrait(OUT_DIR)
    build_thanhhuyen_vfx_sheet(OUT_DIR)
    build_portraits(OUT_DIR)
    build_custom_vfx_sheet(OUT_DIR, "ultraman", ULTRAMAN_VFX, ULTRA_VFX_PAL)
    build_custom_vfx_sheet(OUT_DIR, "mio", MIO_VFX, MIO_VFX_PAL)
    build_boss_sheet(OUT_DIR)
    build_trial_arena_assets()
    build_entities_sheet()
    build_vfx_sheet()
    print("10-skin (6 Remade Default + Yui + Thanh Huyền + Ultraman + Mio) + 24 Bosses + Trial Arena built successfully!")


if __name__ == "__main__":
    main()
