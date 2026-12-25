"""
Builds high-precision pixel-art assets for the Easter Egg Unknown Boss,
Remade NPCs (Elder, Alchemist, Merchant), and the Glitch Arena map (mapglitch.jpg).
"""
import json
import math
import os
from collections import deque
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITES_DIR = os.path.join(ROOT, "client", "public", "assets", "sprites")
GLITCH_DIR = os.path.join(ROOT, "client", "public", "assets", "glitch")
REF_DIR = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded"

REF_UNKNOWN = os.path.join(REF_DIR, "media_1798182355440_93d8e2e8.jpg")
REF_ALCHEMIST = os.path.join(REF_DIR, "media_1798182355796_61fb43c6.png")
REF_MERCHANT = os.path.join(REF_DIR, "media_1798182355696_06eb22ba.jpg")
REF_ELDER = os.path.join(REF_DIR, "media_1798182355733_24875a45.jpg")
MAP_GLITCH_SRC = os.path.join(ROOT, "mapglitch.jpg")


def color_dist2(a, b):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2


def build_glitch_map():
    os.makedirs(GLITCH_DIR, exist_ok=True)
    im = Image.open(MAP_GLITCH_SRC).convert("RGB")
    # Save crisp 2560x1440 arena WebP (maps cleanly to 3840x2160 world coords)
    arena = im.resize((2560, 1440), Image.Resampling.LANCZOS)
    arena_path = os.path.join(GLITCH_DIR, "glitch-arena.webp")
    arena.save(arena_path, "WEBP", quality=84, method=6)

    # Create deep dark void sky backdrop with subtle purple/cyan glitch static
    sky = Image.new("RGB", (960, 540), (9, 10, 22))
    sd = ImageDraw.Draw(sky)
    for y in range(540):
        t = y / 540.0
        r = int(8 + 14 * t)
        g = int(10 + 14 * t)
        b = int(24 + 28 * t)
        sd.line([(0, y), (960, y)], fill=(r, g, b))
    for i in range(95):
        x = (i * 137 + 23) % 940
        y = (i * 89 + 41) % 520
        w = 4 + (i % 5) * 6
        c = (180, 48, 128) if i % 3 == 0 else (56, 212, 240) if i % 3 == 1 else (126, 86, 210)
        sd.rectangle([x, y, x + w, y + 2], fill=c)
    sky_path = os.path.join(GLITCH_DIR, "glitch-sky.webp")
    sky.save(sky_path, "WEBP", quality=82)

    manifest = {
        "worldWidth": 3840,
        "worldHeight": 2160,
        "skyBackdrop": "/assets/glitch/glitch-sky.webp",
        "clouds": [],
        "islands": [
            {
                "id": "glitch-arena",
                "file": "/assets/glitch/glitch-arena.webp",
                "x": 0,
                "y": 0,
                "w": 3840,
                "h": 2160,
                "bobAmp": 0,
                "bobSpeed": 0,
                "z": 1,
            }
        ],
        "occluders": [],
    }
    with open(os.path.join(GLITCH_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"Built mapglitch arena: {os.path.getsize(arena_path)} bytes")


# Unknown signature quantized palette (matches Image 1's color swatches + cyan glitch glint)
UNKNOWN_PALETTE = [
    (242, 232, 248),  # pale white glow
    (204, 174, 232),  # light lavender
    (152, 110, 206),  # violet mid
    (102, 62, 158),   # deep violet
    (56, 30, 92),     # dark indigo
    (28, 14, 48),     # void shadow outline
    (186, 48, 122),   # glitch magenta
    (92, 224, 248),   # glitch cyan glint
]


def quantize_unknown_rgb(r, g, b):
    best = UNKNOWN_PALETTE[0]
    best_d = 10**9
    for c in UNKNOWN_PALETTE:
        d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2
        if d < best_d:
            best_d = d
            best = c
    return best


def extract_unknown_strip(im, region_box, expected_count, min_area=180, target_h=54):
    """
    Finds individual sprite clusters inside a dark-purple UI box in Image 1
    by splitting foreground columns cleanly, then traces & centers each into a 64x64 pixel cell.
    """
    x0, y0, x1, y1 = region_box
    crop = im.crop((x0, y0, x1, y1)).convert("RGB")
    w, h = crop.size
    px = crop.load()

    # Background of panels in Image 1 is very dark purple ~(18..28, 12..20, 32..46)
    bg_samples = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    bg = tuple(sum(s[i] for s in bg_samples) // 4 for i in range(3))

    mask = [[False] * w for _ in range(h)]
    col_counts = [0] * w
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            dist = color_dist2((r, g, b), bg)
            if dist > 460 and lum > 34:
                mask[y][x] = True
                col_counts[x] += 1

    # Find horizontal spans (sprite columns separated by low-density gaps)
    spans = []
    in_span = False
    sx = 0
    gap = 0
    for x in range(w):
        if col_counts[x] >= 2:
            if not in_span:
                in_span = True
                sx = x
            gap = 0
        else:
            if in_span:
                gap += 1
                if gap >= 8:
                    spans.append((sx, x - gap))
                    in_span = False
    if in_span:
        spans.append((sx, w - 1))

    # Filter spans by pixel count
    good_spans = []
    for a, b in spans:
        cnt = sum(col_counts[a : b + 1])
        if cnt >= min_area and (b - a) >= 14:
            good_spans.append((a, b, cnt))

    # If more than expected_count, keep the largest ones in left-to-right order
    if len(good_spans) > expected_count:
        top = sorted(good_spans, key=lambda t: t[2], reverse=True)[:expected_count]
        good_spans = sorted(top, key=lambda t: t[0])

    cells = []
    for a, b, _ in good_spans:
        # Tight vertical bbox
        ty0, ty1 = h, 0
        for y in range(h):
            for x in range(a, b + 1):
                if mask[y][x]:
                    if y < ty0:
                        ty0 = y
                    if y > ty1:
                        ty1 = y
        if ty1 <= ty0:
            continue
        sw = b - a + 1
        sh = ty1 - ty0 + 1

        # Build clean RGBA cutout with crisp 1px dark outline
        rgba = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
        rp = rgba.load()
        for y in range(sh):
            for x in range(sw):
                if mask[ty0 + y][a + x]:
                    r, g, b_ = px[a + x, ty0 + y]
                    qr, qg, qb = quantize_unknown_rgb(r, g, b_)
                    rp[x, y] = (qr, qg, qb, 255)

        # Downsample cleanly to crisp pixel grid inside 64x64 cell
        scale = min(56.0 / sw, float(target_h) / sh)
        nw = max(12, int(round(sw * scale)))
        nh = max(12, int(round(sh * scale)))
        # First box/bilinear downsample, then threshold alpha & re-quantize for authentic pixel art
        small = rgba.resize((nw, nh), Image.Resampling.BILINEAR)
        sp = small.load()
        clean = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
        cp = clean.load()
        for y in range(nh):
            for x in range(nw):
                r, g, b_, al = sp[x, y]
                if al >= 95:
                    qr, qg, qb = quantize_unknown_rgb(r, g, b_)
                    cp[x, y] = (qr, qg, qb, 255)

        # Add crisp 1px dark-void outline around solid pixels
        outlined = clean.copy()
        op = outlined.load()
        for y in range(nh):
            for x in range(nw):
                if cp[x, y][3] == 0:
                    has_nb = False
                    for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < nw and 0 <= ny < nh and cp[nx, ny][3] > 0:
                            has_nb = True
                            break
                    if has_nb:
                        op[x, y] = (24, 12, 42, 235)

        cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        ox = (64 - nw) // 2
        oy = max(2, 60 - nh) if target_h >= 50 else (64 - nh) // 2
        cell.paste(outlined, (ox, oy), outlined)
        cells.append(cell)

    return cells


def build_unknown_assets():
    im = Image.open(REF_UNKNOWN).convert("RGB")
    # Strictly inside each panel, avoiding panel borders & Vietnamese labels!
    # Idle (Đứng yên): 5 frames inside x=548..995, y=242..330
    idle_frames = extract_unknown_strip(im, (548, 242, 995, 330), expected_count=5, min_area=120, target_h=54)
    idle_4 = [idle_frames[0], idle_frames[1], idle_frames[2], idle_frames[3]] if len(idle_frames) >= 4 else idle_frames

    # Chạy (Run/Move): 5 frames inside x=548..1020, y=388..480
    move_frames = extract_unknown_strip(im, (548, 388, 1020, 480), expected_count=5, min_area=120, target_h=54)
    move_4 = [move_frames[0], move_frames[1], move_frames[2], move_frames[4]] if len(move_frames) >= 5 else move_frames[:4]

    # Tấn công thường (Attack): erase ONLY the Vietnamese label text to the far left (x<=555) so frame 0's head is 100% intact!
    atk_im = im.copy()
    ad = ImageDraw.Draw(atk_im)
    ad.rectangle([420, 505, 555, 534], fill=(22, 14, 38))
    atk_frames = extract_unknown_strip(atk_im, (455, 520, 1485, 614), expected_count=5, min_area=120, target_h=54)
    atk_4 = [atk_frames[0], atk_frames[1], atk_frames[2], atk_frames[3]] if len(atk_frames) >= 4 else atk_frames[:4]

    # Kỹ năng Unstable Form: 6 frames strictly inside y=672..774
    unst_frames = extract_unknown_strip(im, (435, 672, 1495, 774), expected_count=6, min_area=120, target_h=54)
    unst_4 = [unst_frames[0], unst_frames[2], unst_frames[3], unst_frames[4]] if len(unst_frames) >= 5 else unst_frames[:4]

    print(f"Extracted Unknown frames: idle={len(idle_frames)} move={len(move_frames)} atk={len(atk_frames)} unst={len(unst_frames)}")

    sheet = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    for r_idx, row in enumerate([idle_4, move_4, atk_4, unst_4]):
        for c_idx in range(4):
            f = row[c_idx % len(row)]
            sheet.paste(f, (c_idx * 64, r_idx * 64), f)
    sheet.save(os.path.join(SPRITES_DIR, "unknown_boss_sheet.png"))

    with open(os.path.join(SPRITES_DIR, "unknown_boss_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "frameWidth": 64,
                "frameHeight": 64,
                "animations": {
                    "idle": {"row": 0, "frames": 4},
                    "move": {"row": 1, "frames": 4},
                    "attack": {"row": 2, "frames": 4},
                    "unstable": {"row": 3, "frames": 4},
                },
            },
            f,
            indent=2,
        )

    # VFX strip: erase top-left "Hiệu ứng & VFX" label before extracting so frames 3..5 aren't top-clipped!
    vfx_im = im.copy()
    vd = ImageDraw.Draw(vfx_im)
    vd.rectangle([410, 825, 610, 865], fill=(22, 14, 38))
    vfx_frames = extract_unknown_strip(vfx_im, (420, 840, 1505, 968), expected_count=6, min_area=140, target_h=54)
    print(f"Extracted Unknown VFX frames: {len(vfx_frames)}")
    vfx_sheet = Image.new("RGBA", (64 * 6, 64), (0, 0, 0, 0))
    for i in range(6):
        vf = vfx_frames[i % len(vfx_frames)]
        vfx_sheet.paste(vf, (i * 64, 0), vf)
    vfx_sheet.save(os.path.join(SPRITES_DIR, "unknown_vfx_sheet.png"))
    with open(os.path.join(SPRITES_DIR, "unknown_vfx_sheet.json"), "w", encoding="utf-8") as f:
        json.dump({"frameWidth": 64, "frameHeight": 64, "frames": 6}, f, indent=2)

    # Portrait from top-left box (x=36..304, y=120..388)
    port_crop = im.crop((36, 120, 304, 388)).resize((64, 64), Image.Resampling.BILINEAR)
    pp = port_crop.load()
    port = Image.new("RGBA", (64, 64), (20, 12, 36, 255))
    po = port.load()
    for y in range(64):
        for x in range(64):
            r, g, b = pp[x, y]
            qr, qg, qb = quantize_unknown_rgb(r, g, b)
            po[x, y] = (qr, qg, qb, 255)
    port.save(os.path.join(SPRITES_DIR, "unknown_portrait.png"))


def extract_clean_npc_sprite(src_path, crop_box, seed_points, outline_lum_max=68, target_h=54):
    """
    Extracts ONLY the centered chibi NPC character from an in-game screenshot by:
    1) Downscaling the cropped character region to a crisp ~76x90 pixel grid so the
       pixel-art dark outline is solid & 1px thick.
    2) Flood-filling the interior of the character starting from seed_points inside
       head/body/hat/robe, stopping strictly at dark outline pixels (lum <= outline_lum_max).
    3) Expanding by 1 pixel to include the crisp dark outline itself, and keeping
       zero background stalls/doors/rails!
    """
    im = Image.open(src_path).convert("RGB")
    crop = im.crop(crop_box)
    # Work at exact pixel-art resolution (~84px wide)
    gw = 84
    gh = int(round(gw * crop.height / crop.width))
    small = crop.resize((gw, gh), Image.Resampling.BILINEAR)
    px = small.load()

    def is_dark_outline(x, y):
        r, g, b = px[x, y]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        # Chibi outline is dark purplish-brown / charcoal (low lum, low saturation)
        mx, mn = max(r, g, b), min(r, g, b)
        return lum <= outline_lum_max and (mx - mn) < 55

    # Flood fill from interior seeds, stopping at dark outline OR outer border
    visited = [[False] * gw for _ in range(gh)]
    q = deque()
    for sx_f, sy_f in seed_points:
        sx = max(2, min(gw - 3, int(round(sx_f * gw))))
        sy = max(2, min(gh - 3, int(round(sy_f * gh))))
        if not visited[sy][sx] and not is_dark_outline(sx, sy):
            visited[sy][sx] = True
            q.append((sx, sy))

    while q:
        x, y = q.popleft()
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 1 <= nx < gw - 1 and 1 <= ny < gh - 1 and not visited[ny][nx]:
                if not is_dark_outline(nx, ny):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Also capture small enclosed interior pockets (like hair/belt/eyes) bounded by outline next to visited
    # Dilate visited by 2px ONLY into dark-outline pixels (or 1px outline ring)
    keep = [[visited[y][x] for x in range(gw)] for y in range(gh)]
    # First include dark outline directly touching interior
    for y in range(1, gh - 1):
        for x in range(1, gw - 1):
            if not keep[y][x] and is_dark_outline(x, y):
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)]:
                    if visited[y + dy][x + dx]:
                        keep[y][x] = True
                        break

    # Fill any tiny interior holes completely surrounded by keep (e.g., eyes, dark hair interior)
    bg_ext = [[False] * gw for _ in range(gh)]
    bq = deque()
    for x in range(gw):
        for y in (0, gh - 1):
            if not keep[y][x] and not bg_ext[y][x]:
                bg_ext[y][x] = True
                bq.append((x, y))
    for y in range(gh):
        for x in (0, gw - 1):
            if not keep[y][x] and not bg_ext[y][x]:
                bg_ext[y][x] = True
                bq.append((x, y))
    while bq:
        x, y = bq.popleft()
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < gw and 0 <= ny < gh and not keep[ny][nx] and not bg_ext[ny][nx]:
                bg_ext[ny][nx] = True
                bq.append((nx, ny))
    for y in range(gh):
        for x in range(gw):
            if not bg_ext[y][x]:
                keep[y][x] = True

    # Build clean RGBA cutout
    tx0, ty0, tx1, ty1 = gw, gh, 0, 0
    for y in range(gh):
        for x in range(gw):
            if keep[y][x]:
                tx0 = min(tx0, x)
                ty0 = min(ty0, y)
                tx1 = max(tx1, x)
                ty1 = max(ty1, y)

    sw = tx1 - tx0 + 1
    sh = ty1 - ty0 + 1
    cut = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    cp = cut.load()
    for y in range(sh):
        for x in range(sw):
            if keep[ty0 + y][tx0 + x]:
                r, g, b = px[tx0 + x, ty0 + y]
                cp[x, y] = (r, g, b, 255)

    # Scale cleanly to target_h inside 64x64 cell
    scale = min(54.0 / sw, float(target_h) / sh)
    nw = max(16, int(round(sw * scale)))
    nh = max(24, int(round(sh * scale)))
    spr = cut.resize((nw, nh), Image.Resampling.NEAREST)

    # Re-enforce crisp 1px dark outline
    sp = spr.load()
    out = spr.copy()
    op = out.load()
    for y in range(nh):
        for x in range(nw):
            if sp[x, y][3] == 0:
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < nw and 0 <= ny < nh and sp[nx, ny][3] > 0:
                        op[x, y] = (34, 24, 42, 245)
                        break

    # Generate 4 idle frames (subtle breathing bob & gentle sway)
    frames = []
    for f in range(4):
        cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        bob_y = [0, -1, -1, 0][f]
        ox = (64 - nw) // 2
        oy = max(2, 60 - nh + bob_y)
        cell.paste(out, (ox, oy), out)
        frames.append(cell)

    # Also build crisp 64x64 portrait (zoomed head & shoulders on dark-indigo frame)
    port_h = min(sh, int(sh * 0.62))
    head = cut.crop((0, 0, sw, port_h))
    pscale = min(56.0 / head.width, 56.0 / head.height)
    pnw = max(20, int(round(head.width * pscale)))
    pnh = max(20, int(round(head.height * pscale)))
    head_r = head.resize((pnw, pnh), Image.Resampling.NEAREST)
    portrait = Image.new("RGBA", (64, 64), (24, 28, 48, 255))
    pd = ImageDraw.Draw(portrait)
    pd.rectangle([0, 0, 63, 63], outline=(98, 128, 184, 255), width=2)
    portrait.paste(head_r, ((64 - pnw) // 2, max(4, 62 - pnh)), head_r)

    return frames, portrait


def extract_npc_outside_in(src_path, crop_box, bg_seeds, outline_lum_max=82, target_h=54, remove_shadow_y=0.95):
    """
    Flood-fills background from outside/known-background seeds at high-res (168px wide)
    where the chibi pixel outline is a continuous 2-3px dark wall, keeping 100% of
    the character's interior (including dark hair & details) and removing 100% of background!
    """
    im = Image.open(src_path).convert("RGB")
    crop = im.crop(crop_box)
    gw = 168
    gh = int(round(gw * crop.height / crop.width))
    small = crop.resize((gw, gh), Image.Resampling.BILINEAR)
    px = small.load()

    def is_outline(x, y):
        r, g, b = px[x, y]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        mx, mn = max(r, g, b), min(r, g, b)
        return lum <= outline_lum_max and (mx - mn) < 62

    bg = [[False] * gw for _ in range(gh)]
    q = deque()
    for sx_f, sy_f in bg_seeds:
        sx = max(0, min(gw - 1, int(round(sx_f * (gw - 1)))))
        sy = max(0, min(gh - 1, int(round(sy_f * (gh - 1)))))
        if not bg[sy][sx] and not is_outline(sx, sy):
            bg[sy][sx] = True
            q.append((sx, sy))

    while q:
        x, y = q.popleft()
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < gw and 0 <= ny < gh and not bg[ny][nx] and not is_outline(nx, ny):
                bg[ny][nx] = True
                q.append((nx, ny))

    # Keep only the single largest foreground connected component centered near (gw/2, gh/2)
    fg = [[not bg[y][x] for x in range(gw)] for y in range(gh)]
    # Remove floor ellipse shadow right below feet if requested
    sy_cut = int(gh * remove_shadow_y)
    for y in range(sy_cut, gh):
        for x in range(gw):
            r, g, b = px[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum > 72 and max(r, g, b) - min(r, g, b) < 35:
                fg[y][x] = False

    # Connected component labeling on fg, pick the component containing the character torso center
    comp_id = [[-1] * gw for _ in range(gh)]
    cid = 0
    best_cid = -1
    best_score = -1
    cx0, cy0 = gw // 2, int(gh * 0.50)
    for y in range(gh):
        for x in range(gw):
            if fg[y][x] and comp_id[y][x] == -1:
                cq = deque([(x, y)])
                comp_id[y][x] = cid
                pts = 0
                hits_center = False
                while cq:
                    qx, qy = cq.popleft()
                    pts += 1
                    if abs(qx - cx0) <= 10 and abs(qy - cy0) <= 16:
                        hits_center = True
                    for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                        nx, ny = qx + dx, qy + dy
                        if 0 <= nx < gw and 0 <= ny < gh and fg[ny][nx] and comp_id[ny][nx] == -1:
                            comp_id[ny][nx] = cid
                            cq.append((nx, ny))
                score = pts + (100000 if hits_center else 0)
                if score > best_score:
                    best_score = score
                    best_cid = cid
                cid += 1

    keep = [[comp_id[y][x] == best_cid for x in range(gw)] for y in range(gh)]

    # Trim any thin 1-3px horizontal stair/railing lines sticking far out from character silhouette
    for _ in range(2):
        to_drop = []
        for y in range(1, gh - 1):
            for x in range(1, gw - 1):
                if keep[y][x]:
                    # Count kept pixels in 5x5 box
                    cnt = 0
                    for dy in range(-2, 3):
                        for dx in range(-2, 3):
                            ny, nx = y + dy, x + dx
                            if 0 <= ny < gh and 0 <= nx < gw and keep[ny][nx]:
                                cnt += 1
                    if cnt <= 6:
                        to_drop.append((x, y))
        for x, y in to_drop:
            keep[y][x] = False

    tx0, ty0, tx1, ty1 = gw, gh, 0, 0
    for y in range(gh):
        for x in range(gw):
            if keep[y][x]:
                tx0 = min(tx0, x)
                ty0 = min(ty0, y)
                tx1 = max(tx1, x)
                ty1 = max(ty1, y)

    sw = tx1 - tx0 + 1
    sh = ty1 - ty0 + 1
    cut = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    cp = cut.load()
    for y in range(sh):
        for x in range(sw):
            if keep[ty0 + y][tx0 + x]:
                r, g, b = px[tx0 + x, ty0 + y]
                cp[x, y] = (r, g, b, 255)

    scale = min(54.0 / sw, float(target_h) / sh)
    nw = max(16, int(round(sw * scale)))
    nh = max(24, int(round(sh * scale)))
    spr = cut.resize((nw, nh), Image.Resampling.BILINEAR)
    sp = spr.load()
    clean = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
    clp = clean.load()
    for y in range(nh):
        for x in range(nw):
            r, g, b, al = sp[x, y]
            if al >= 128:
                clp[x, y] = (r, g, b, 255)
    out = clean.copy()
    op = out.load()
    for y in range(nh):
        for x in range(nw):
            if clp[x, y][3] == 0:
                for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < nw and 0 <= ny < nh and clp[nx, ny][3] > 0:
                        op[x, y] = (34, 24, 42, 245)
                        break

    frames = []
    for f in range(4):
        cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        bob_y = [0, -1, -1, 0][f]
        ox = (64 - nw) // 2
        oy = max(2, 60 - nh + bob_y)
        cell.paste(out, (ox, oy), out)
        frames.append(cell)

    port_h = min(sh, int(sh * 0.58))
    head = cut.crop((0, 0, sw, port_h))
    pscale = min(56.0 / head.width, 56.0 / head.height)
    pnw = max(20, int(round(head.width * pscale)))
    pnh = max(20, int(round(head.height * pscale)))
    head_r = head.resize((pnw, pnh), Image.Resampling.BILINEAR)
    portrait = Image.new("RGBA", (64, 64), (24, 28, 48, 255))
    pd = ImageDraw.Draw(portrait)
    pd.rectangle([0, 0, 63, 63], outline=(98, 128, 184, 255), width=2)
    portrait.paste(head_r, ((64 - pnw) // 2, max(4, 62 - pnh)), head_r)
    return frames, portrait


def build_npc_remakes():
    # 1) Trưởng Lão Tàng Kinh (elder - Image 4: 1208x1302)
    # Nameplate ends around y=462; doorway behind head is uniform slate-blue ~(56,64,84) & brown wood ~(120,90,68)
    im_e = Image.open(REF_ELDER).convert("RGB")
    crop_e = im_e.crop((415, 496, 795, 1072))
    gw = 168
    gh = int(round(gw * crop_e.height / crop_e.width))
    se = crop_e.resize((gw, gh), Image.Resampling.BILINEAR)
    pxe = se.load()

    def is_elder_outline(x, y):
        r, g, b = pxe[x, y]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        # Never treat the slate-blue doorway (50..68, 56..74, 74..96) as outline
        if 42 <= r <= 72 and 48 <= g <= 78 and 66 <= b <= 104 and (b - r) >= 14:
            return False
        return lum <= 54

    bge = [[False] * gw for _ in range(gh)]
    qe = deque()
    for sx_f, sy_f in [
        (0.02, 0.02), (0.98, 0.02), (0.02, 0.98), (0.98, 0.98),
        (0.22, 0.06), (0.78, 0.06), (0.50, 0.02),
        (0.06, 0.30), (0.94, 0.30),
        (0.06, 0.65), (0.94, 0.65),
        (0.08, 0.90), (0.92, 0.90),
    ]:
        sx = max(0, min(gw - 1, int(round(sx_f * (gw - 1)))))
        sy = max(0, min(gh - 1, int(round(sy_f * (gh - 1)))))
        if not bge[sy][sx] and not is_elder_outline(sx, sy):
            bge[sy][sx] = True
            qe.append((sx, sy))
    while qe:
        x, y = qe.popleft()
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < gw and 0 <= ny < gh and not bge[ny][nx] and not is_elder_outline(nx, ny):
                bge[ny][nx] = True
                qe.append((nx, ny))
    # Also remove left/right vertical dark door frame pillars (outside x in 20..gw-22% and y < gh*0.58)
    for y in range(int(gh * 0.58)):
        for x in range(gw):
            if x < int(gw * 0.22) or x > int(gw * 0.77):
                bge[y][x] = True

    def finalize_from_bg(small_img, bg_mask, target_h=54, shadow_cut=0.95):
        gw_, gh_ = small_img.size
        px_ = small_img.load()
        fg = [[not bg_mask[y][x] for x in range(gw_)] for y in range(gh_)]
        sy_cut = int(gh_ * shadow_cut)
        for y in range(sy_cut, gh_):
            for x in range(gw_):
                r, g, b = px_[x, y]
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                if lum > 70 and max(r, g, b) - min(r, g, b) < 35:
                    fg[y][x] = False
        comp_id = [[-1] * gw_ for _ in range(gh_)]
        cid = 0
        best_cid = -1
        best_score = -1
        cx0, cy0 = gw_ // 2, int(gh_ * 0.52)
        for y in range(gh_):
            for x in range(gw_):
                if fg[y][x] and comp_id[y][x] == -1:
                    cq = deque([(x, y)])
                    comp_id[y][x] = cid
                    pts = 0
                    hits = False
                    while cq:
                        qx, qy = cq.popleft()
                        pts += 1
                        if abs(qx - cx0) <= 12 and abs(qy - cy0) <= 20:
                            hits = True
                        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                            nx, ny = qx + dx, qy + dy
                            if 0 <= nx < gw_ and 0 <= ny < gh_ and fg[ny][nx] and comp_id[ny][nx] == -1:
                                comp_id[ny][nx] = cid
                                cq.append((nx, ny))
                    sc = pts + (100000 if hits else 0)
                    if sc > best_score:
                        best_score = sc
                        best_cid = cid
                    cid += 1
        keep = [[comp_id[y][x] == best_cid for x in range(gw_)] for y in range(gh_)]
        tx0, ty0, tx1, ty1 = gw_, gh_, 0, 0
        for y in range(gh_):
            for x in range(gw_):
                if keep[y][x]:
                    tx0, ty0, tx1, ty1 = min(tx0, x), min(ty0, y), max(tx1, x), max(ty1, y)
        sw, sh = tx1 - tx0 + 1, ty1 - ty0 + 1
        cut = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
        cp = cut.load()
        for y in range(sh):
            for x in range(sw):
                if keep[ty0 + y][tx0 + x]:
                    r, g, b = px_[tx0 + x, ty0 + y]
                    cp[x, y] = (r, g, b, 255)
        scale = min(54.0 / sw, float(target_h) / sh)
        nw, nh = max(16, int(round(sw * scale))), max(24, int(round(sh * scale)))
        spr = cut.resize((nw, nh), Image.Resampling.BILINEAR)
        sp = spr.load()
        clean = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
        clp = clean.load()
        for y in range(nh):
            for x in range(nw):
                r, g, b, al = sp[x, y]
                if al >= 128:
                    clp[x, y] = (r, g, b, 255)
        out = clean.copy()
        op = out.load()
        for y in range(nh):
            for x in range(nw):
                if clp[x, y][3] == 0:
                    for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < nw and 0 <= ny < nh and clp[nx, ny][3] > 0:
                            op[x, y] = (34, 24, 42, 245)
                            break
        frames = []
        for f in range(4):
            cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
            bob_y = [0, -1, -1, 0][f]
            cell.paste(out, ((64 - nw) // 2, max(2, 60 - nh + bob_y)), out)
            frames.append(cell)
        port_h = min(sh, int(sh * 0.56))
        head = cut.crop((0, 0, sw, port_h))
        pscale = min(56.0 / head.width, 56.0 / head.height)
        pnw, pnh = max(20, int(round(head.width * pscale))), max(20, int(round(head.height * pscale)))
        head_r = head.resize((pnw, pnh), Image.Resampling.BILINEAR)
        portrait = Image.new("RGBA", (64, 64), (24, 28, 48, 255))
        pd = ImageDraw.Draw(portrait)
        pd.rectangle([0, 0, 63, 63], outline=(98, 128, 184, 255), width=2)
        portrait.paste(head_r, ((64 - pnw) // 2, max(4, 62 - pnh)), head_r)
        return frames, portrait

    elder_frames, elder_port = finalize_from_bg(se, bge, target_h=54, shadow_cut=0.96)

    # 2) Đan Sư Thanh Huyền (alchemist - Image 2: 1246x1263)
    im_a = Image.open(REF_ALCHEMIST).convert("RGB")
    crop_a = im_a.crop((395, 390, 845, 1010))
    gwa = 168
    gha = int(round(gwa * crop_a.height / crop_a.width))
    sa = crop_a.resize((gwa, gha), Image.Resampling.BILINEAR)
    pxa = sa.load()

    def is_alch_bg_pixel(x, y):
        r, g, b = pxa[x, y]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        # Stop strictly at dark purple-charcoal chibi outline
        if lum <= 96 and not (g > r + 10):
            return False
        # Stop at bright white/lavender hood & hair (lum > 188) and purple robe (b > g + 12)
        if lum >= 188 or (b > g + 12 and r > g):
            return False
        # Background around Alchemist is teal-green floor, beige/gray stone stairs, warm wood/fire
        return True

    bga = [[False] * gwa for _ in range(gha)]
    qa = deque()
    for sx in range(gwa):
        for sy in (0, gha - 1):
            if not bga[sy][sx] and is_alch_bg_pixel(sx, sy):
                bga[sy][sx] = True
                qa.append((sx, sy))
    for sy in range(gha):
        for sx in (0, gwa - 1):
            if not bga[sy][sx] and is_alch_bg_pixel(sx, sy):
                bga[sy][sx] = True
                qa.append((sx, sy))
    while qa:
        x, y = qa.popleft()
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            nx, ny = x + dx, y + dy
            if 0 <= nx < gwa and 0 <= ny < gha and not bga[ny][nx] and is_alch_bg_pixel(nx, ny):
                bga[ny][nx] = True
                qa.append((nx, ny))
    # Surgically erase ALL background stone/shadow wisps around Alchemist's ears, left side & feet!
    # Unconditionally clear the upper-left corner outside her left bear ear & hairpin (x < 30%, y < 38%)
    for y in range(int(gha * 0.38)):
        for x in range(int(gwa * 0.30)):
            bga[y][x] = True
    # Also clear thin gray-brown pillar outline between her two bear ears (top 16%)
    for y in range(int(gha * 0.16)):
        for x in range(int(gwa * 0.35), int(gwa * 0.65)):
            r, g, b = pxa[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum < 195:
                bga[y][x] = True
    # Completely remove oval ground shadow underneath Alchemist's shoes
    for y in range(int(gha * 0.84), gha):
        for x in range(gwa):
            r, g, b = pxa[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            # Shoes sit tightly centered (x in 42%..58%, y <= 92%); ground shadow is flat neutral gray/dark-olive
            in_shoe_box = int(gwa * 0.42) <= x <= int(gwa * 0.58) and y <= int(gha * 0.91)
            if not in_shoe_box and lum < 155 and max(r, g, b) - min(r, g, b) < 32:
                bga[y][x] = True
            if y > int(gha * 0.915):
                bga[y][x] = True

    alch_frames, alch_port = finalize_from_bg(sa, bga, target_h=54, shadow_cut=0.92)

    # 3) Chưởng Quỹ Chợ Đen (merchant - Image 3: 1254x1254)
    merch_frames, merch_port = extract_clean_npc_sprite(
        REF_MERCHANT,
        crop_box=(395, 420, 845, 1075),
        seed_points=[
            (0.50, 0.11),  # straw hat top
            (0.28, 0.20),  # hat brim left
            (0.72, 0.20),  # hat brim right
            (0.44, 0.30),  # left hair
            (0.56, 0.30),  # right hair
            (0.50, 0.36),  # face
            (0.50, 0.55),  # blue robe chest
            (0.34, 0.66),  # left blue sleeve
            (0.66, 0.66),  # right blue sleeve
            (0.50, 0.78),  # lower robe
            (0.43, 0.93),  # left boot
            (0.57, 0.93),  # right boot
        ],
        outline_lum_max=58,
        target_h=54,
    )

    sheet = Image.new("RGBA", (256, 192), (0, 0, 0, 0))
    for r_idx, row in enumerate([elder_frames, alch_frames, merch_frames]):
        for c_idx, cell in enumerate(row):
            sheet.paste(cell, (c_idx * 64, r_idx * 64), cell)

    sheet.save(os.path.join(SPRITES_DIR, "npc_remake_sheet.png"))
    with open(os.path.join(SPRITES_DIR, "npc_remake_sheet.json"), "w", encoding="utf-8") as f:
        json.dump(
            {
                "frameWidth": 64,
                "frameHeight": 64,
                "npcs": {
                    "elder": {"row": 0, "frames": 4},
                    "alchemist": {"row": 1, "frames": 4},
                    "merchant": {"row": 2, "frames": 4},
                },
            },
            f,
            indent=2,
        )

    elder_port.save(os.path.join(SPRITES_DIR, "npc_elder_portrait.png"))
    alch_port.save(os.path.join(SPRITES_DIR, "npc_alchemist_portrait.png"))
    merch_port.save(os.path.join(SPRITES_DIR, "npc_merchant_portrait.png"))
    print("Built remade NPC spritesheet & 3 portraits cleanly!")


if __name__ == "__main__":
    build_glitch_map()
    build_unknown_assets()
    build_npc_remakes()
