"""米俵に付ける木の札（荷札）のドット絵を作る道具。

使い方（からこと のフォルダで）：
    python 道具/荷札を作る.py

- 画面に出す大きさのまま（1ドット＝画面の1）で描く。人形や米俵と同じ、にじまないドット絵。
- 横44×縦44。上の22段は、札を米俵に結ぶひも（米俵の下の重さの数の横を通る）。その下が板（左の角を切り落とした、荷札の形）。
- 札の字は、絵には描かない。字は をこと の文で、札の上に書く。
- 作った絵は ゲーム/絵/荷札.png に入る（同じ名前があれば上書きする）。
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "ゲーム" / "絵" / "荷札.png"

W, H = 44, 44
TOP = 22  # 板の上の端（ここより上は、米俵まで結んだひも）

LINE = (58, 38, 24, 255)  # 縁：焦げ茶
WOOD = (212, 184, 138, 255)  # 板：白木
LIGHT = (231, 209, 168, 255)  # 板の上の明るいところ
SHADE = (182, 152, 106, 255)  # 板の下の影
GRAIN = (196, 166, 120, 255)  # 木目
HOLE = (40, 28, 18, 255)  # ひもを通す穴
CORD = (160, 52, 40, 255)  # ひも：朱


def main() -> None:
    image = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = image.load()

    # 板の形：左の上下の角を、3ドットずつ斜めに切り落とす。
    def inside(x: int, y: int) -> bool:
        if not (0 <= x < W and TOP <= y < H):
            return False
        cut = 3
        from_top = y - TOP
        from_bottom = H - 1 - y
        if x < cut - from_top or x < cut - from_bottom:
            return False
        return True

    for y in range(TOP, H):
        for x in range(W):
            if not inside(x, y):
                continue
            edge = any(not inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge:
                px[x, y] = LINE
            elif y == TOP + 1:
                px[x, y] = LIGHT
            elif y == H - 2:
                px[x, y] = SHADE
            else:
                px[x, y] = WOOD

    # 木目：横に走る、とぎれとぎれの線。
    for y, start, end in ((TOP + 5, 12, 26), (TOP + 5, 31, 40), (TOP + 11, 8, 19), (TOP + 11, 24, 37)):
        for x in range(start, end):
            px[x, y] = GRAIN

    # ひもを通す穴（左の端の真ん中）と、上へのびるひも。
    hole_x, hole_y = 5, TOP + 3
    px[hole_x, hole_y] = HOLE
    px[hole_x + 1, hole_y] = HOLE
    for y in range(0, hole_y):
        px[hole_x, y] = CORD
        px[hole_x + 1, y] = CORD if y >= TOP else (0, 0, 0, 0)

    image.save(OUT)
    print(f"作った：{OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
