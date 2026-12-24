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


def build_thanhhuyen_vfx_sheet(out_dir: str):
    """
    Compiles a true 8-frame x 7-row animated pixel-art VFX spritesheet (96x96 per frame)
    from the 1:1 traced Thanh Huyền · Dạ Ngọc VFX matrices (blooming jade lotus ring,
    surging jade pillars, whipping jade ribbon, undulating Thanh Long dragon with glowing eyes,
    expanding sacred Halo Seal, swirling lotus petals, and sweeping emerald slash).
    """
    names = ["jade_lotus_ring", "jade_pillars", "jade_ribbon", "thanh_long", "halo_seal", "lotus_petals", "jade_slash"]
    S = 96
    FRAMES = 8
    sheet = Image.new("RGBA", (S * FRAMES, S * len(names)), (0, 0, 0, 0))
    meta = {"frameWidth": S, "frameHeight": S, "frames": FRAMES, "effects": {}}

    for row, name in enumerate(names):
        base = render_grid(TH_VFX[name], TH_VFX_PALETTE)
        meta["effects"][name] = {"row": row, "frames": FRAMES, "fps": 14}

        for f in range(FRAMES):
            t = f / FRAMES
            phase = t * math.pi * 2
            cell = Image.new("RGBA", (S, S), (0, 0, 0, 0))

            if name == "jade_lotus_ring":
                # Blooming jade lotus pulses bright while ripple rings radiate outward + droplets ascend
                sc = [0.65, 0.88, 1.04, 1.12, 1.08, 1.02, 0.96, 0.86][f]
                nw = max(10, int(round(base.width * sc)))
                nh = max(10, int(round(base.height * sc)))
                spr = _shift_glow(base.resize((nw, nh), Image.NEAREST), 1.0 + 0.22 * math.sin(t * math.pi))
                cell.alpha_composite(spr, dest=((S - nw) // 2, (S - nh) // 2 + 4))
                # Rising spirit droplets + expanding water ring
                rx = int(18 + t * 28)
                ry = max(5, int(rx * 0.34))
                ring_c = (156, 234, 224, int(230 * (1 - t)))
                for deg in range(0, 360, 10):
                    a = math.radians(deg)
                    pset(cell, S // 2 + int(math.cos(a) * rx), S // 2 + 16 + int(math.sin(a) * ry), ring_c)
                for k in range(3):
                    _draw_glint(cell, S // 2 - 18 + k * 18, S // 2 + 4 - ((f * 6 + k * 11) % 34), 2, JADE_CORE)

            elif name == "jade_pillars":
                # Surging staggered vertical jade sky-pillars rising smoothly from bottom ring!
                src = base.load()
                bw, bh = base.size
                ox = (S - bw) // 2
                oy_bot = S - 8
                grow = [0.38, 0.72, 1.02, 1.18, 1.14, 1.06, 0.94, 0.76][f]
                for x in range(bw):
                    col_wave = 0.88 + 0.24 * math.sin(phase + x * 0.25)
                    h_scale = grow * col_wave
                    for y in range(bh):
                        c = src[x, y]
                        if c[3] == 0:
                            continue
                        d_bot = bh - 1 - y
                        ny = oy_bot - int(round(d_bot * h_scale))
                        if 2 <= ny < S:
                            pset(cell, ox + x, ny, c)
                for k in range(4):
                    _draw_glint(cell, ox + 10 + (k * 15) % max(10, bw - 14), oy_bot - 14 - ((f * 9 + k * 15) % 62), 2, JADE_CORE)

            elif name == "jade_ribbon":
                # Flowing sinusoidal silk-like jade spirit ribbon whipping forward
                src = base.load()
                bw, bh = base.size
                ox = (S - bw) // 2
                oy = (S - bh) // 2
                for x in range(bw):
                    wdy = int(round(math.sin(x * 0.20 - phase) * 4.5))
                    crest = abs(((x / max(1, bw)) - t) % 1.0)
                    boost = 1.30 if crest < 0.18 or crest > 0.82 else 1.0
                    for y in range(bh):
                        c = src[x, y]
                        if c[3] == 0:
                            continue
                        if boost > 1.0:
                            c = (min(255, int(c[0] * boost)), min(255, int(c[1] * boost)), min(255, int(c[2] * boost)), c[3])
                        pset(cell, ox + x, oy + y + wdy, c)
                _draw_glint(cell, ox + int(t * bw), oy + bh // 2, 3, JADE_CORE)

            elif name == "thanh_long":
                # Undulating serpentine Jade Dragon + blazing eyes + trailing dragon-scale mist!
                src = base.load()
                bw, bh = base.size
                ox = (S - bw) // 2
                oy = (S - bh) // 2
                for x in range(bw):
                    # Stronger wave undulation toward the tail (right side of dragon sprite)
                    amp = 1.8 + 3.2 * (x / max(1, bw))
                    wdy = int(round(math.sin(x * 0.18 - phase) * amp))
                    crest = abs(((x / max(1, bw)) - t) % 1.0)
                    boost = 1.28 if crest < 0.18 else 1.0
                    for y in range(bh):
                        c = src[x, y]
                        if c[3] == 0:
                            continue
                        if boost > 1.0:
                            c = (min(255, int(c[0] * boost)), min(255, int(c[1] * boost)), min(255, int(c[2] * boost)), c[3])
                        pset(cell, ox + x, oy + y + wdy, c)
                # Dragon eye/breath flare near head (left-upper quadrant of sprite)
                _draw_glint(cell, ox + int(bw * 0.22), oy + int(bh * 0.28), 3 if f in (2, 3, 4) else 2, JADE_CORE)
                # Trailing spirit mist sparks off spine
                for k in range(3):
                    _draw_glint(cell, ox + int(bw * (0.4 + k * 0.22)) + (f % 3) * 2, oy + 12 + ((f * 5 + k * 14) % 44), 2, JADE_BRIGHT)

            elif name == "halo_seal":
                # Sacred jade-beaded celestial halo expands from core -> pendants shimmer!
                sc = [0.55, 0.85, 1.05, 1.15, 1.12, 1.06, 1.00, 0.92][f]
                nw = max(10, int(round(base.width * sc)))
                nh = max(10, int(round(base.height * sc)))
                spr = _shift_glow(base.resize((nw, nh), Image.NEAREST), 1.22 if f in (2, 3, 4) else 0.96)
                cell.alpha_composite(spr, dest=((S - nw) // 2, (S - nh) // 2))
                # Sparkling glints orbiting the silver halo rim
                for k in range(3):
                    a = phase + k * 2.094
                    _draw_glint(cell, S // 2 + int(math.cos(a) * 24), S // 2 - 4 + int(math.sin(a) * 24), 2, JADE_CORE)

            elif name == "lotus_petals":
                # Twirling & glowing jade lotus blossom + floating luminous petals
                rot = math.sin(phase) * 10.0
                sc = 0.88 + 0.22 * math.sin(t * math.pi)
                nw = max(10, int(round(base.width * sc)))
                nh = max(10, int(round(base.height * sc)))
                spr = _shift_glow(base.resize((nw, nh), Image.NEAREST).rotate(rot, resample=Image.NEAREST, expand=True), 1.12)
                cell.alpha_composite(spr, dest=((S - spr.width) // 2, (S - spr.height) // 2))
                for p in range(5):
                    px0 = (14 + p * 16 + f * 4) % (S - 10)
                    py0 = (70 - f * 6 - p * 8) % (S - 10)
                    _draw_glint(cell, px0, py0, 2, JADE_BRIGHT)

            elif name == "jade_slash":
                # Sweeping razor-sharp emerald crescent arc
                sc_x = [0.60, 0.92, 1.22, 1.32, 1.22, 1.08, 0.92, 0.72][f]
                sc_y = [0.72, 1.02, 1.18, 1.26, 1.20, 1.08, 0.94, 0.78][f]
                rot = [-24, -14, -5, 0, 6, 12, 18, 24][f]
                nw = max(8, int(round(base.width * sc_x)))
                nh = max(8, int(round(base.height * sc_y)))
                spr = _shift_glow(base.resize((nw, nh), Image.NEAREST).rotate(rot, resample=Image.NEAREST, expand=True), 1.28 if f in (2, 3) else 0.96)
                dx = (S - spr.width) // 2 + (f - 3) * 3
                cell.alpha_composite(spr, dest=(dx, (S - spr.height) // 2))
                for k in range(3):
                    _draw_glint(cell, max(6, min(S - 6, S // 2 - 12 + f * 4 - k * 8)), max(6, min(S - 6, 20 + k * 24)), 2, JADE_CORE)

            sheet.alpha_composite(cell, dest=(f * S, row * S))

    sheet.save(os.path.join(out_dir, "thanhhuyen_vfx_sheet.png"))
    with open(os.path.join(out_dir, "thanhhuyen_vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
