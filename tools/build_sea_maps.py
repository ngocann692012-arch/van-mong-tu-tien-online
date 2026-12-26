"""
Converts the 13 high-resolution (10880x6120) Thiên Quyết Đại Lục maps from `maps sea/`
and the World Map reference into crisp 2K (2560x1440) WebP assets in `client/public/assets/sea/`.
"""
import os
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "maps sea")
OUT_DIR = os.path.join(ROOT, "client", "public", "assets", "sea")
WORLD_MAP_SRC = r"C:\Users\Ann\.gemini\antigravity\brain\f5b2a08a-2532-416c-9df4-be438c07ee5c\.user_uploaded\media_1798287916363_7a8a6156.jpg"

MAP_MAPPING = [
    ("Generated Image December 25, 2026 - 9_24PM.jpg", "sea_thai_duong.webp"),
    ("Generated Image December 25, 2026 - 9_28PM.jpg", "sea_lac_diep.webp"),
    ("Generated Image December 25, 2026 - 9_33PM.jpg", "sea_thien_thach.webp"),
    ("Generated Image December 25, 2026 - 9_40PM.jpg", "sea_thien_thuy.webp"),
    ("Generated Image December 25, 2026 - 10_12PM.jpg", "sea_hoang_sa.webp"),
    ("Generated Image December 25, 2026 - 9_10PM.jpg", "sea_kiem_thien.webp"),
    ("Generated Image December 25, 2026 - 9_38PM.jpg", "sea_hoa_linh.webp"),
    ("Generated Image December 25, 2026 - 8_59PM.jpg", "sea_loi_kiep.webp"),
    ("Generated Image December 25, 2026 - 8_56PM.jpg", "sea_bang_phong.webp"),
    ("Generated Image December 25, 2026 - 10_16PM.jpg", "sea_tien_linh.webp"),
    ("Generated Image December 25, 2026 - 10_14PM.jpg", "sea_than_long.webp"),
    ("Generated Image December 25, 2026 - 10_25PM.jpg", "sea_xich_huyet.webp"),
    ("Generated Image December 25, 2026 - 10_27PM.jpg", "sea_hu_vo.webp"),
]


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    total_bytes = 0
    for src_name, out_name in MAP_MAPPING:
        src_path = os.path.join(SRC_DIR, src_name)
        out_path = os.path.join(OUT_DIR, out_name)
        im = Image.open(src_path).convert("RGB")
        # Crisp 2K (2560x1440) preserves ultra-high clarity while staying fast on WebGL/2D Canvas & Cloudflare
        im_2k = im.resize((2560, 1440), Image.Resampling.LANCZOS)
        im_2k.save(out_path, "WEBP", quality=82, method=4)
        sz = os.path.getsize(out_path)
        total_bytes += sz
        print(f"OK {out_name}: {sz // 1024} KB")

    if os.path.exists(WORLD_MAP_SRC):
        wm = Image.open(WORLD_MAP_SRC).convert("RGB")
        wm.thumbnail((1100, 1650), Image.Resampling.LANCZOS)
        wm_out = os.path.join(OUT_DIR, "world_map_thien_quyet.webp")
        wm.save(wm_out, "WEBP", quality=84, method=4)
        sz = os.path.getsize(wm_out)
        total_bytes += sz
        print(f"OK world_map_thien_quyet.webp: {sz // 1024} KB ({wm.size})")

    print(f"ALL 13 SEA MAPS + WORLD MAP DONE! Total = {total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    main()
