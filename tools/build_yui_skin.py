"""
1:1 Traced Pixel-Art Builder for Yui Hirasawa (K-ON!) — Admin Exclusive Skin.
Renders all 54 animation frames (56x56), the 64x64 Sakura Portrait (`yui_portrait.png`),
and the 7 K-ON! VFX pixel sprites (`yui_vfx_sheet.png` + `yui_vfx_sheet.json`)
100% deterministically from the editable pure-palette pixel matrices in `yui_traced_art.py`.
"""
import json
import math
import os
from PIL import Image
from yui_traced_art import (
    CHAR_PALETTE,
    PORTRAIT_PALETTE,
    VFX_PALETTE,
    YUI_PORTRAIT,
    YUI_POSES,
    YUI_VFX,
)

SAKURA_HOT = (242, 92, 178, 255)
SAKURA_PINK = (255, 166, 222, 255)
SAKURA_SOFT = (255, 222, 242, 255)
GOLD_GLINT = (251, 197, 97, 255)

GUITAR_RED = (204, 62, 62, 255)
GUITAR_ORANGE = (242, 152, 66, 255)
GUITAR_GOLD = (251, 212, 118, 255)
GUITAR_NECK = (85, 50, 56, 255)
GUITAR_PICK = (248, 232, 206, 255)
GUITAR_METAL = (218, 228, 244, 255)
OUTLINE = (36, 21, 30, 255)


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
    """Adds clean pixel-art alternating left/right foot step for front/back walk cycles."""
    w, h = sprite.size
    out = sprite.copy()
    src = sprite.load()
    dst = out.load()
    # Bottom 6 rows correspond to legs/shoes
    split_x = w // 2
    leg_start_y = max(0, h - 6)
    l_lift = [0, -2, -1, 0, 0, 0][frame % 6]
    r_lift = [0, 0, 0, 0, -2, -1][frame % 6]

    # Clear bottom region & redraw shifted halves cleanly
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


def draw_hover_giita(cell: Image.Image, cx: int, gy: int, frame: int):
    """Draws a crisp Cherry Sunburst Gibson Les Paul surfboard beneath Yui during Ngự Kiếm."""
    g = Image.new("RGBA", cell.size, (0, 0, 0, 0))
    # Sunburst body left + cream neck right
    prect(g, cx - 14, gy, 13, 5, GUITAR_RED)
    prect(g, cx - 12, gy + 1, 9, 3, GUITAR_ORANGE)
    prect(g, cx - 10, gy + 2, 5, 1, GUITAR_GOLD)
    prect(g, cx - 6, gy + 2, 3, 2, GUITAR_PICK)
    phline(g, cx - 1, cx + 11, gy + 2, GUITAR_NECK)
    phline(g, cx - 1, cx + 11, gy + 1, GUITAR_PICK)
    prect(g, cx + 11, gy + 1, 3, 3, GUITAR_NECK)
    pset(g, cx + 12, gy + 1, GUITAR_METAL)
    pset(g, cx + 13, gy + 3, GUITAR_METAL)
    # 1px crisp dark outline around guitar
    src = g.load()
    outlined = g.copy()
    dst = outlined.load()
    for y in range(1, g.height - 1):
        for x in range(1, g.width - 1):
            if src[x, y][3] == 0:
                if any(src[x + dx, y + dy][3] > 200 for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))):
                    dst[x, y] = OUTLINE
    cell.alpha_composite(outlined)
    # Soundwave glow beneath flying guitar
    glow_w = [10, 12, 14, 12][frame % 4]
    phline(cell, cx - glow_w, cx + glow_w, gy + 6, SAKURA_PINK)
    phline(cell, cx - glow_w + 3, cx + glow_w - 3, gy + 7, SAKURA_SOFT)
    pset(cell, cx - 15 + (frame % 3) * 2, gy + 3, GOLD_GLINT)
    pset(cell, cx + 15 - (frame % 3) * 2, gy + 1, SAKURA_HOT)


def paste_aligned(cell: Image.Image, sprite: Image.Image, foot_y: int = 49, x_offset: int = 0):
    cx = cell.width // 2 + x_offset
    dx = cx - sprite.width // 2
    dy = foot_y - sprite.height
    cell.alpha_composite(sprite, dest=(dx, dy))


def draw_yui_frame(anim: str, direction: str, frame: int) -> Image.Image:
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    if anim == "idle":
        if direction == "down":
            key = f"idle_{frame % 4}"
            spr = render_grid(YUI_POSES[key], CHAR_PALETTE)
            paste_aligned(cell, spr, foot_y=49)
        elif direction == "up":
            spr = render_grid(YUI_POSES["stand_up"], CHAR_PALETTE)
            bob = [0, 0, 1, 0][frame % 4]
            paste_aligned(cell, spr, foot_y=49 + bob)
        else:
            spr = render_grid(YUI_POSES["stand_right"], CHAR_PALETTE)
            bob = [0, 0, 1, 0][frame % 4]
            paste_aligned(cell, spr, foot_y=49 + bob)
        return cell

    if anim == "walk":
        if direction == "side":
            seq = ["walk_r_0", "walk_r_1", "walk_r_2", "walk_r_3", "walk_r_4", "run_r_2"]
            spr = render_grid(YUI_POSES[seq[frame % 6]], CHAR_PALETTE)
            bob = [0, -1, 0, 0, -1, 0][frame % 6]
            paste_aligned(cell, spr, foot_y=49 + bob)
        elif direction == "up":
            base = render_grid(YUI_POSES["stand_up"], CHAR_PALETTE)
            spr = animate_vertical_walk_feet(base, frame)
            bob = [0, -1, 0, 0, -1, 0][frame % 6]
            paste_aligned(cell, spr, foot_y=49 + bob)
        else:
            base = render_grid(YUI_POSES["stand_down"], CHAR_PALETTE)
            spr = animate_vertical_walk_feet(base, frame)
            bob = [0, -1, 0, 0, -1, 0][frame % 6]
            paste_aligned(cell, spr, foot_y=49 + bob)
        return cell

    if anim == "meditate":
        spr = render_grid(YUI_POSES["jump_0"], CHAR_PALETTE)
        bob = [0, -1, -1, 0][frame % 4]
        paste_aligned(cell, spr, foot_y=49 + bob)
        # Cute floating musical note & sakura petals
        ny = 12 + bob
        cx = 28
        pset(cell, cx + 15, ny, SAKURA_HOT)
        pset(cell, cx + 15, ny + 1, SAKURA_HOT)
        pset(cell, cx + 15, ny + 2, SAKURA_HOT)
        pset(cell, cx + 16, ny, SAKURA_PINK)
        pset(cell, cx + 14, ny + 2, SAKURA_HOT)
        pset(cell, cx - 15, 22 - bob, SAKURA_PINK)
        pset(cell, cx - 14, 23 - bob, SAKURA_SOFT)
        pset(cell, cx + 14, 30 + bob, GOLD_GLINT)
        return cell

    if anim == "ngukiem":
        bob = [0, -1, -2, -1][frame % 4]
        draw_hover_giita(cell, 28, 43 + bob, frame)
        key = "stand_down" if direction == "down" else ("stand_up" if direction == "up" else "stand_right")
        spr = render_grid(YUI_POSES[key], CHAR_PALETTE)
        paste_aligned(cell, spr, foot_y=44 + bob)
        return cell

    if anim == "cast":
        seq = ["guitar_0", "guitar_1", "guitar_2", "guitar_3"]
        spr = render_grid(YUI_POSES[seq[frame % 4]], CHAR_PALETTE)
        paste_aligned(cell, spr, foot_y=49, x_offset=2)
        # Subtle sparkle on guitar headstock
        gx = 45 + (frame % 2)
        gy = 24 - (frame % 3)
        pset(cell, gx, gy, SAKURA_PINK)
        pset(cell, gx + 1, gy + 1, SAKURA_SOFT)
        pset(cell, gx - 1, gy + 2, GOLD_GLINT)
        return cell

    # breakthrough: energetic Jump + sparkle cheer!
    jseq = [("jump_0", 49), ("jump_1", 43), ("jump_2", 39), ("jump_3", 44)]
    key, fy = jseq[frame % 4]
    spr = render_grid(YUI_POSES[key], CHAR_PALETTE)
    paste_aligned(cell, spr, foot_y=fy)
    for i, c in enumerate((SAKURA_PINK, GOLD_GLINT, SAKURA_SOFT, SAKURA_HOT)):
        ang = frame * 0.9 + i * 1.57
        sx = int(round(28 + math.cos(ang) * 18))
        sy = int(round(fy - 22 + math.sin(ang) * 14))
        pset(cell, sx, sy, c)
    return cell


def build_yui_portrait(out_dir: str):
    img = render_grid(YUI_PORTRAIT, PORTRAIT_PALETTE)
    img.save(os.path.join(out_dir, "yui_portrait.png"))


def _shift_glow(img: Image.Image, brightness: float = 1.0) -> Image.Image:
    if abs(brightness - 1.0) < 0.02:
        return img.copy()
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a > 0:
                px[x, y] = (
                    min(255, int(r * brightness)),
                    min(255, int(g * brightness)),
                    min(255, int(b * brightness)),
                    a,
                )
    return out


def _draw_glint(img: Image.Image, x: int, y: int, rad: int, col):
    for d in range(-rad, rad + 1):
        pset(img, x + d, y, col)
        pset(img, x, y + d, col)
    pset(img, x, y, (255, 255, 255, 255))


def build_yui_vfx_sheet(out_dir: str):
    """
    Compiles a true 8-frame x 7-row animated pixel-art VFX spritesheet (80x80 per frame)
    from the 1:1 traced Yui VFX matrices (rippling music circle, live beating equalizer,
    floating notes, undulating music staff, igniting starburst, swaying sakura branch,
    and sweeping golden-pink guitar slash crescent).
    """
    names = ["music_circle", "equalizer", "notes", "music_staff", "star", "sakura_branch", "guitar_slash"]
    S = 80
    FRAMES = 8
    sheet = Image.new("RGBA", (S * FRAMES, S * len(names)), (0, 0, 0, 0))
    meta = {"frameWidth": S, "frameHeight": S, "frames": FRAMES, "effects": {}}

    for row, name in enumerate(names):
        base = render_grid(YUI_VFX[name], VFX_PALETTE)
        meta["effects"][name] = {"row": row, "frames": FRAMES, "fps": 14}

        for f in range(FRAMES):
            t = f / FRAMES
            phase = t * math.pi * 2
            cell = Image.new("RGBA", (S, S), (0, 0, 0, 0))

            if name == "music_circle":
                # Concentric ripple expands + top music note bounces & emits sparkles
                sc = 0.84 + 0.30 * math.sin(t * math.pi)
                nw = max(8, int(round(base.width * sc)))
                nh = max(8, int(round(base.height * sc)))
                spr = _shift_glow(base.resize((nw, nh), Image.NEAREST), 0.95 + 0.25 * math.sin(t * math.pi))
                bob = int(round(math.sin(phase) * 3))
                cell.alpha_composite(spr, dest=((S - nw) // 2, (S - nh) // 2 + bob))
                # Expanding outer ripple pixel ring
                rx = int(14 + t * 24)
                ry = max(4, int(rx * 0.36))
                ring_col = (255, 166, 222, int(220 * (1 - t)))
                for deg in range(0, 360, 12):
                    a = math.radians(deg)
                    pset(cell, S // 2 + int(math.cos(a) * rx), S // 2 + 12 + int(math.sin(a) * ry), ring_col)
                _draw_glint(cell, S // 2 + int(math.cos(phase) * 20), S // 2 - 14 + bob, 2 if f % 2 == 0 else 3, SAKURA_SOFT)

            elif name == "equalizer":
                # Animate each vertical bar column independently to a rhythmic concert beat!
                src = base.load()
                bw, bh = base.size
                ox = (S - bw) // 2
                oy_base = S - 10
                bar_w = max(3, bw // 7)
                for x in range(bw):
                    band = x // bar_w
                    amp = 0.52 + 0.65 * abs(math.sin(phase + band * 1.15))
                    for y in range(bh):
                        c = src[x, y]
                        if c[3] == 0:
                            continue
                        dist_from_bot = bh - 1 - y
                        ny = oy_base - int(round(dist_from_bot * amp))
                        pset(cell, ox + x, ny, c)
                    # Bouncing bright white peak cap at top of each band
                    if x % bar_w == bar_w // 2:
                        peak_y = oy_base - int(round(bh * amp)) - 3
                        pset(cell, ox + x, peak_y, (255, 255, 255, 255))
                        pset(cell, ox + x, peak_y + 1, SAKURA_PINK)

            elif name == "notes":
                # Twin glowing notes bob & float upward with twinkling sparkles
                dy = int(round(6 - t * 14))
                dx = int(round(math.sin(phase) * 4))
                spr = _shift_glow(base, 0.92 + 0.25 * math.sin(phase))
                cell.alpha_composite(spr, dest=((S - spr.width) // 2 + dx, (S - spr.height) // 2 + dy))
                _draw_glint(cell, 16 + (f * 6) % 48, 52 - f * 4, 2, GOLD_GLINT)
                _draw_glint(cell, 62 - (f * 5) % 44, 46 - f * 3, 2, SAKURA_SOFT)

            elif name == "music_staff":
                # Wave undulation travelling along the 5-line curved musical staff!
                src = base.load()
                bw, bh = base.size
                ox = (S - bw) // 2
                oy = (S - bh) // 2
                for x in range(bw):
                    wave_dy = int(round(math.sin(x * 0.22 - phase) * 3.2))
                    # Travelling bright energy crest across the staff
                    crest = abs(((x / max(1, bw)) - t) % 1.0)
                    boost = 1.32 if crest < 0.16 or crest > 0.84 else 1.0
                    for y in range(bh):
                        c = src[x, y]
                        if c[3] == 0:
                            continue
                        if boost > 1.0:
                            c = (min(255, int(c[0] * boost)), min(255, int(c[1] * boost)), min(255, int(c[2] * boost)), c[3])
                        pset(cell, ox + x, oy + y + wave_dy, c)
                _draw_glint(cell, ox + int(t * bw), oy + bh // 2 - 6, 3, (255, 240, 255, 255))

            elif name == "star":
                # Ignites from small core -> explodes -> pulses cross rays & rotates slightly
                sc = [0.45, 0.78, 1.08, 1.24, 1.15, 1.05, 0.96, 0.82][f]
                rot = (f - 2) * 8.0
                nw = max(10, int(round(base.width * sc)))
                nh = max(10, int(round(base.height * sc)))
                spr = base.resize((nw, nh), Image.NEAREST).rotate(rot, resample=Image.NEAREST, expand=True)
                spr = _shift_glow(spr, 1.25 if f in (2, 3, 4) else 0.95)
                cell.alpha_composite(spr, dest=((S - spr.width) // 2, (S - spr.height) // 2))
                # Expanding 4-point concert flare rays
                ray_len = [4, 10, 20, 28, 22, 14, 8, 4][f]
                _draw_glint(cell, S // 2, S // 2, ray_len, SAKURA_SOFT)
                for k in range(4):
                    a = phase + k * 1.57
                    pset(cell, S // 2 + int(math.cos(a) * (14 + f * 3)), S // 2 + int(math.sin(a) * (14 + f * 3)), GOLD_GLINT)

            elif name == "sakura_branch":
                # Gentle sway + blossoms shimmer + drifting sakura petals falling off branch
                rot = math.sin(phase) * 5.0
                spr = _shift_glow(base.rotate(rot, resample=Image.NEAREST, expand=True), 0.95 + 0.18 * math.sin(phase))
                cell.alpha_composite(spr, dest=((S - spr.width) // 2, (S - spr.height) // 2))
                for p in range(6):
                    px0 = (16 + p * 10 + f * 4) % (S - 8)
                    py0 = (18 + p * 9 + f * 5) % (S - 8)
                    pset(cell, px0, py0, SAKURA_PINK)
                    pset(cell, px0 + 1, py0 + 1, SAKURA_SOFT)

            elif name == "guitar_slash":
                # Dynamic sweeping arc from wind-up -> blinding crescent -> dissipating sparks
                sc_x = [0.65, 0.92, 1.18, 1.28, 1.20, 1.08, 0.95, 0.78][f]
                sc_y = [0.75, 1.0, 1.16, 1.24, 1.18, 1.08, 0.95, 0.80][f]
                rot = [-22, -12, -4, 0, 5, 10, 15, 20][f]
                nw = max(8, int(round(base.width * sc_x)))
                nh = max(8, int(round(base.height * sc_y)))
                spr = base.resize((nw, nh), Image.NEAREST).rotate(rot, resample=Image.NEAREST, expand=True)
                spr = _shift_glow(spr, 1.25 if f in (2, 3) else 0.95)
                dx = (S - spr.width) // 2 + (f - 3) * 2
                cell.alpha_composite(spr, dest=(dx, (S - spr.height) // 2))
                for k in range(3):
                    sx = max(4, min(S - 5, S // 2 - 14 + f * 4 - k * 7))
                    sy = max(4, min(S - 5, 18 + k * 20 + (f % 3) * 3))
                    _draw_glint(cell, sx, sy, 2, SAKURA_PINK if k % 2 == 0 else GOLD_GLINT)

            sheet.alpha_composite(cell, dest=(f * S, row * S))

    sheet.save(os.path.join(out_dir, "yui_vfx_sheet.png"))
    with open(os.path.join(out_dir, "yui_vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
