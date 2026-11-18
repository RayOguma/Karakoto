"""部屋5 の仮の絵：床のぜんまい（木の台から蝶の形の巻き鍵が突き出ている）。一・二・三 と、巻いたあと。40×40。
巻いたあとは、鍵が90度回って（横から見えて細くなり）、金色に光る。"""
from PIL import Image, ImageDraw, ImageFont

OUT = "C:/dev/karakoto/ゲーム/絵/"
FONT = ImageFont.truetype("C:/dev/karakoto/public/fonts/ZenKakuGothicNew-Medium.ttf", 15)
OUTLINE = (40, 26, 18, 255)
S = 40


def outline(im: Image.Image) -> None:
    px = im.load()
    solid = [[px[x, y][3] > 0 for x in range(S)] for y in range(S)]
    for y in range(S):
        for x in range(S):
            if not solid[y][x] and any(0 <= x + dx < S and 0 <= y + dy < S and solid[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = OUTLINE


def piece(label: str, wound: bool) -> Image.Image:
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    metal = (240, 200, 96, 255) if wound else (176, 136, 70, 255)
    metal_dark = (186, 140, 50, 255) if wound else (120, 88, 44, 255)
    metal_light = (255, 236, 160, 255) if wound else (214, 178, 110, 255)
    # 木の台（少し上から見た箱：上の面と前の面）
    d.rectangle([3, 17, 36, 20], fill=(176, 122, 69, 255))  # 上の面
    d.rectangle([3, 21, 36, 38], fill=(122, 80, 44, 255))  # 前の面
    d.line([3, 21, 36, 21], fill=(90, 58, 30, 255))
    for x in (6, 33):  # 角の金具
        d.rectangle([x - 1, 23, x, 36], fill=(90, 58, 30, 255))
    # 札（前の面の真ん中）
    d.rectangle([11, 22, 28, 37], fill=(232, 220, 192, 255) if not wound else (240, 210, 200, 255))
    # 軸
    d.rectangle([18, 10, 21, 17], fill=metal_dark)
    d.line([18, 10, 18, 17], fill=metal_light)
    # 巻き鍵（蝶の形）
    if not wound:
        d.ellipse([6, 0, 17, 10], fill=metal)
        d.ellipse([22, 0, 33, 10], fill=metal)
        d.rectangle([14, 3, 25, 7], fill=metal)
        d.ellipse([9, 3, 13, 7], fill=metal_dark)  # 羽の穴
        d.ellipse([26, 3, 30, 7], fill=metal_dark)
        d.line([8, 1, 11, 1], fill=metal_light)
        d.line([24, 1, 27, 1], fill=metal_light)
    else:
        # 90度回って、横から見た鍵（細い板）
        d.ellipse([16, 0, 23, 11], fill=metal)
        d.rectangle([19, 1, 20, 10], fill=metal_dark)
        d.line([17, 2, 17, 9], fill=metal_light)
        # 光
        for x, y in ((10, 6), (28, 6), (12, 1), (26, 1)):
            d.point((x, y), fill=(255, 236, 160, 255))
            d.point((x + 1, y), fill=(255, 236, 160, 180))
    outline(im)
    # 札は無地。字（一・二・三）は、ゲームの文字として部屋の文が上に書く（縮めて描いても、つぶれないように）。
    return im


for label in "一二三":
    piece(label, False).save(OUT + f"ぜんまい_{label}.png")
    piece(label, True).save(OUT + f"ぜんまい_{label}_巻いた.png")
preview = Image.new("RGBA", (S * 6 + 50, S + 10), (120, 112, 104, 255))
for i, label in enumerate("一二三"):
    for j, wound in enumerate((False, True)):
        im = piece(label, wound)
        preview.paste(im, (5 + i * 45 + j * 145, 5), im)

print("ok")
