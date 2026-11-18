"""AI が描いた細かい絵を、ゲームで使う本物のドット絵に縮める道具。

使い方（からこと のフォルダで）：
    python 道具/ドットにする.py 素材/元/人形_前.png 素材/人形_前.png
    python 道具/ドットにする.py 素材/元/人形_向き.png 素材/人形 --名前 後ろ,右,左

- 背景（透明なところと、白いところ）は透明にする。
- 1枚の絵に何体も並んでいるときは、左から順に分けて保存する。
  そのときは、出力に「人形」のような名前の頭だけを書き、--名前 で後ろに付ける名前を並べる
  （人形_後ろ.png、人形_右.png …）。--名前 がなければ 人形_1.png、人形_2.png … になる。
- どれも縦を --高さ ドット（はじめは 64）にそろえる。ドットの真ん中の色を拾うので、線がにじまない。
- 色は --色 色まで（はじめは 14）に減らす。
- 大・中・小のように大きさの差を残したいときは --比をそのまま を付ける（いちばん高いものが --高さ になる）。
    python 道具/ドットにする.py 素材/元/米俵.png 素材/米俵 --名前 大,中,小 --比をそのまま --高さ 28
- 床や壁のように、透明にしない四角い絵は --タイル 48 を付ける（背景を消さず、48×48 にする。
  確認用は、3×3 に並べて、つなぎ目が見えるようにしたもの）。
    python 道具/ドットにする.py 素材/元/床.png 素材/床.png --タイル 48 --色 8
- 見る用に、6倍に拡大した「…_確認用6倍.png」も一緒に作る（--確認なし で作らない）。

必要なもの：Python と Pillow（pip install pillow）。
"""

import argparse
import sys
from pathlib import Path

from PIL import Image


def clear_background(im: Image.Image, white: int) -> Image.Image:
    """半分より透明なところと、ほぼ白いところを、完全に透明にする。"""
    im = im.convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128 or (r > white and g > white and b > white):
                px[x, y] = (0, 0, 0, 0)
    return im


def filled_ranges(filled: list[bool], min_gap: int) -> list[tuple[int, int]]:
    """絵のある列（または行）が続くところを、min_gap 以上の空きで区切って返す。"""
    ranges = []
    start = None
    end = 0
    gap = 0
    for i, on in enumerate(filled):
        if on:
            if start is None:
                start = i
            gap = 0
            end = i
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                ranges.append((start, end + 1))
                start = None
    if start is not None:
        ranges.append((start, end + 1))
    return ranges


def split_figures(im: Image.Image, min_gap: int) -> list[Image.Image]:
    """透明な帯で区切られた絵を、上の段から、段の中は左から順に1体ずつ切り出す。"""
    width, height = im.size
    data = im.getchannel("A").load()
    rows = [any(data[x, y] for x in range(width)) for y in range(height)]

    figures = []
    for top, bottom in filled_ranges(rows, min_gap):
        cols = [any(data[x, y] for y in range(top, bottom)) for x in range(width)]
        for left, right in filled_ranges(cols, min_gap):
            part = im.crop((left, top, right, bottom))
            box = part.getchannel("A").getbbox()
            if box and (box[3] - box[1]) > height // 20:  # 小さすぎるごみは捨てる
                figures.append(part.crop(box))
    return figures


def to_dots(figure: Image.Image, height: int, colors: int) -> Image.Image:
    """縦 height ドットにして、色の数を減らす。"""
    width = max(1, round(figure.width * height / figure.height))
    small = figure.resize((width, height), Image.NEAREST)
    alpha = small.getchannel("A").point(lambda v: 255 if v > 128 else 0)
    rgb = Image.new("RGB", small.size, (0, 0, 0))
    rgb.paste(small.convert("RGB"), mask=alpha)
    out = rgb.quantize(colors, method=Image.Quantize.MEDIANCUT).convert("RGBA")
    out.putalpha(alpha)
    return out


def save_tile(source: Path, target: Path, size: int, colors: int, check: bool) -> None:
    """床や壁のタイル：背景を消さず、絵全体を size × size ドットにする。
    確認用は、3×3 に並べて6倍にしたもの（並べたときのつなぎ目を見る）。"""
    im = Image.open(source).convert("RGB")
    tile = im.resize((size, size), Image.BOX)
    tile = tile.quantize(colors, method=Image.Quantize.MEDIANCUT).convert("RGB")
    target = target if target.suffix == ".png" else target.with_suffix(".png")
    target.parent.mkdir(parents=True, exist_ok=True)
    tile.save(target)
    print(f"{target}（横 {size} × 縦 {size}）")
    if check:
        grid = Image.new("RGB", (size * 3, size * 3))
        for y in range(3):
            for x in range(3):
                grid.paste(tile, (x * size, y * size))
        grid = grid.resize((grid.width * 6, grid.height * 6), Image.NEAREST)
        grid.save(target.with_name(target.stem + "_確認用3x3.png"))


def main() -> None:
    p = argparse.ArgumentParser(description="AI の絵を、ゲームで使うドット絵に縮める")
    p.add_argument("元", help="元の絵（png）")
    p.add_argument("出力", help="保存する名前。何体も並んでいるときは名前の頭だけ（.png なし）")
    p.add_argument("--高さ", type=int, default=64, help="縦のドット数（はじめは 64）")
    p.add_argument("--色", type=int, default=14, help="色の数の上限（はじめは 14）")
    p.add_argument("--名前", default="", help="何体も並んでいるときの名前。カンマで区切る（例：後ろ,右,左）")
    p.add_argument("--白", type=int, default=230, help="この明るさより白いところを背景とみなす（はじめは 230）")
    p.add_argument("--確認なし", action="store_true", help="6倍の確認用を作らない")
    p.add_argument("--比をそのまま", action="store_true", help="何体も並んでいるとき、大きさの比を変えない（いちばん高いものを --高さ にする）")
    p.add_argument("--タイル",type=int, default=0, help="床や壁のような、透明にしない四角い絵。縦横このドット数にする（例：48）")
    args = p.parse_args()

    source = Path(args.元)
    if not source.exists():
        sys.exit(f"「{source}」が見つかりません。")

    if args.タイル:
        save_tile(source, Path(args.出力), args.タイル, args.色, not args.確認なし)
        return

    im = clear_background(Image.open(source), args.白)
    figures = split_figures(im, min_gap=max(4, im.width // 100))
    if not figures:
        sys.exit("絵の中に、背景以外のものが見つかりませんでした。")

    names = [n for n in args.名前.split(",") if n] if args.名前 else []
    out = Path(args.出力)
    if len(figures) == 1 and not names:
        targets = [out if out.suffix == ".png" else out.with_suffix(".png")]
    else:
        if names and len(names) != len(figures):
            sys.exit(f"絵の中に {len(figures)} 体ありましたが、--名前 は {len(names)} 個です。数をそろえてください。")
        stem = out.with_suffix("") if out.suffix == ".png" else out
        labels = names or [str(i + 1) for i in range(len(figures))]
        targets = [stem.parent / f"{stem.name}_{label}.png" for label in labels]

    tallest = max(f.height for f in figures)
    for figure, target in zip(figures, targets):
        # --比をそのまま：いちばん高いものを --高さ にし、ほかは同じ倍率で縮める（大・中・小の差が残る）
        height = max(1, round(figure.height * args.高さ / tallest)) if args.比をそのまま else args.高さ
        dots = to_dots(figure, height, args.色)
        target.parent.mkdir(parents=True, exist_ok=True)
        dots.save(target)
        print(f"{target}（横 {dots.width} × 縦 {dots.height}）")
        if not args.確認なし:
            check = target.with_name(target.stem + "_確認用6倍.png")
            dots.resize((dots.width * 6, dots.height * 6), Image.NEAREST).save(check)


if __name__ == "__main__":
    main()
