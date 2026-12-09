import { expect, test } from "vitest";
import { CLOSE_MARK, findRegions } from "./regions";
import { chosenStage, openedPages, pageCount, playable, splitHints, STAGES, titleOf } from "./stages";

test("どの部屋とお手本も、変えられるところに書き込む行が1行はある（印どうしが隣り合っていない）", () => {
  const lessons = import.meta.glob<string>("../ゲーム/見本/*.wokoto", { query: "?raw", import: "default", eager: true });
  const texts = [...STAGES.map((stage) => [stage.file, stage.text]), ...Object.entries(lessons)];
  for (const [file, text] of texts) {
    for (const region of findRegions(text)) {
      expect(text.slice(region.from).split("\n")[0].trim(), file).not.toBe(CLOSE_MARK);
    }
  }
});

test("ファイル名から、見せる名前を作る", () => {
  expect(titleOf("01_ジャンプ.wokoto")).toBe("ジャンプ");
});

test("番号と 0（つづき）から、始める部屋を決める。まだ遊べない部屋は選べない", () => {
  const none = new Set<number>();
  expect(chosenStage(1, none)).toBe(0);
  expect(chosenStage(0, none)).toBe(0);
  expect(chosenStage(0, new Set(STAGES.map((_, i) => i)))).toBe(STAGES.length - 1);
  expect(chosenStage(STAGES.length + 1, none)).toBeNull();
  expect(chosenStage(-1, none)).toBeNull();
  expect(chosenStage(null, none)).toBeNull();
});

test("遊べるのは、はじめ・クリアしたもの・クリアしたものの次", () => {
  const cleared = new Set([0, 1]);
  expect([0, 1, 2, 3].map((i) => playable(i, cleared))).toEqual([true, true, true, false]);
  expect(playable(3, cleared, true)).toBe(true);
});

test("ヒントの行を取り出し、文からは除く", () => {
  const { text, hints } = splitHints("a\n# ヒント2：にばんめ\n# ヒント1：いちばんめ\nb");
  expect(text).toBe("a\nb");
  expect(hints).toEqual(["いちばんめ", "にばんめ"]);
});

test("説明の「N行目の「繰り返す：」」は、画面で見える N 行目の「繰り返す：」を指している", () => {
  const withNote = STAGES.filter((stage) => /\d+行目の「繰り返す：」の中/.test(stage.text));
  expect(withNote.length).toBeGreaterThan(0);
  for (const stage of withNote) {
    const shown = Number(/(\d+)行目の「繰り返す：」の中/.exec(stage.text)![1]);
    expect(stage.text.split("\n")[shown - 1], stage.file).toMatch(/を 1つずつ \S+ に 入れて 繰り返す：$/);
  }
});

test("どの部屋にもヒントが3つある", () => {
  for (const stage of STAGES) {
    expect(stage.hints, stage.file).toHaveLength(3);
  }
});

test("ページ：1ページに10部屋。全部ひらくと、全部のページに行ける", () => {
  expect(pageCount()).toBe(Math.ceil(STAGES.length / 10));
  expect(openedPages(new Set())).toBe(1);
  expect(openedPages(new Set(), true)).toBe(pageCount());
});
