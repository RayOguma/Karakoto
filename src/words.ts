// 人形の言葉：からくり人形に覚えさせてある言葉（部屋の文の中で作った動詞）の一覧。
// 部屋の文の「# 人形の言葉：使い方 ｜ 説明」の行から取り出す。をこと にもとからある言葉ではないので、教科書には載っていない。
// その動詞の作り方（「だれ が 歩く とは：」）は、部屋の文の畳んであるところで読める。

import { colorRanges } from "wokoto";
import { COLOR_CLASSES } from "./colors";

export type DollWord = {
  // 使い方（「人形 が 歩く。」）
  usage: string;
  // 何をする言葉か
  note: string;
  // はじめて出てくる部屋の番号（1 から）
  room: number;
  // 色分けに使う、その部屋の文（人形・歩く などが何かは、部屋の文を読まないとわからない）
  context: string;
};

const WORD_LINE = /^#\s*人形の言葉[：:]\s*(.+?)\s*[｜|]\s*(.+)$/;

// 部屋の文1つから、人形の言葉を書いた順に取り出す。
export function wordsOf(text: string, room: number): DollWord[] {
  return text.split("\n").flatMap((line) => {
    const found = WORD_LINE.exec(line.trim());
    return found ? [{ usage: found[1], note: found[2], room, context: text }] : [];
  });
}

// 部屋を順に見て、人形の言葉を集める。同じ言葉は、はじめて出てきた部屋のものだけ。
export function allWords(texts: string[]): DollWord[] {
  const seen = new Set<string>();
  const words: DollWord[] = [];
  texts.forEach((text, i) => {
    for (const word of wordsOf(text, i + 1)) {
      if (!seen.has(word.usage)) {
        seen.add(word.usage);
        words.push(word);
      }
    }
  });
  return words;
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// をこと の文を、役割の色分けを付けた HTML にする（エディタと同じクラス）。読めない文は、色を付けずにそのまま。
// context は、前に置いて一緒に読む文（作った種類や動詞を知るため）。色を付けて返すのは code のところだけ。
export function coloredHtml(code: string, context = ""): string {
  const full = context ? `${context}\n${code}` : code;
  const offset = full.length - code.length;
  const ranges = (colorRanges(full) ?? [])
    .filter((range) => range.start >= offset && range.start < range.end && range.end <= full.length && COLOR_CLASSES[range.kind])
    .map((range) => ({ ...range, start: range.start - offset, end: range.end - offset }))
    .sort((a, b) => a.start - b.start);
  let html = "";
  let at = 0;
  for (const range of ranges) {
    if (range.start < at) {
      continue;
    }
    html += escapeHtml(code.slice(at, range.start));
    html += `<span class="${COLOR_CLASSES[range.kind]}">${escapeHtml(code.slice(range.start, range.end))}</span>`;
    at = range.end;
  }
  return html + escapeHtml(code.slice(at));
}
