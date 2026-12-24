"""
1:1 Procedural Pixel-Art Tracer for Yui Hirasawa (K-ON!) — Admin Exclusive Skin.
Every pixel is hand-plotted procedurally (ZERO image cropping or external sampling)
matching the exact palette, proportions, hairpins, Sakuragaoka blazer uniform,
Gibson Les Paul "Giita", and sakura/music motifs from the design sheet.
"""
import math
import os
from PIL import Image

# Exact 8-color core palette + supporting shades traced from reference sheet
YUI_OUTLINE = (62, 43, 39, 255)       # #3e2b27 Espresso outline / deepest hair shade
YUI_NAVY_OUT = (51, 55, 84, 255)      # #333754 Dark navy blazer/skirt outline
YUI_HAIR_DARK = (98, 58, 42, 255)     # Chestnut deep shadow
YUI_HAIR = (132, 82, 59, 255)         # #84523b Chestnut hair base
YUI_HAIR_HI = (172, 114, 82, 255)     # Warm chestnut hair highlight
YUI_HAIR_SPEC = (206, 152, 114, 255)  # Hair glossy shine band
YUI_SKIN = (246, 208, 177, 255)       # #f6d0b1 Warm skin tone
YUI_SKIN_SHADE = (224, 172, 144, 255) # Chin/neck shadow
YUI_BLUSH = (244, 144, 158, 255)      # Soft cheek blush
YUI_BLINK = (94, 58, 48, 255)         # Closed/winking eye lash
YUI_EYE_DARK = (54, 34, 30, 255)      # Upper iris / pupil
YUI_EYE_BROWN = (122, 70, 52, 255)    # Warm brown iris lower highlight
YUI_MOUTH = (196, 86, 98, 255)        # Open happy mouth inside
YUI_TONGUE = (242, 146, 154, 255)     # Open mouth highlight
YUI_CLIP = (245, 202, 82, 255)        # #f5ca52 Signature yellow twin hairpins
YUI_CLIP_SHADE = (212, 154, 42, 255)  # Hairpin warm gold shade
YUI_BLAZER = (93, 105, 152, 255)      # #5d6998 Sakuragaoka navy blazer
YUI_BLAZER_DK = (64, 73, 114, 255)    # Blazer shade & folds
YUI_BLAZER_HI = (124, 138, 188, 255)  # Lapel / shoulder highlight
YUI_SKIRT = (56, 61, 96, 255)         # Pleated school skirt
YUI_SKIRT_DK = (40, 44, 74, 255)      # Skirt pleat groove
YUI_RIBBON = (143, 176, 224, 255)     # #8fb0e0 Light-blue school ribbon
YUI_RIBBON_DK = (102, 136, 190, 255)  # Ribbon knot shadow
YUI_SOCK = (211, 226, 245, 255)       # #d3e2f5 White shirt collar & socks shade
YUI_WHITE = (245, 248, 255, 255)      # Crisp collar / socks / eye shine
YUI_LOAFER = (118, 68, 48, 255)       # Brown leather loafer
YUI_LOAFER_DK = (66, 38, 30, 255)     # Loafer sole

# Giita (Cherry Sunburst Gibson Les Paul) palette
GUITAR_RED = (198, 52, 56, 255)
GUITAR_ORANGE = (240, 154, 62, 255)
GUITAR_GOLD = (252, 212, 118, 255)
GUITAR_NECK = (86, 44, 34, 255)
GUITAR_PICK = (246, 232, 206, 255)
GUITAR_METAL = (218, 228, 244, 255)

# VFX / Sakura / K-ON accent palette
SAKURA_HOT = (232, 82, 162, 255)
SAKURA_PINK = (255, 146, 204, 255)
SAKURA_SOFT = (255, 204, 232, 255)
SAKURA_STEM = (96, 56, 74, 255)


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


def add_yui_outline(img: Image.Image) -> Image.Image:
    """Pixel outline using dark espresso for upper body/hair & dark navy for skirt/blazer edges."""
    w, h = img.size
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                neighbor_c = None
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 210:
                        neighbor_c = src[nx, ny]
                        break
                if neighbor_c is not None:
                    # Use dark navy outline around blue clothes, dark espresso elsewhere
                    is_blue = neighbor_c[2] > neighbor_c[0] + 18 and neighbor_c[2] > 90
                    dst[x, y] = YUI_NAVY_OUT if is_blue else YUI_OUTLINE
    return out


def _draw_yui_head(
    img: Image.Image,
    cx: int,
    ty: int,
    direction: str,
    expr: str = "smile",  # smile | happy_open | wink | closed_happy | cheer
):
    """
    Plots Yui's signature chestnut fluffy bob (approx 18w x 16h), wispy bangs,
    stacked twin yellow hairpins on viewer's left side (her right temple),
    and large warm brown eyes + blush.
    """
    if direction == "up":
        # Full fluffy chestnut bob from behind with tapered side flare & highlight arc
        widths = [
            (0, -4, 4),
            (1, -6, 6),
            (2, -7, 7),
            (3, -8, 8),
            (4, -8, 8),
            (5, -8, 8),
            (6, -8, 8),
            (7, -8, 8),
            (8, -8, 8),
            (9, -8, 8),
            (10, -8, 8),
            (11, -7, 7),
            (12, -7, 7),
            (13, -6, 6),
            (14, -5, 5),
        ]
        for dy, x0, x1 in widths:
            phline(img, cx + x0, cx + x1, ty + dy, YUI_HAIR)
        # Crown highlight arc
        phline(img, cx - 5, cx + 5, ty + 3, YUI_HAIR_HI)
        phline(img, cx - 6, cx + 6, ty + 4, YUI_HAIR_HI)
        phline(img, cx - 4, cx + 4, ty + 5, YUI_HAIR_SPEC)
        # Deep hair tips shadow along neck/bob hem
        phline(img, cx - 6, cx + 6, ty + 12, YUI_HAIR_DARK)
        phline(img, cx - 5, cx + 5, ty + 13, YUI_HAIR_DARK)
        phline(img, cx - 4, cx + 4, ty + 14, YUI_HAIR_DARK)
        # Tapered fluffy cheek-tip flicks
        pset(img, cx - 9, ty + 10, YUI_HAIR)
        pset(img, cx + 9, ty + 10, YUI_HAIR)
        # Subtle ear peek on side if any
        return

    if direction == "side":
        # Facing RIGHT (mirroring handles left in renderer)
        widths = [
            (0, -5, 3),
            (1, -6, 5),
            (2, -7, 6),
            (3, -8, 7),
            (4, -8, 7),
            (5, -8, 7),
            (6, -8, 7),
            (7, -8, 7),
            (8, -8, 6),
            (9, -8, 6),
            (10, -8, 5),
            (11, -7, 4),
            (12, -6, 2),
            (13, -5, -1),
        ]
        for dy, x0, x1 in widths:
            phline(img, cx + x0, cx + x1, ty + dy, YUI_HAIR)
        # Crown highlight
        phline(img, cx - 5, cx + 3, ty + 3, YUI_HAIR_HI)
        phline(img, cx - 4, cx + 2, ty + 4, YUI_HAIR_SPEC)
        # Face profile on right half (x from cx-1 to cx+5)
        prect(img, cx - 1, ty + 7, 7, 7, YUI_SKIN)
        phline(img, cx, cx + 5, ty + 14, YUI_SKIN)
        # Jaw/ear skin & hair lock curving over cheek
        prect(img, cx - 3, ty + 7, 2, 6, YUI_HAIR_DARK)
        prect(img, cx - 4, ty + 9, 2, 4, YUI_HAIR)
        # Signature bang over forehead + twin hairpins at temple (x: cx-2..cx+1)
        phline(img, cx - 1, cx + 6, ty + 6, YUI_HAIR)
        phline(img, cx + 1, cx + 6, ty + 7, YUI_HAIR)
        pset(img, cx + 5, ty + 8, YUI_HAIR)
        # Twin yellow hairpins stacked clearly
        phline(img, cx - 2, cx + 1, ty + 5, YUI_CLIP)
        phline(img, cx - 2, cx + 1, ty + 7, YUI_CLIP)
        # Expressive right-facing eye + blush + smile
        if expr == "closed_happy":
            phline(img, cx + 2, cx + 4, ty + 10, YUI_BLINK)
            pset(img, cx + 1, ty + 11, YUI_BLINK)
        else:
            prect(img, cx + 2, ty + 9, 2, 4, YUI_EYE_DARK)
            pset(img, cx + 2, ty + 9, YUI_WHITE)
            pset(img, cx + 2, ty + 12, YUI_EYE_BROWN)
        pset(img, cx + 1, ty + 13, YUI_BLUSH)
        pset(img, cx + 2, ty + 13, YUI_BLUSH)
        if expr in ("happy_open", "cheer"):
            prect(img, cx + 4, ty + 12, 2, 2, YUI_MOUTH)
        else:
            pset(img, cx + 5, ty + 13, YUI_OUTLINE)
        # Back hair bottom curl shadow
        phline(img, cx - 6, cx - 2, ty + 12, YUI_HAIR_DARK)
        return

    # DOWN (Front / 3-quarter faithful to reference)
    crown = [
        (0, -4, 4),
        (1, -6, 6),
        (2, -7, 7),
        (3, -8, 8),
        (4, -8, 8),
        (5, -8, 8),
        (6, -9, 9),
        (7, -9, 9),
        (8, -9, 9),
        (9, -9, 9),
        (10, -9, 9),
        (11, -8, 8),
        (12, -8, 8),
        (13, -7, 7),
    ]
    for dy, x0, x1 in crown:
        phline(img, cx + x0, cx + x1, ty + dy, YUI_HAIR)

    # Fluffy bottom shoulder locks flaring left & right
    pset(img, cx - 9, ty + 11, YUI_HAIR_DARK)
    pset(img, cx + 9, ty + 11, YUI_HAIR_DARK)
    pset(img, cx - 8, ty + 13, YUI_HAIR_DARK)
    pset(img, cx + 8, ty + 13, YUI_HAIR_DARK)

    # Warm highlight ring across upper hair
    phline(img, cx - 5, cx + 5, ty + 2, YUI_HAIR_HI)
    phline(img, cx - 6, cx + 6, ty + 3, YUI_HAIR_HI)
    phline(img, cx - 4, cx + 4, ty + 4, YUI_HAIR_SPEC)

    # Face oval
    prect(img, cx - 5, ty + 7, 11, 7, YUI_SKIN)
    phline(img, cx - 4, cx + 4, ty + 14, YUI_SKIN)
    # Soft forehead shadow from bangs
    phline(img, cx - 5, cx + 5, ty + 7, YUI_SKIN_SHADE)

    # Wispy parted bangs over forehead
    phline(img, cx - 6, cx + 6, ty + 5, YUI_HAIR)
    phline(img, cx - 6, cx + 6, ty + 6, YUI_HAIR)
    # Textured uneven bang strands (middle, left, right)
    pset(img, cx - 5, ty + 7, YUI_HAIR)
    pset(img, cx - 3, ty + 7, YUI_HAIR)
    pset(img, cx, ty + 7, YUI_HAIR)
    pset(img, cx + 1, ty + 7, YUI_HAIR)
    pset(img, cx + 3, ty + 7, YUI_HAIR)
    pset(img, cx + 5, ty + 7, YUI_HAIR)
    pset(img, cx, ty + 8, YUI_HAIR_DARK)
    # Side face-framing hair locks
    prect(img, cx - 7, ty + 8, 2, 5, YUI_HAIR)
    prect(img, cx + 6, ty + 8, 2, 5, YUI_HAIR)
    pset(img, cx - 6, ty + 12, YUI_HAIR_DARK)
    pset(img, cx + 6, ty + 12, YUI_HAIR_DARK)

    # Signature TWIN YELLOW HAIRPINS on viewer's LEFT temple (cx-7 .. cx-4)
    phline(img, cx - 7, cx - 4, ty + 4, YUI_CLIP)
    pset(img, cx - 4, ty + 5, YUI_CLIP_SHADE)
    phline(img, cx - 7, cx - 4, ty + 6, YUI_CLIP)
    pset(img, cx - 7, ty + 4, YUI_CLIP)

    # Eyes (large cute K-ON brown eyes with crisp white sparkle)
    # Left eye at cx-4..cx-3, right eye at cx+3..cx+4
    if expr == "closed_happy":
        phline(img, cx - 4, cx - 2, ty + 10, YUI_BLINK)
        phline(img, cx + 2, cx + 4, ty + 10, YUI_BLINK)
        pset(img, cx - 5, ty + 11, YUI_BLINK)
        pset(img, cx + 5, ty + 11, YUI_BLINK)
    elif expr == "wink":
        # Left eye winking happy (>), right eye open wide
        pset(img, cx - 4, ty + 9, YUI_BLINK)
        pset(img, cx - 3, ty + 10, YUI_BLINK)
        pset(img, cx - 4, ty + 11, YUI_BLINK)
        prect(img, cx + 3, ty + 9, 2, 3, YUI_EYE_DARK)
        pset(img, cx + 3, ty + 9, YUI_WHITE)
        phline(img, cx + 3, cx + 4, ty + 12, YUI_EYE_BROWN)
    else:
        for ex in (cx - 4, cx + 3):
            prect(img, ex, ty + 9, 2, 3, YUI_EYE_DARK)
            pset(img, ex, ty + 9, YUI_WHITE)       # bright anime specular dot
            phline(img, ex, ex + 1, ty + 12, YUI_EYE_BROWN)

    # Rosy cheek blushes
    phline(img, cx - 5, cx - 4, ty + 12, YUI_BLUSH)
    phline(img, cx + 4, cx + 5, ty + 12, YUI_BLUSH)

    # Mouth expression
    if expr in ("happy_open", "cheer"):
        phline(img, cx - 1, cx + 1, ty + 13, YUI_MOUTH)
        pset(img, cx, ty + 14, YUI_TONGUE)
    else:
        pset(img, cx, ty + 13, YUI_MOUTH)
        pset(img, cx - 1, ty + 13, YUI_SKIN_SHADE)
        pset(img, cx + 1, ty + 13, YUI_SKIN_SHADE)


def draw_giita(img: Image.Image, gx: int, gy: int, angle_mode: str = "diagonal"):
    """
    Plots Yui's Cherry Sunburst Gibson Les Paul ('Giita') procedurally.
    angle_mode:
      - 'diagonal': strapped across torso in guitar cast pose (neck up-right)
      - 'hover': horizontal surfboard mode for Ngự Kiếm flying
    """
    if angle_mode == "hover":
        # Wide horizontal Les Paul floating board under feet
        prect(img, gx - 12, gy, 11, 5, GUITAR_RED)
        prect(img, gx - 10, gy + 1, 7, 3, GUITAR_ORANGE)
        prect(img, gx - 8, gy + 2, 4, 1, GUITAR_GOLD)
        prect(img, gx - 5, gy + 2, 3, 2, GUITAR_PICK)
        # Neck & headstock extending right
        phline(img, gx - 1, gx + 10, gy + 2, GUITAR_NECK)
        phline(img, gx - 1, gx + 10, gy + 1, GUITAR_PICK)
        prect(img, gx + 10, gy + 1, 3, 3, GUITAR_NECK)
        pset(img, gx + 11, gy + 1, GUITAR_METAL)
        pset(img, gx + 12, gy + 3, GUITAR_METAL)
        return

    # Diagonal strumming pose across chest/hip (lower-left body -> upper-right headstock)
    # Cherry sunburst rounded Les Paul body around (gx-3..gx+2, gy-1..gy+4)
    body = [
        (-4, 0, 2),
        (-3, -1, 3),
        (-2, -1, 4),
        (-1, -1, 4),
        (0, -1, 3),
        (1, 0, 3),
    ]
    for dx, y0, y1 in body:
        for dy in range(y0, y1 + 1):
            pset(img, gx + dx, gy + dy, GUITAR_RED)
    # Warm amber sunburst center + cream pickguard
    prect(img, gx - 3, gy, 3, 3, GUITAR_ORANGE)
    pset(img, gx - 2, gy + 1, GUITAR_GOLD)
    pset(img, gx, gy + 2, GUITAR_PICK)
    pset(img, gx - 1, gy + 3, GUITAR_PICK)
    pset(img, gx - 1, gy + 1, GUITAR_METAL)  # pickup highlight
    # Neck angled up-right from body
    for i in range(1, 9):
        nx = gx + i
        ny = gy - (i // 2)
        pset(img, nx, ny, GUITAR_NECK)
        pset(img, nx, ny - 1, GUITAR_PICK if i < 7 else GUITAR_NECK)
    # Headstock + tuning pegs
    prect(img, gx + 8, gy - 5, 3, 2, GUITAR_NECK)
    pset(img, gx + 9, gy - 6, GUITAR_METAL)
    pset(img, gx + 10, gy - 4, GUITAR_METAL)


def draw_yui_frame(anim: str, direction: str, frame: int) -> Image.Image:
    """
    Renders a single 56x56 frame matching the 54-col layout of cultivator_sheet.png.
    Center X = 28, ground foot line Y = 45.
    """
    W, H = 56, 56
    cell = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cx = 28

    bob = 0
    leg_l = 0
    leg_r = 0
    arm_l_dy = 0
    arm_r_dy = 0
    lean_x = 0
    jump_y = 0
    expr = "smile"
    blink = False

    if anim == "idle":
        bob = [0, 0, 1, 0][frame % 4]
        if frame % 4 == 3:
            expr = "closed_happy"
            blink = True
        elif frame % 4 == 1:
            expr = "happy_open"
    elif anim == "walk":
        bob = [0, -1, 0, 0, -1, 0][frame % 6]
        leg_l = [-2, -1, 0, 2, 1, 0][frame % 6]
        leg_r = [2, 1, 0, -2, -1, 0][frame % 6]
        arm_l_dy = [1, 1, 0, -1, -1, 0][frame % 6]
        arm_r_dy = [-1, -1, 0, 1, 1, 0][frame % 6]
        if direction == "side":
            lean_x = 1
        expr = "happy_open" if (frame % 6 in (1, 4)) else "smile"
    elif anim == "meditate":
        bob = [0, -1, -1, 0][frame % 4]
        expr = "closed_happy"
    elif anim == "ngukiem":
        bob = [0, -1, -2, -1][frame % 4]
        jump_y = -4
        expr = "happy_open" if frame % 2 == 0 else "wink"
    elif anim == "cast":
        bob = [0, -1, 0, 1][frame % 4]
        lean_x = [0, 1, 1, 0][frame % 4]
        expr = "happy_open"
    elif anim == "breakthrough":
        jump_y = [0, -5, -7, -2][frame % 4]
        expr = "wink" if frame % 4 == 2 else "cheer"

    hy = 8 + bob + jump_y
    by = 23 + bob + jump_y

    # ---------------- MEDITATE POSE (Sitting happily with Giita) ----------------
    if anim == "meditate":
        _draw_yui_head(cell, cx, hy + 2, "down", expr="closed_happy")
        # Sitting blazer torso
        prect(cell, cx - 5, by + 2, 11, 8, YUI_BLAZER)
        phline(cell, cx - 4, cx + 4, by + 2, YUI_BLAZER_HI)
        # White collar + blue ribbon
        phline(cell, cx - 2, cx + 2, by + 2, YUI_WHITE)
        pset(cell, cx, by + 3, YUI_RIBBON)
        pset(cell, cx - 1, by + 4, YUI_RIBBON)
        pset(cell, cx + 1, by + 4, YUI_RIBBON)
        # Spread pleated skirt over folded knees
        prect(cell, cx - 7, by + 10, 15, 4, YUI_SKIRT)
        pset(cell, cx - 4, by + 10, YUI_SKIRT_DK)
        pset(cell, cx, by + 10, YUI_SKIRT_DK)
        pset(cell, cx + 4, by + 10, YUI_SKIRT_DK)
        # Folded white socks + loafers at sides
        prect(cell, cx - 7, by + 14, 4, 2, YUI_SOCK)
        prect(cell, cx + 4, by + 14, 4, 2, YUI_SOCK)
        prect(cell, cx - 8, by + 15, 3, 2, YUI_LOAFER)
        prect(cell, cx + 6, by + 15, 3, 2, YUI_LOAFER)
        # Holding Giita lovingly across lap
        draw_giita(cell, cx - 1, by + 9, "diagonal")
        outlined = add_yui_outline(cell)
        # Floating sakura petals & musical note aura
        petal_dy = [0, -1, -2, -1][frame % 4]
        pset(outlined, cx - 13, by + 3 + petal_dy, SAKURA_PINK)
        pset(outlined, cx - 12, by + 4 + petal_dy, SAKURA_SOFT)
        pset(outlined, cx + 13, by + 1 - petal_dy, SAKURA_PINK)
        # Little floating 8th note top right
        ny = hy + 3 + petal_dy
        pset(outlined, cx + 13, ny, SAKURA_HOT)
        pset(outlined, cx + 13, ny + 1, SAKURA_HOT)
        pset(outlined, cx + 13, ny + 2, SAKURA_HOT)
        pset(outlined, cx + 14, ny, SAKURA_PINK)
        pset(outlined, cx + 12, ny + 2, SAKURA_HOT)
        return outlined

    # ---------------- NGU KIEM POSE (Hover-surfing on Giita!) ----------------
    if anim == "ngukiem":
        # Hovering Yui standing/balancing happily on Giita surfboard
        draw_giita(cell, cx, by + 17, "hover")
        _draw_yui_head(cell, cx, hy - 1, direction, expr=expr)
        # Cheerful open arms balancing
        if direction == "side":
            prect(cell, cx - 3, by, 7, 9, YUI_BLAZER)
            prect(cell, cx - 4, by + 9, 9, 4, YUI_SKIRT)
            pset(cell, cx + 2, by, YUI_WHITE)
            pset(cell, cx + 3, by + 1, YUI_RIBBON)
            # Raised back arm & forward arm
            prect(cell, cx - 6, by + 1, 3, 4, YUI_BLAZER_HI)
            pset(cell, cx - 6, by + 5, YUI_SKIN)
            prect(cell, cx + 4, by + 2, 3, 4, YUI_BLAZER_HI)
            pset(cell, cx + 6, by + 6, YUI_SKIN)
            # Standing legs on guitar deck
            prect(cell, cx - 2, by + 13, 2, 2, YUI_SKIN)
            prect(cell, cx + 1, by + 13, 2, 2, YUI_SKIN)
            prect(cell, cx - 2, by + 15, 2, 2, YUI_WHITE)
            prect(cell, cx + 1, by + 15, 2, 2, YUI_WHITE)
            prect(cell, cx - 2, by + 17, 3, 2, YUI_LOAFER)
            prect(cell, cx + 1, by + 17, 3, 2, YUI_LOAFER)
        else:
            prect(cell, cx - 5, by, 11, 9, YUI_BLAZER)
            if direction == "down":
                phline(cell, cx - 2, cx + 2, by, YUI_WHITE)
                pset(cell, cx, by + 1, YUI_RIBBON)
                pset(cell, cx - 1, by + 2, YUI_RIBBON)
                pset(cell, cx + 1, by + 2, YUI_RIBBON)
            prect(cell, cx - 6, by + 9, 13, 4, YUI_SKIRT)
            # Outstretched balancing arms
            prect(cell, cx - 8, by + 1, 3, 5, YUI_BLAZER_HI)
            pset(cell, cx - 8, by + 6, YUI_SKIN)
            prect(cell, cx + 6, by + 1, 3, 5, YUI_BLAZER_HI)
            pset(cell, cx + 8, by + 6, YUI_SKIN)
            # Socks + loafers on hover guitar
            prect(cell, cx - 4, by + 13, 3, 2, YUI_SKIN)
            prect(cell, cx + 2, by + 13, 3, 2, YUI_SKIN)
            prect(cell, cx - 4, by + 15, 3, 2, YUI_WHITE)
            prect(cell, cx + 2, by + 15, 3, 2, YUI_WHITE)
            prect(cell, cx - 4, by + 17, 3, 2, YUI_LOAFER)
            prect(cell, cx + 2, by + 17, 3, 2, YUI_LOAFER)

        outlined = add_yui_outline(cell)
        # Sparkling K-ON! music soundwave glow under flying guitar
        glow_w = [10, 12, 14, 12][frame % 4]
        phline(outlined, cx - glow_w, cx + glow_w, by + 21, SAKURA_PINK)
        phline(outlined, cx - glow_w + 3, cx + glow_w - 3, by + 23, SAKURA_SOFT)
        pset(outlined, cx - 14 + (frame * 2) % 4, by + 18, YUI_CLIP)
        pset(outlined, cx + 14 - (frame * 2) % 4, by + 16, SAKURA_HOT)
        return outlined

    # ---------------- STANDARD / WALK / CAST / BREAKTHROUGH ----------------
    body_cx = cx + lean_x

    # 1. Head
    _draw_yui_head(cell, body_cx, hy, direction, expr=expr)

    # 2. Legs, white school socks, brown loafers (drawn below skirt)
    foot_base = by + 19
    if direction == "side":
        # Back & front legs stride cleanly (matching reference Đi bộ / Chạy)
        l_x = body_cx - 2 + (leg_l // 1)
        r_x = body_cx + 1 + (leg_r // 1)
        # Bare knee strip + white socks + brown loafers
        prect(cell, l_x, by + 13, 2, 2, YUI_SKIN)
        prect(cell, r_x, by + 13, 2, 2, YUI_SKIN)
        prect(cell, l_x, by + 15, 2, 3, YUI_SOCK)
        prect(cell, r_x, by + 15, 2, 3, YUI_WHITE)
        prect(cell, l_x, by + 18, 3, 2, YUI_LOAFER_DK)
        prect(cell, r_x, by + 18, 4, 2, YUI_LOAFER)
    else:
        ly_off = max(-2, min(1, leg_l)) if anim == "walk" else 0
        ry_off = max(-2, min(1, leg_r)) if anim == "walk" else 0
        # Left leg (cx - 4) & right leg (cx + 2)
        for lx, yoff in ((body_cx - 4, ly_off), (body_cx + 2, ry_off)):
            prect(cell, lx, by + 13 + yoff, 3, 2, YUI_SKIN)
            prect(cell, lx, by + 15 + yoff, 3, 3, YUI_WHITE)
            pset(cell, lx + 2, by + 15 + yoff, YUI_SOCK)
            prect(cell, lx, by + 18 + yoff, 3, 2, YUI_LOAFER)
            pset(cell, lx + 1, by + 19 + yoff, YUI_LOAFER_DK)

    # 3. Pleated School Skirt
    if direction == "side":
        prect(cell, body_cx - 4, by + 9, 9, 5, YUI_SKIRT)
        phline(cell, body_cx - 5, body_cx + 5, by + 13, YUI_SKIRT)
        pset(cell, body_cx - 2, by + 11, YUI_SKIRT_DK)
        pset(cell, body_cx + 1, by + 11, YUI_SKIRT_DK)
    else:
        prect(cell, body_cx - 6, by + 9, 13, 5, YUI_SKIRT)
        phline(cell, body_cx - 7, body_cx + 7, by + 12, YUI_SKIRT)
        phline(cell, body_cx - 7, body_cx + 7, by + 13, YUI_SKIRT)
        for px_off in (-5, -2, 1, 4):
            prect(cell, body_cx + px_off, by + 10, 1, 4, YUI_SKIRT_DK)

    # 4. Navy Sakuragaoka Blazer + White Collar + Light Blue Ribbon
    if direction == "side":
        prect(cell, body_cx - 4, by, 8, 10, YUI_BLAZER)
        prect(cell, body_cx - 4, by + 1, 3, 8, YUI_BLAZER_DK)
        # White shirt collar & blue ribbon at front chest edge
        pset(cell, body_cx + 2, by, YUI_WHITE)
        pset(cell, body_cx + 3, by, YUI_WHITE)
        pset(cell, body_cx + 3, by + 1, YUI_RIBBON)
        pset(cell, body_cx + 4, by + 2, YUI_RIBBON)
        # Swinging sleeve arm
        prect(cell, body_cx - 1, by + 2 + arm_l_dy, 3, 6, YUI_BLAZER_HI)
        prect(cell, body_cx - 1, by + 8 + arm_l_dy, 2, 2, YUI_SKIN)
    else:
        prect(cell, body_cx - 5, by, 11, 10, YUI_BLAZER)
        phline(cell, body_cx - 5, body_cx + 5, by, YUI_BLAZER_HI)
        if direction == "down":
            # Crisp white V collar
            phline(cell, body_cx - 3, body_cx + 3, by, YUI_WHITE)
            phline(cell, body_cx - 2, body_cx + 2, by + 1, YUI_SOCK)
            # Light-blue ribbon bow & trailing tails (#8fb0e0)
            pset(cell, body_cx, by + 1, YUI_RIBBON)
            pset(cell, body_cx - 1, by + 1, YUI_RIBBON_DK)
            pset(cell, body_cx + 1, by + 1, YUI_RIBBON_DK)
            pset(cell, body_cx - 1, by + 2, YUI_RIBBON)
            pset(cell, cx + 1 + lean_x, by + 2, YUI_RIBBON)
            pset(cell, body_cx - 1, by + 3, YUI_RIBBON_DK)
            pset(cell, body_cx + 1, by + 3, YUI_RIBBON_DK)
            # Blazer bottom button/seam
            pset(cell, body_cx, by + 5, YUI_BLAZER_HI)
            pset(cell, body_cx, by + 7, YUI_BLAZER_DK)
        else:
            # Back vent shade on blazer
            prect(cell, body_cx - 1, by + 5, 2, 5, YUI_BLAZER_DK)
            phline(cell, body_cx - 3, body_cx + 3, by, YUI_SOCK)

        # Arms
        if anim == "breakthrough":
            # Raised excited arms cheering!
            prect(cell, body_cx - 8, by - 4, 3, 6, YUI_BLAZER_HI)
            prect(cell, body_cx - 8, by - 6, 2, 2, YUI_SKIN)
            prect(cell, body_cx + 6, by - 4, 3, 6, YUI_BLAZER_HI)
            prect(cell, body_cx + 7, by - 6, 2, 2, YUI_SKIN)
        elif anim == "cast":
            # Gripping & strumming Giita diagonally across torso
            prect(cell, body_cx - 7, by + 2, 3, 5, YUI_BLAZER_HI)
            pset(cell, body_cx - 5, by + 6, YUI_SKIN)
            prect(cell, body_cx + 5, by + 1, 3, 5, YUI_BLAZER_HI)
            pset(cell, body_cx + 5, by + 4, YUI_SKIN)
        else:
            prect(cell, body_cx - 7, by + 1 + arm_l_dy, 2, 6, YUI_BLAZER_DK)
            prect(cell, body_cx - 7, by + 7 + arm_l_dy, 2, 2, YUI_SKIN)
            prect(cell, body_cx + 6, by + 1 + arm_r_dy, 2, 6, YUI_BLAZER_HI)
            prect(cell, body_cx + 6, by + 7 + arm_r_dy, 2, 2, YUI_SKIN)

    # 5. Held Giita in Cast Pose (Rocking out!)
    if anim == "cast":
        strum_off = [0, 1, 0, -1][frame % 4]
        draw_giita(cell, body_cx - 1, by + 6 + strum_off, "diagonal")

    outlined = add_yui_outline(cell)

    # 6. Signature VFX sparkles in Cast & Breakthrough frames
    if anim == "cast":
        arc_x = body_cx + 9 + (frame % 2) * 2
        arc_y = by + 2 - (frame % 3) * 2
        pset(outlined, arc_x, arc_y, SAKURA_PINK)
        pset(outlined, arc_x + 1, arc_y + 1, SAKURA_SOFT)
        pset(outlined, arc_x + 1, arc_y + 2, SAKURA_HOT)
        pset(outlined, arc_x - 1, arc_y + 4, YUI_CLIP)
    elif anim == "breakthrough":
        for i, c in enumerate((SAKURA_PINK, YUI_CLIP, SAKURA_SOFT, SAKURA_HOT)):
            ang = frame * 0.9 + i * 1.57
            sx = int(round(body_cx + math.cos(ang) * 14))
            sy = int(round(by + 2 + math.sin(ang) * 12))
            pset(outlined, sx, sy, c)

    return outlined


def build_yui_portrait(out_dir: str):
    """
    Renders a crisp 64x64 procedural traced pixel portrait matching the upper-left card
    of the K-ON! Yui design sheet (warm happy smile, twin hairpins, light-blue ribbon,
    navy blazer, and cherry blossom branches against deep plum sky).
    """
    S = 64
    img = Image.new("RGBA", (S, S), (28, 18, 42, 255))

    # Deep twilight gradient sky background
    for y in range(S):
        r = int(28 + (y / S) * 24)
        g = int(18 + (y / S) * 16)
        b = int(46 + (y / S) * 26)
        phline(img, 0, S - 1, y, (r, g, b, 255))

    # Organic 5-petal pixel cherry blossoms & drifting petals framing portrait
    def draw_sakura_flower(px: int, py: int, scale: int = 1):
        petals = [(0, -3), (3, -1), (2, 2), (-2, 2), (-3, -1)]
        for ox, oy in petals:
            for sy in range(-scale, scale + 1):
                for sx in range(-scale, scale + 1):
                    if abs(sx) + abs(sy) <= scale + 1:
                        pset(img, px + ox + sx, py + oy + sy, SAKURA_PINK)
            pset(img, px + ox, py + oy, SAKURA_SOFT)
        pset(img, px, py, SAKURA_HOT)
        pset(img, px + 1, py, (255, 224, 158, 255))

    # Branch & blossom clusters
    for x in range(0, 21):
        pset(img, x, 13 - x // 6, SAKURA_STEM)
        pset(img, x, 14 - x // 6, SAKURA_STEM)
    for x in range(43, 64):
        pset(img, x, 12 - (63 - x) // 6, SAKURA_STEM)
        pset(img, x, 13 - (63 - x) // 6, SAKURA_STEM)

    for fx, fy, sc in [
        (7, 10, 2), (16, 7, 2), (4, 21, 2), (12, 16, 1),
        (56, 9, 2), (47, 6, 2), (58, 20, 2), (51, 16, 1),
        (57, 34, 1), (6, 36, 1), (53, 44, 1), (10, 46, 1),
    ]:
        draw_sakura_flower(fx, fy, sc)
    # Scattered falling 2px petals
    for px0, py0 in [(24, 5), (39, 4), (4, 53), (60, 50), (20, 12), (43, 14)]:
        pset(img, px0, py0, SAKURA_SOFT)
        pset(img, px0 + 1, py0 + 1, SAKURA_PINK)

    # Create character portrait layer with clean espresso pixel outline
    ch = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    cx = 32

    # Shoulders & Navy Sakuragaoka Blazer (y = 45..63)
    for y in range(46, 64):
        half_w = 13 + (y - 46) // 3
        phline(ch, cx - half_w, cx + half_w, y, YUI_BLAZER)
        phline(ch, cx - half_w, cx - half_w + 4, y, YUI_BLAZER_DK)
        phline(ch, cx + half_w - 4, cx + half_w, y, YUI_BLAZER_DK)
    # Lapels
    for i in range(9):
        prect(ch, cx - 7 + i // 2, 47 + i, 2, 2, YUI_BLAZER_HI)
        prect(ch, cx + 6 - i // 2, 47 + i, 2, 2, YUI_BLAZER_HI)
    # Crisp White Sailor Collar
    for y in range(46, 57):
        w_half = max(1, 7 - (y - 46) // 2)
        phline(ch, cx - w_half, cx + w_half, y, YUI_WHITE)
    phline(ch, cx - 6, cx + 6, 46, YUI_SOCK)
    # Light-Blue School Ribbon Bow (#8fb0e0)
    prect(ch, cx - 5, 49, 4, 4, YUI_RIBBON)
    prect(ch, cx + 2, 49, 4, 4, YUI_RIBBON)
    prect(ch, cx - 1, 49, 3, 3, YUI_RIBBON_DK)
    prect(ch, cx - 4, 53, 3, 6, YUI_RIBBON)
    prect(ch, cx + 2, 53, 3, 6, YUI_RIBBON)
    prect(ch, cx - 3, 55, 1, 4, YUI_RIBBON_DK)
    prect(ch, cx + 3, 55, 1, 4, YUI_RIBBON_DK)

    # Neck
    prect(ch, cx - 3, 42, 7, 5, YUI_SKIN_SHADE)
    prect(ch, cx - 2, 43, 5, 4, YUI_SKIN)

    # Fluffy chestnut bob silhouette (y = 10..44)
    bob_rows = [
        (10, -8, 8), (11, -11, 11), (12, -13, 13), (13, -15, 15),
        (14, -16, 16), (15, -17, 17), (16, -18, 18), (17, -18, 18),
        (18, -19, 19), (19, -19, 19), (20, -19, 19), (21, -20, 20),
        (22, -20, 20), (23, -20, 20), (24, -20, 20), (25, -20, 20),
        (26, -20, 20), (27, -21, 21), (28, -21, 21), (29, -21, 21),
        (30, -20, 20), (31, -20, 20), (32, -21, 21), (33, -21, 21),
        (34, -20, 20), (35, -20, 20), (36, -19, 19), (37, -19, 19),
        (38, -18, 18), (39, -17, 17), (40, -16, 16), (41, -14, 14),
        (42, -12, 12), (43, -9, 9),
    ]
    for y, x0, x1 in bob_rows:
        phline(ch, cx + x0, cx + x1, y, YUI_HAIR)

    # Curly hair tips bottom flare
    prect(ch, cx - 22, 34, 3, 4, YUI_HAIR)
    prect(ch, cx + 20, 34, 3, 4, YUI_HAIR)
    prect(ch, cx - 20, 38, 4, 4, YUI_HAIR_DARK)
    prect(ch, cx + 17, 38, 4, 4, YUI_HAIR_DARK)

    # Chestnut crown highlight arc
    for y, x0, x1 in ((13, -12, 12), (14, -13, 13), (15, -14, 14), (16, -13, 13)):
        phline(ch, cx + x0, cx + x1, y, YUI_HAIR_HI)
    phline(ch, cx - 10, cx + 10, 14, YUI_HAIR_SPEC)
    phline(ch, cx - 8, cx + 8, 15, YUI_HAIR_SPEC)

    # Warm Peach Face Oval (y = 22..42)
    face_rows = [
        (22, -11, 11), (23, -12, 12), (24, -12, 12), (25, -13, 13),
        (26, -13, 13), (27, -13, 13), (28, -13, 13), (29, -13, 13),
        (30, -13, 13), (31, -13, 13), (32, -13, 13), (33, -13, 13),
        (34, -13, 13), (35, -13, 13), (36, -12, 12), (37, -12, 12),
        (38, -11, 11), (39, -10, 10), (40, -8, 8), (41, -6, 6), (42, -4, 4),
    ]
    for y, x0, x1 in face_rows:
        phline(ch, cx + x0, cx + x1, y, YUI_SKIN)
    phline(ch, cx - 11, cx + 11, 22, YUI_SKIN_SHADE)
    phline(ch, cx - 12, cx + 12, 23, YUI_SKIN_SHADE)

    # Wispy parted bangs over forehead (uniformly textured, no stray single-pixel holes)
    for x in range(-13, 14):
        strand_len = 3
        if -12 <= x <= -9:
            strand_len = 5
        elif -7 <= x <= -5:
            strand_len = 4
        elif -2 <= x <= 0:
            strand_len = 5
        elif 2 <= x <= 5:
            strand_len = 4
        elif 8 <= x <= 12:
            strand_len = 5
        for dy in range(strand_len):
            pset(ch, cx + x, 20 + dy, YUI_HAIR if dy < strand_len - 1 else YUI_HAIR_DARK)

    # Side locks curving along ears/cheeks
    prect(ch, cx - 15, 25, 3, 15, YUI_HAIR)
    prect(ch, cx + 13, 25, 3, 15, YUI_HAIR)
    prect(ch, cx - 14, 37, 2, 4, YUI_HAIR_DARK)
    prect(ch, cx + 13, 37, 2, 4, YUI_HAIR_DARK)

    # Twin Diagonal Yellow Hairpins (#f5ca52) on viewer's LEFT side!
    for i in range(6):
        # Upper hairpin
        prect(ch, cx - 15 + i, 18 + (i // 2), 2, 2, YUI_CLIP)
        pset(ch, cx - 15 + i, 20 + (i // 2), YUI_CLIP_SHADE)
        # Lower hairpin parallel
        prect(ch, cx - 16 + i, 22 + (i // 2), 2, 2, YUI_CLIP)
        pset(ch, cx - 16 + i, 24 + (i // 2), YUI_CLIP_SHADE)

    # Large Sparkling Brown Anime Eyes
    for eye_cx in (cx - 6, cx + 6):
        prect(ch, eye_cx - 2, 28, 5, 7, YUI_EYE_DARK)
        prect(ch, eye_cx - 2, 32, 5, 3, YUI_EYE_BROWN)
        phline(ch, eye_cx - 1, eye_cx + 1, 34, YUI_EYE_BROWN)
        # Big crisp top-left eye sparkle + small bottom-right twinkle
        prect(ch, eye_cx - 2, 28, 2, 2, YUI_WHITE)
        pset(ch, eye_cx + 1, 33, YUI_WHITE)

    # Soft Rosy Cheek Blushes
    prect(ch, cx - 10, 35, 4, 2, YUI_BLUSH)
    prect(ch, cx + 7, 35, 4, 2, YUI_BLUSH)

    # Happy Open D-Smile Mouth
    phline(ch, cx - 2, cx + 2, 37, YUI_OUTLINE)
    prect(ch, cx - 2, 38, 5, 2, YUI_MOUTH)
    phline(ch, cx - 1, cx + 1, 40, YUI_TONGUE)

    outlined_ch = add_yui_outline(ch)
    img.alpha_composite(outlined_ch)
    img.save(os.path.join(out_dir, "yui_portrait.png"))
