"""
1:1 Traced Pixel-Art Builder for Thanh Huyền · Dạ Ngọc (Special Skin).
Renders all 54 animation frames (56x56), the 64x64 Jade Portrait (`thanhhuyen_portrait.png`),
and the 7 Thanh Long / Jade Lotus VFX sprites (`thanhhuyen_vfx_sheet.png` + `.json`)
100% deterministically from `thanhhuyen_traced_art.py`.
"""
import json
import math
import os
from PIL import Image
from thanhhuyen_traced_art import (
    TH_CHAR_PALETTE,
    TH_PORTRAIT,
    TH_PORTRAIT_PALETTE,
    TH_POSES,
    TH_VFX,
    TH_VFX_PALETTE,
)

JADE_BRIGHT = (156, 234, 224, 255)
JADE_CORE = (242, 255, 252, 255)
JADE_MID = (97, 175, 177, 255)
JADE_DEEP = (41, 62, 83, 255)
OUTLINE = (28, 24, 42, 255)


def pset(img: Image.Image, x: int, y: int, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def phline(img: Image.Image, x0: int, x1: int, y: int, c):
    if x1 < x0:
        x0, x1 = x1, x0
    for xx in range(x0, x1 + 1):
        pset(img, xx, y, c)


def render_grid(grid, palette) -> Image.Image:
    h = len(grid)
    w = len(grid[0]) if h else 1
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    pix = img.load()
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            c = palette.get(ch)
            if c and c[3] > 0:
                pix[x, y] = c
    return img


def animate_vertical_walk_feet(sprite: Image.Image, frame: int) -> Image.Image:
    w, h = sprite.size
    out = sprite.copy()
    src = sprite.load()
    dst = out.load()
    split_x = w // 2
    leg_start_y = max(0, h - 6)
    l_lift = [0, -2, -1, 0, 0, 0][frame % 6]
    r_lift = [0, 0, 0, 0, -2, -1][frame % 6]

    for y in range(leg_start_y, h):
        for x in range(w):
            dst[x, y] = (0, 0, 0, 0)
    for y in range(leg_start_y, h):
        for x in range(w):
            c = src[x, y]
            if c[3] == 0:
                continue
            dy = l_lift if x < split_x else r_lift
            ny = y + dy
            if leg_start_y - 2 <= ny < h:
                dst[x, ny] = c
    return out


def draw_jade_lotus_hover(cell: Image.Image, cx: int, gy: int, frame: int):
    """Draws a glowing emerald-jade lotus platform beneath Thanh Huyền during Ngự Kiếm."""
    w_outer = [12, 14, 15, 14][frame % 4]
    phline(cell, cx - w_outer, cx + w_outer, gy + 2, JADE_DEEP)
    phline(cell, cx - w_outer + 1, cx + w_outer - 1, gy + 1, JADE_MID)
    phline(cell, cx - w_outer + 3, cx + w_outer - 3, gy, JADE_BRIGHT)
    phline(cell, cx - 5, cx + 5, gy, JADE_CORE)
    # Lotus petal tips flanking platform
    for ox in (-9, -5, 0, 5, 9):
        pset(cell, cx + ox, gy - 1, JADE_BRIGHT)
    pset(cell, cx - 15 + (frame % 3) * 2, gy + 3, JADE_CORE)
    pset(cell, cx + 15 - (frame % 3) * 2, gy + 3, JADE_BRIGHT)


def paste_aligned(cell: Image.Image, sprite: Image.Image, foot_y: int = 50, x_offset: int = 0):
    cx = cell.width // 2 + x_offset
    dx = cx - sprite.width // 2
    dy = foot_y - sprite.height
    cell.alpha_composite(sprite, dest=(dx, dy))


def draw_thanhhuyen_frame(anim: str, direction: str, frame: int) -> Image.Image:
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    if anim == "idle":
        if direction == "down":
            spr = render_grid(TH_POSES[f"idle_{frame % 4}"], TH_CHAR_PALETTE)
            paste_aligned(cell, spr, foot_y=50)
        elif direction == "up":
            spr = render_grid(TH_POSES["stand_up"], TH_CHAR_PALETTE)
            bob = [0, 0, 1, 0][frame % 4]
            paste_aligned(cell, spr, foot_y=50 + bob)
        else:
            spr = render_grid(TH_POSES["stand_right"], TH_CHAR_PALETTE)
            bob = [0, 0, 1, 0][frame % 4]
            paste_aligned(cell, spr, foot_y=50 + bob)
        return cell

    if anim == "walk":
        if direction == "side":
            spr = render_grid(TH_POSES[f"walk_r_{frame % 6}"], TH_CHAR_PALETTE)
            bob = [0, -1, 0, 0, -1, 0][frame % 6]
            paste_aligned(cell, spr, foot_y=50 + bob)
        elif direction == "up":
            base = render_grid(TH_POSES["stand_up"], TH_CHAR_PALETTE)
            spr = animate_vertical_walk_feet(base, frame)
            bob = [0, -1, 0, 0, -1, 0][frame % 6]
            paste_aligned(cell, spr, foot_y=50 + bob)
        else:
            base = render_grid(TH_POSES["stand_down"], TH_CHAR_PALETTE)
            spr = animate_vertical_walk_feet(base, frame)
            bob = [0, -1, 0, 0, -1, 0][frame % 6]
            paste_aligned(cell, spr, foot_y=50 + bob)
        return cell

    if anim == "meditate":
        bob = [0, -1, -2, -1][frame % 4]
        draw_jade_lotus_hover(cell, 28, 46 + bob, frame)
        spr = render_grid(TH_POSES["idle_0"], TH_CHAR_PALETTE)
        paste_aligned(cell, spr, foot_y=47 + bob)
        for i in range(4):
            a = frame * 0.9 + i * 1.57
            pset(cell, int(28 + math.cos(a) * 18), int(26 + math.sin(a) * 12), JADE_BRIGHT if i % 2 == 0 else JADE_CORE)
        return cell

    if anim == "ngukiem":
        bob = [0, -1, -2, -1][frame % 4]
        draw_jade_lotus_hover(cell, 28, 47 + bob, frame)
        key = "stand_down" if direction == "down" else ("stand_up" if direction == "up" else "stand_right")
        spr = render_grid(TH_POSES[key], TH_CHAR_PALETTE)
        paste_aligned(cell, spr, foot_y=47 + bob)
        return cell

    if anim == "cast":
        spr = render_grid(TH_POSES[f"cast_{frame % 4}"], TH_CHAR_PALETTE)
        paste_aligned(cell, spr, foot_y=50, x_offset=2)
        pset(cell, 45 + (frame % 2), 26 - (frame % 3), JADE_CORE)
        pset(cell, 46 + (frame % 2), 27 - (frame % 3), JADE_BRIGHT)
        return cell

    # breakthrough: levitating jump + jade spirit motes!
    jseq = [("jump_0", 50), ("jump_1", 44), ("jump_2", 40), ("jump_3", 45)]
    key, fy = jseq[frame % 4]
    spr = render_grid(TH_POSES[key], TH_CHAR_PALETTE)
    paste_aligned(cell, spr, foot_y=fy)
    for i in range(4):
        ang = frame * 1.1 + i * 1.57
        pset(cell, int(28 + math.cos(ang) * 18), int(fy - 22 + math.sin(ang) * 14), JADE_CORE if i % 2 == 0 else JADE_BRIGHT)
    return cell


def build_thanhhuyen_portrait(out_dir: str):
    img = render_grid(TH_PORTRAIT, TH_PORTRAIT_PALETTE)
    img.save(os.path.join(out_dir, "thanhhuyen_portrait.png"))


def build_thanhhuyen_vfx_sheet(out_dir: str):
    names = ["jade_lotus_ring", "jade_pillars", "jade_ribbon", "thanh_long", "halo_seal", "lotus_petals", "jade_slash"]
    S = 80
    sheet = Image.new("RGBA", (S * len(names), S), (0, 0, 0, 0))
    meta = {"frameWidth": S, "frameHeight": S, "sprites": {}}
    for idx, name in enumerate(names):
        spr = render_grid(TH_VFX[name], TH_VFX_PALETTE)
        dx = idx * S + (S - spr.width) // 2
        dy = (S - spr.height) // 2
        sheet.alpha_composite(spr, dest=(dx, dy))
        meta["sprites"][name] = {"col": idx, "w": spr.width, "h": spr.height}
    sheet.save(os.path.join(out_dir, "thanhhuyen_vfx_sheet.png"))
    with open(os.path.join(out_dir, "thanhhuyen_vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
