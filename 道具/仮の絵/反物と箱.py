"""部屋4・13 の仮の絵（反物 赤・藍・白、箱）を、ドット絵で描く。ChatGPT の絵ができたら差し替える。"""
from PIL import Image

OUT = r"C:\dev\karakoto\ゲーム\絵"
OUTLINE = (40, 26, 18, 255)


def bolt(base, dark, light, name):
    w, h = 36, 24
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    # 寝かせた反物：胴（横長）と、右はしの巻いた口（だ円）
    for y in range(2, h - 2):
        for x in range(1, w - 6):
            t = (y - 2) / (h - 5)
            c = light if t < 0.25 else base if t < 0.7 else dark
            # 布の柄：細い縦じま
            if x % 6 == 3 and 0.2 < t < 0.85:
                c = tuple(min(255, v + 28) for v in c[:3]) + (255,)
            px[x, y] = c
    # 巻いた口（右はし）
    cx, cy, rx, ry = w - 7, h / 2 - 0.5, 5.5, (h - 4) / 2
    for y in range(h):
        for x in range(w):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1:
                ring = int(d * 3.5)
                px[x, y] = light if ring % 2 == 0 else base
                if d < 0.12:
                    px[x, y] = dark
    # 縁取り
    alpha = [[px[x, y][3] > 0 for x in range(w)] for y in range(h)]
    for y in range(h):
        for x in range(w):
            if alpha[y][x]:
                edge = any(not (0 <= x + dx < w and 0 <= y + dy < h and alpha[y + dy][x + dx]) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                if edge:
                    px[x, y] = OUTLINE
    # 帯（紙の帯を1本）
    for y in range(3, h - 3):
        if px[10, y][3] and px[10, y] != OUTLINE:
            px[10, y] = (232, 220, 192, 255)
            px[11, y] = (200, 186, 156, 255)
    im.save(f"{OUT}\\{name}")


def box():
    w, h = 44, 34
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    wood = (138, 90, 50, 255)
    dark = (90, 58, 30, 255)
    light = (176, 122, 69, 255)
    inside = (52, 34, 20, 255)
    for y in range(h):
        for x in range(w):
            if y < 6:
                # 上の口（中は暗い）
                px[x, y] = inside if 2 <= x < w - 2 and 1 <= y else light
            else:
                plank = (y - 6) // 7
                c = wood if plank % 2 == 0 else (128, 82, 45, 255)
                if (y - 6) % 7 == 0:
                    c = dark
                if x < 4 or x >= w - 4:
                    c = light if x in (1, w - 2) else dark if x in (3, w - 4) else wood
                px[x, y] = c
    for y in range(h):
        for x in range(w):
            if x in (0, w - 1) or y in (0, h - 1):
                px[x, y] = OUTLINE
    for y in range(1, 6):
        for x in (1, w - 2):
            px[x, y] = light
    for x in range(1, w - 1):
        px[x, 5] = dark
    im.save(f"{OUT}\\箱.png")


bolt((184, 50, 42, 255), (122, 31, 26, 255), (217, 87, 74, 255), "反物_赤.png")
bolt((47, 74, 122, 255), (28, 44, 77, 255), (79, 111, 163, 255), "反物_藍.png")
# 部屋13「染めた反物」の、染めていない白い反物（生成り）
bolt((226, 219, 200, 255), (184, 174, 150, 255), (246, 242, 230, 255), "反物_白.png")
box()
print("ok")
