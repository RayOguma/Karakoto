// 変えられるところ。ステージの文の中の、コメント「# ▼ 変えられる」と「# ▲ ここまで」に挟まれた行。
// をこと はコメントを読み飛ばすので、言語は変えずに、からこと だけがこの印を読む。

export const OPEN_MARK = "# ▼ 変えられる";
export const CLOSE_MARK = "# ▲ ここまで";

// 変えられるところが2つ以上ある部屋では、印に番号と動き方を付ける（「# ▼ 変えられる①（はじめに1回だけ動く）」）。
// 印の行は、OPEN_MARK で始まっていればよい。後ろの番号と説明（見出し）は regionTitle で取り出す。
export function isOpenMark(line: string): boolean {
  return line.trim().startsWith(OPEN_MARK);
}

// 印の行（始まりか終わり）か。
export function isMarkLine(line: string): boolean {
  return isOpenMark(line) || line.trim() === CLOSE_MARK;
}

// 始まりの印の後ろに付けた見出し（「①（はじめに1回だけ動く）」）。付けていなければ空。
export function regionTitle(line: string): string {
  return isOpenMark(line) ? line.trim().slice(OPEN_MARK.length).trim() : "";
}

// 部屋の説明の囲み。「# ▼ 部屋の説明」から「# ▲ ここまで」まで。変えられないが、薄くせず目立たせる。
export const EXPLAIN_MARK = "# ▼ 部屋の説明";

// 部屋の説明の囲みが、何行目から何行目までか（1 から数える。印の行も含む）。閉じる印がなければ、文の終わりまで。
export function findExplains(text: string): { first: number; last: number }[] {
  const found: { first: number; last: number }[] = [];
  const lines = text.split("\n");
  let open: number | null = null;
  lines.forEach((line, i) => {
    const mark = line.trim();
    if (open === null && mark === EXPLAIN_MARK) {
      open = i + 1;
    } else if (open !== null && mark === CLOSE_MARK) {
      found.push({ first: open, last: i + 1 });
      open = null;
    }
  });
  if (open !== null) {
    found.push({ first: open, last: lines.length });
  }
  return found;
}

// 変えられる範囲（文字の位置）。from は最初の行の頭、end は最後の行の終わり（改行の手前）。
// 書き換えは from から end までの中だけ（end の改行と、印の行は変えられない）。
export type Region = { from: number; end: number };

// 文から、変えられる範囲を前から順に探す。閉じる印がない「▼」は、文の終わりまで。
export function findRegions(text: string): Region[] {
  const regions: Region[] = [];
  let open: number | null = null;
  let at = 0;
  for (const line of text.split("\n")) {
    const lineEnd = at + line.length;
    const mark = line.trim();
    if (open === null && isOpenMark(mark)) {
      open = lineEnd + 1;
    } else if (open !== null && mark === CLOSE_MARK) {
      // 印どうしが隣り合っていても、範囲は空のまま1つ数える（その場所に打てるように）。
      regions.push({ from: open, end: Math.max(open, at - 1) });
      open = null;
    }
    at = lineEnd + 1;
  }
  if (open !== null) {
    regions.push({ from: Math.min(open, text.length), end: text.length });
  }
  return regions;
}

// from〜to の書き換えが、どれか1つの変えられる範囲の中に収まっているか。
export function insideRegion(regions: Region[], from: number, to: number): boolean {
  return regions.some((region) => region.from <= from && to <= region.end);
}

// 畳める鍵のまとまり。見出しのコメント（「# 雲」など）の行から、空行の手前まで。
// 中が全部鍵の行で、をこと の文が1行以上あるときだけ（はじめの説明のような、コメントだけのまとまりは畳まない）。
// from は見出しの行の終わり、to はまとまりの最後の行の終わり。lines は畳む行の数。
export type Section = { title: string; from: number; to: number; lines: number };

export function lockedSections(text: string): Section[] {
  const regions = findRegions(text);
  const lines = text.split("\n");
  const starts: number[] = [];
  let at = 0;
  for (const line of lines) {
    starts.push(at);
    at += line.length + 1;
  }
  const isComment = (line: string) => line.trim().startsWith("#");
  const isMark = isMarkLine;
  const sections: Section[] = [];
  for (let i = 0; i < lines.length; i++) {
    const heading = lines[i];
    if (!isComment(heading) || isMark(heading) || (i > 0 && lines[i - 1].trim() !== "")) {
      continue;
    }
    // 見出しの次の行から、空行の手前まで。
    let last = i;
    while (last + 1 < lines.length && lines[last + 1].trim() !== "") {
      last += 1;
    }
    if (last === i) {
      continue;
    }
    const body = lines.slice(i + 1, last + 1);
    const from = starts[i] + heading.length;
    const to = starts[last] + lines[last].length;
    const touchesRegion = regions.some((region) => region.from <= to && from <= region.end) || body.some(isMark);
    if (touchesRegion || body.every(isComment)) {
      continue;
    }
    sections.push({ title: heading.trim().replace(/^#\s*/, ""), from, to, lines: body.length });
  }
  return sections;
}

// 設定の画面で変えられるところ：「〜 を ◯◯ に する。」の ◯◯（数やテーマの名前）。行ごとに1つ。
// 位置は文字の位置（from〜to）。
export function findValues(text: string): { from: number; to: number }[] {
  const values: { from: number; to: number }[] = [];
  let at = 0;
  for (const line of text.split("\n")) {
    const found = /^(?!\s*#).* を (\S+) に する。\s*$/.exec(line);
    if (found) {
      const from = at + found.index + found[0].lastIndexOf(` を ${found[1]} に する。`) + 3;
      values.push({ from, to: from + found[1].length });
    }
    at += line.length + 1;
  }
  return values;
}

// 変えられるところに書けない名前。クリアは、旗に触れたときにだけ からこと の鍵の文が入れる。
// 変えられるところで「クリア を 真 に する。」と書けば、旗まで行かなくてもクリアできてしまうため。
// 文字の中（「クリア！」）やコメントは、名前ではないので書いてよい。
// からこと では、米俵・手順・地図など、からくりの仕組みが使う名前も書けない（米俵を消したり、人形のマスを書き換えたりできてしまうため）。
// 「人形」は書ける（「人形 が 歩く。」の主語）。人形の絵を直接動かしても、マスの位置（人形の列・人形の段）は変わらず、米俵も拾えない。
export const FORBIDDEN_NAMES = ["クリア", "米俵", "手順", "地図", "済んだ", "止まった", "止まったわけ", "人形の列", "人形の段", "人形の向き", "人形を置く", "一歩進む", "向きの絵にする",
  // 仕分けの部屋（反物を並べ替えたり、運んだ数を書き換えたりできてしまうため。「反物の色」は読むので書ける）
  "反物", "箱", "並んだ反物", "何本目", "手の反物", "入れた本数", "本数", "持っている", "状態", "止まった手", "目当ての列", "次を持つ", "箱に入れる", "反物を持たせる",
  // ぜんまいの部屋（巻いた数を書き換えるとクリアできてしまうため。「ぜんまい」は「人形 が ぜんまい を 巻く。」で書くので書ける）
  "巻いた数", "ぜんまいの数", "ぜんまいを巻く", "ぜんまいの列たち", "ぜんまいの段たち", "ぜんまいの番号たち",
  // 穴の部屋（予定の場所を書き換えると、目の前がうそになるため。「目の前」は読むので書ける）
  "予定の列", "予定の段", "予定の向き", "予定で止まった", "予定を進める", "目の前を見る", "前の列", "前の段", "前の字", "落ちる", "一跳び",
  // 重さで仕分ける部屋（「米俵の重さ」と、箱の名前は書ける）
  "並んだ米俵", "何個目", "手の米俵", "入れた個数", "俵の数", "重さの札", "米俵を持たせる", "合う箱を調べる", "箱の名札たち", "箱の列たち",
  // 番号で仕分ける部屋（部屋12）
  "番号の札",
  // 箱に詰める部屋（詰めた数や箱の中の数を書き換えると、数えずにクリアできてしまうため）
  "置き場", "置き場の数", "詰め場の列", "詰め場の段", "詰め場の横", "詰め場の縦", "済の列たち", "今の箱", "今の箱の反物", "箱の中の本数", "替えた数",
  "色たち", "詰めた本数", "一手", "箱を送る", "次の手を読む", "箱に詰める", "送る横", "送る本", "送る本の番号", "箱の数", "持たせる本", "入れる本",
  // 列の部屋（部屋16〜18。札や積んだ印を書き換えると、書き入れずにクリアできてしまうため。「札」と「傷物」は書ける）
  "手順の言葉", "札たち", "積んだ印", "積んだ数", "傷物たち", "今の個", "言葉の手", "規則", "札の頭", "札の尾", "積むのが要る", "荷車", "荷車の列", "書いた札",
  "札を書く", "荷車に積む", "米俵を見終える", "終わりを確かめる", "知らせて止まる", "一つ目", "二つ目",
  // 帳面・いちばん重い・棚の部屋（部屋19〜21。答えの一覧や狙う重さを書き換えると、作らずにクリアできてしまうため。「重さの一覧」は読むので書ける）
  "合う一覧", "一覧の説明", "渡した一覧", "渡した数", "狙う重さ", "狙う言葉", "一覧を渡す", "見終えた", "渡す一覧", "渡す回数",
  // 村の早見表の部屋（部屋22。蔵の表は答え。「早見表」は書き足すので書ける）
  "蔵の表", "産地たち", "村たち", "古い村たち",
  // 札の暗号の部屋（部屋23。「暗号」は読むので書ける）
  "前の向き", "続く数",
  // 見分ける関数の部屋（部屋24）
  "見分けの答え",
  // 読めない札の部屋（部屋25。「米俵の字」は読むので書ける）
  "字たち",
  // 二段の巻物の部屋（部屋26。「道のり」は読むので書ける）
  "道のりの字", "区間を足す", "ひと区間",
  // 箱の中の箱の部屋（部屋27。「この箱」は読むので書ける）
  "箱たち", "箱の答え", "箱の字たち", "箱を作る", "米を足す", "箱を足す", "字にする", "中たち", "足した米", "足した箱", "箱の字", "上の札", "この深さ", "ひと箱", "上の一枚",
  // 最後の蔵（部屋30）
  "一枚を足す", "数の字",
  // 見えない迷路（部屋29）
  "見える壁"];

// 部屋ごとに、書けない名前のうちで書いてよいもの。部屋の文の「# 書ける名前：反物、箱」の行で決める。
// 箱に詰める部屋は「人形 が 反物 を 詰める。」「人形 が 箱 を 替える。」と書くので、反物 と 箱 を書ける。
export function allowedNames(text: string): string[] {
  const found = /^#\s*書ける名前[：:]\s*(.+)$/m.exec(text);
  return found ? found[1].split(/[、,]/).map((name) => name.trim()).filter((name) => name !== "") : [];
}

// 変えられるところに書いた、書けない名前を探す。tokens は をこと の部品（tokenize の結果）。
export function forbiddenNames(text: string, tokens: { kind: string; text: string; start: number; end: number }[]): { name: string; start: number; end: number }[] {
  const regions = findRegions(text);
  const allowed = allowedNames(text);
  return tokens
    .filter((token) => token.kind === "語" && FORBIDDEN_NAMES.includes(token.text) && !allowed.includes(token.text) && insideRegion(regions, token.start, token.end))
    .map((token) => ({ name: token.text, start: token.start, end: token.end }));
}

// 書き込める行の数（縛り）。部屋の文の「# 書き込める行の数：3」の行で決める。なければ null（いくつでも）。
export function lineLimit(text: string): number | null {
  const found = /^#\s*書き込める行の数[：:]\s*(\d+)/m.exec(text);
  return found ? Number(found[1]) : null;
}

// 変えられるところに書いた文の行の数（空の行とコメントの行は数えない。「3回 繰り返す：」も1行）。
// at は、変えられるところの頭（間違いを出す場所）。
export function writtenLines(text: string): { count: number; at: { start: number; end: number } | null } {
  const regions = findRegions(text);
  let count = 0;
  let at: { start: number; end: number } | null = null;
  for (const region of regions) {
    at ??= { start: region.from, end: region.end };
    for (const line of text.slice(region.from, region.end).split("\n")) {
      if (line.trim() !== "" && !line.trim().startsWith("#")) {
        count += 1;
      }
    }
  }
  return { count, at };
}

// ★の目標（クリアしたとき、書き込んだ行の数がこれ以内なら★）。部屋の文の「# ★：8行以内」の行で決める。なければ null。
export function starLines(text: string): number | null {
  const found = /^#\s*★[：:]\s*(\d+)\s*行以内/m.exec(text);
  return found ? Number(found[1]) : null;
}
