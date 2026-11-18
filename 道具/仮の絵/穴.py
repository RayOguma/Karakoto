"""部屋6 の仮の絵：床に開いた穴（48×48）。床.png の上に、暗い穴と崩れた縁を描く。"""
import math
from PIL import Image

OUT = "C:/dev/karakoto/ゲーム/絵/"
im = Image.open(OUT + "床.png").convert("RGBA").resize((48, 48), Image.NEAREST)
px = im.load()
cx, cy = 23.5, 24.5
for y in range(48):
    for x in range(48):
        # 少しでこぼこの、だ円の穴
        a = math.atan2(y - cy, x - cx)
        wobble = 0.5 * math.sin(a * 3) + 0.35 * math.sin(a * 7 + 1)
        d = math.hypot((x - cx) / 19, (y - cy) / 16) * 17 + wobble
        if d < 13:
            depth = (y - (cy - 16)) / 32  # 上の縁の内側（奥の壁）は少し明るい
            px[x, y] = (28, 20, 14, 255) if d < 10 or depth > 0.45 else (58, 42, 28, 255)
            if d < 7:
                px[x, y] = (12, 9, 7, 255)
        elif d < 14.2:
            px[x, y] = (40, 26, 18, 255)  # 縁の線
        elif d < 15.5 and y > cy:
            px[x, y] = (150, 122, 92, 255)  # 手前の縁（明るい土）
im.save(OUT + "穴.png")

print("ok")
