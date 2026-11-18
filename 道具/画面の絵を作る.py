"""画面の部品の絵（タイトルの文字・ボタン・部屋の札・クリアの判子・錠）を作る道具。

使い方（からこと のフォルダで）：
    python 道具/画面の絵を作る.py

- 字体は public/fonts/ の しっぽり明朝（見出し）を使う。
- 色は、画面の色（index.html の --sumi-〜）と同じ。墨の地・生成りの字・金茶の線・朱の判子。
- どれも、画面に出す大きさの4倍で描く（拡大しても線がにじまないように。画面では縮めて描く）。
- 作った絵は ゲーム/絵/ に入る（同じ名前があれば上書きする）。
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "ゲーム" / "絵"
MINCHO = str(ROOT / "public" / "fonts" / "ShipporiMincho-Bold.ttf")

# 画面の色（index.html と同じ）
KINARI = (236, 227, 208)  # 生成り：字
KIN = (201, 168, 106)  # 金茶：線
SHU = (192, 57, 43)  # 朱：判子
SUMI = (22, 18, 15)  # 墨：地

S = 4  # 画面の大きさの何倍で描くか


def save(image: Image.Image, name: str) -> None:
    image.save(OUT / name)
    print(OUT / name, image.size)


def title() -> None:
    """タイトルの「からこと」。字の間を少し空け、下に金の細い線と、真ん中に小さなひし形。画面では 360×120。"""
    w, h = 360 * S, 120 * S
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    font = ImageFont.truetype(MINCHO, 76 * S)
    chars = "からこと"
    gap = 10 * S
    widths = [d.textlength(c, font=font) for c in chars]
    total = sum(widths) + gap * (len(chars) - 1)
    x = (w - total) / 2
    for c, cw in zip(chars, widths):
        d.text((x, 0), c, font=font, fill=KINARI)
        x += cw + gap
    y = 104 * S
    d.line((40 * S, y, w / 2 - 12 * S, y), fill=KIN, width=S)
    d.line((w / 2 + 12 * S, y, w - 40 * S, y), fill=KIN, width=S)
    cx, r = w / 2, 5 * S
    d.polygon([(cx, y - r), (cx + r, y), (cx, y + r), (cx - r, y)], fill=KIN)
    save(im, "タイトル.png")


def button(name: str, bright: bool) -> None:
    """ボタンの台。角を丸めず、細い金の線の枠。乗ったときは、金の地を薄く敷く。画面では 200×40。"""
    w, h = 200 * S, 40 * S
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fill = (*KIN, 56) if bright else (*SUMI, 200)
    line = (*KIN, 255) if bright else (*KIN, 150)
    d.rectangle((0, 0, w - 1, h - 1), fill=fill, outline=line, width=S)
    # 左右のはしに、短い縦の線（飾り）
    for x in (8 * S, w - 8 * S):
        d.line((x, 12 * S, x, h - 12 * S), fill=line, width=S)
    save(im, name)


def card() -> None:
    """部屋の札。墨の地に、細い金の枠と、内側にもう1本の細い線。画面では 80×80。"""
    w = 80 * S
    im = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w - 1, w - 1), fill=(*SUMI, 230), outline=(*KIN, 170), width=S)
    m = 5 * S
    d.rectangle((m, m, w - 1 - m, w - 1 - m), outline=(*KIN, 70), width=S // 2 or 1)
    save(im, "札.png")


def seal() -> None:
    """クリアした部屋の判子「済」。朱の四角に白抜きの字、少し傾ける。画面では 28×28。"""
    w = 28 * S * 2
    im = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    m = 6 * S
    d.rectangle((m, m, w - m, w - m), fill=(*SHU, 235))
    font = ImageFont.truetype(MINCHO, 34 * S)
    tw = d.textlength("済", font=font)
    d.text(((w - tw) / 2, m - 2 * S), "済", font=font, fill=(250, 240, 230, 255))
    im = im.rotate(-8, resample=Image.BICUBIC)
    save(im, "済.png")


def lock() -> None:
    """まだ遊べない部屋の錠。金の線で、四角い体と、上の弧。画面では 28×28。"""
    w = 28 * S
    im = Image.new("RGBA", (w, w), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    lw = 2 * S
    d.arc((8 * S, 3 * S, 20 * S, 17 * S), 180, 360, fill=(*KIN, 220), width=lw)
    d.line((8 * S + lw // 2, 10 * S, 8 * S + lw // 2, 13 * S), fill=(*KIN, 220), width=lw)
    d.line((20 * S - lw // 2, 10 * S, 20 * S - lw // 2, 13 * S), fill=(*KIN, 220), width=lw)
    d.rectangle((5 * S, 13 * S, 23 * S, 25 * S), fill=(*SUMI, 255), outline=(*KIN, 220), width=lw)
    d.ellipse((13 * S, 17 * S, 15 * S, 19 * S), fill=(*KIN, 220))
    save(im, "錠.png")


if __name__ == "__main__":
    title()
    button("ボタン.png", bright=False)
    button("ボタン明るい.png", bright=True)
    card()
    seal()
    lock()
