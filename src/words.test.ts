import { expect, test } from "vitest";
import { CHAPTERS, chapterOfLink, renderChapter } from "./book";
import { STAGES } from "./stages";
import { allWords, coloredHtml, wordsOf } from "./words";

test("部屋の文の「# 人形の言葉：使い方 ｜ 説明」の行から、人形の言葉を取り出す", () => {
  const text = ["# 人形の言葉：人形 が 歩く。 ｜ 1マス歩く。", "だれ が 歩く とは：", "\tx を 1 に する。", "# ふつうのコメント"].join("\n");
  expect(wordsOf(text, 3)).toEqual([{ usage: "人形 が 歩く。", note: "1マス歩く。", room: 3, context: text }]);
});

test("同じ言葉は、はじめて出てきた部屋のものだけ", () => {
  const a = "# 人形の言葉：人形 が 歩く。 ｜ 歩く";
  const b = "# 人形の言葉：人形 が 歩く。 ｜ 歩く\n# 人形の言葉：人形 が 右 を 向く。 ｜ 右を向く";
  expect(allWords([a, b]).map((word) => [word.usage, word.room])).toEqual([
    ["人形 が 歩く。", 1],
    ["人形 が 右 を 向く。", 2],
  ]);
});

test("部屋1 には「人形 が 歩く。」がある。どの部屋の言葉も、をこと で読める使い方になっている", () => {
  const words = allWords(STAGES.map((stage) => stage.text));
  expect(words.map((word) => word.usage)).toContain("人形 が 歩く。");
  for (const word of words) {
    expect(coloredHtml(word.usage, word.context), word.usage).toContain('class="nk-subject"');
  }
});

test("をこと の文を、役割の色分けを付けた HTML にする（< や & は逃がす）", () => {
  const room = "人形 という 四角 を 作る。\nだれ が 歩く とは：\n\tx を 1 に する。";
  // エディタと同じく、組の色は助詞まで含む。
  const html = coloredHtml("人形 が 歩く。", room);
  expect(html).toContain('<span class="nk-subject">人形 が</span>');
  expect(html).toContain('<span class="nk-action">歩く</span>');
  expect(coloredHtml("「a<b&c」 を 表示する。")).toContain("&lt;b&amp;c");
});

test("教科書：目次と9章を、目次から順に取り込む", () => {
  expect(CHAPTERS[0].title).toBe("目次");
  expect(CHAPTERS.map((chapter) => chapter.file).slice(1, 3)).toEqual(["01_はじめに.md", "02_変数と型.md"]);
  expect(CHAPTERS.length).toBeGreaterThanOrEqual(10);
});

test("教科書：をこと のコードの枠には色分けが付き、章のリンクから章を探せる", () => {
  const first = CHAPTERS.find((chapter) => chapter.file === "01_はじめに.md")!;
  const html = renderChapter(first);
  expect(html).toContain('<pre class="code wokoto">');
  expect(html).toContain("nk-");
  expect(chapterOfLink("05_%E9%96%A2%E6%95%B0.md#5-2")?.file).toBe("05_関数.md");
  expect(chapterOfLink("https://example.com/")).toBeNull();
});
