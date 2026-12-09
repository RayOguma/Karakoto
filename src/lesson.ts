// お手本：部屋の本番の前に、その部屋の新しい言葉を見せるカード。
// ゲーム/見本/ に、部屋と同じ名前のファイルがあれば、その部屋のお手本（scripts/make_rooms.py が作る）。
// カードの中の小さな画面で、お手本の文どおりに人形が動く（見るだけ）。動かしている行を光らせ、終わったら少し待ってくり返す。

import { check, createGame, type GameState, parse, render, STEP_SECONDS, step, tokenize } from "wokoto";
import { findRegions, type Region, regionTitle } from "./regions";
import { coloredHtml, wordsOf } from "./words";

export type Lesson = {
  // 部屋のファイル名（01_一歩ずつ.wokoto）
  file: string;
  // 新しい言葉（「人形 が 歩く。」「4回 繰り返す：」）
  title: string;
  // 説明の行
  explain: string[];
  // お手本の文全体（仮のステージ）
  text: string;
  // カードに見せるお手本の書き込み（変えられるところの中身）と、その頭の位置
  code: string;
  codeFrom: number;
  // 変えられるところ（いくつかあれば、カードには見出しの行を挟んで続けて見せる）と、それぞれがカードの何行目から始まるか
  regions: Region[];
  regionLines: number[];
};

const files = import.meta.glob<string>("../ゲーム/見本/*.wokoto", { query: "?raw", import: "default", eager: true });

// お手本の文を読む。「# 新しい言葉：」と「# 説明：」の行、変えられるところの中身。
export function readLesson(file: string, text: string): Lesson {
  const title = /^#\s*新しい言葉[：:]\s*(.+)$/m.exec(text)?.[1] ?? "";
  const explain = [...text.matchAll(/^#\s*説明[：:]\s*(.+)$/gm)].map((found) => found[1]);
  const regions = findRegions(text);
  const parts: string[] = [];
  const regionLines: number[] = [];
  let lineCount = 0;
  for (const region of regions) {
    if (regions.length > 1) {
      parts.push(`# ${regionLabel(text, region)}`);
      lineCount += 1;
    }
    regionLines.push(lineCount);
    const body = text.slice(region.from, region.end);
    parts.push(body);
    lineCount += body.split("\n").length;
  }
  return { file, title, explain, text, code: parts.join("\n"), codeFrom: regions[0]?.from ?? 0, regions, regionLines };
}

// 変えられるところがいくつかあるときの、カードの見出し。
// ▼ の印に見出しがあればそれ（「変えられる①（はじめに1回だけ動く）」）。
// なければ、▼ の上の行がコメントならそれ（「はじめに1回だけ動く」など）、それもなければ繰り返しの中。
function regionLabel(text: string, region: Region): string {
  const lines = text.slice(0, region.from).split("\n");
  const title = regionTitle(lines[lines.length - 2] ?? "");
  if (title !== "") {
    return `変えられる${title}`;
  }
  const above = (lines[lines.length - 3] ?? "").trim();
  return above.startsWith("#") && !above.startsWith("# ----") ? above.replace(/^#\s*/, "") : "1つごとに動く（繰り返しの中）";
}

export const LESSONS: Record<string, Lesson> = Object.fromEntries(
  Object.entries(files).map(([path, text]) => {
    const file = path.split("/").pop()!;
    return [file, readLesson(file, text)];
  }),
);

// 呼んだ文の位置（文の中の文字の位置）から、お手本の書き込みの何行目か（0 から）。
export function codeLineOf(lesson: Lesson, at: number): number {
  const index = lesson.regions.findIndex((region) => region.from <= at && at <= region.end);
  if (index === -1) {
    return lesson.text.slice(lesson.codeFrom, at).split("\n").length - 1;
  }
  return lesson.regionLines[index] + lesson.text.slice(lesson.regions[index].from, at).split("\n").length - 1;
}

// 部屋の文に書いてある人形の言葉の、動詞の名前（「人形 が 上 を 向く。」なら「向く」）。
export function dollVerbsOf(text: string): Set<string> {
  return new Set(wordsOf(text, 0).map((word) => word.usage.replace(/。$/, "").trim().split(/\s+/).pop() ?? ""));
}

// ---- カードの中で動かす ----

type Demo = { game: GameState; calls: number[]; doneAt: number | null };

export function createLessonPlayer(options: {
  canvas: HTMLCanvasElement;
  code: HTMLElement;
  imageOf: (name: string) => CanvasImageSource | null;
}) {
  const ctx = options.canvas.getContext("2d")!;
  let lesson: Lesson | null = null;
  let demo: Demo | null = null;
  let frameId = 0;
  let last: number | null = null;
  let stored = 0;
  let lines: HTMLElement[] = [];

  function start() {
    if (!lesson) {
      return;
    }
    const current = lesson;
    const calls: number[] = [];
    // 数えるのは人形の言葉（歩く・向く など）を呼んだ文だけ（仕組みの側の動詞は数えない）。
    const dollVerbs = dollVerbsOf(current.text);
    const game = createGame(check(parse(tokenize(current.text), current.text)), {
      onCall: (verb, at) => dollVerbs.has(verb) && calls.push(codeLineOf(current, at.start)),
    });
    demo = { game, calls, doneAt: null };
    stored = 0;
  }

  // お手本の書き込みを、1行ずつ並べる。色分けは、お手本の文の前の部分も一緒に読んで付ける（人形・歩く などが何かを知るため）。
  // 書き込みはまとめて色分けしてから行に分ける（字下げした行だけを読むと、をこと の文として読めないため）。
  function showCode(current: Lesson) {
    const context = current.text.slice(0, current.codeFrom - 1);
    lines = coloredHtml(current.code, context)
      .split("\n")
      .map((html) => {
        const row = document.createElement("div");
        row.className = "lesson-line";
        row.innerHTML = html || "&nbsp;";
        return row;
      });
    options.code.replaceChildren(...lines);
  }

  // カードの小さな画面に、お手本のゲームを描く。
  function draw(game: GameState) {
    const canvas = options.canvas;
    const pixel = window.devicePixelRatio || 1;
    const shownWidth = canvas.clientWidth || 360;
    const shownHeight = canvas.clientHeight || 220;
    if (canvas.width !== Math.round(shownWidth * pixel) || canvas.height !== Math.round(shownHeight * pixel)) {
      canvas.width = Math.round(shownWidth * pixel);
      canvas.height = Math.round(shownHeight * pixel);
    }
    drawLessonStage(ctx, game, canvas.width, canvas.height, options.imageOf);
  }

  // 今動かしている手の行を光らせる。
  function highlight(game: GameState, calls: number[]) {
    const done = Number(game.variables.get("済んだ") ?? 0);
    const line = done > 0 ? calls[done - 1] : -1;
    lines.forEach((row, i) => row.classList.toggle("current", i === line));
  }

  function frame(now: number) {
    if (last !== null) {
      stored += (now - last) / 1000;
    }
    last = now;
    if (demo) {
      let steps = 0;
      while (stored >= STEP_SECONDS && steps < 5) {
        step(demo.game, { keys: [] });
        stored -= STEP_SECONDS;
        steps += 1;
      }
      if (steps === 5) {
        stored = 0;
      }
      const v = demo.game.variables;
      // 仕分けの部屋は、最後の手を始めたあとも、箱まで運び終わるまで動くので、クリアで終わりにする。
      const finished =
        v.get("止まった") === true ||
        v.get("クリア") === true ||
        (!v.has("止まった手") && Number(v.get("済んだ")) >= ((v.get("手順") as unknown[]) ?? []).length);
      if (finished && demo.doneAt === null) {
        demo.doneAt = now;
      }
      draw(demo.game);
      highlight(demo.game, demo.calls);
      // 終わったら 1.6 秒待って、はじめから。
      if (demo.doneAt !== null && now - demo.doneAt > 1600) {
        start();
      }
    }
    frameId = requestAnimationFrame(frame);
  }

  return {
    open(next: Lesson) {
      lesson = next;
      showCode(next);
      start();
      last = null;
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(frame);
    },
    replay() {
      start();
    },
    close() {
      cancelAnimationFrame(frameId);
      lesson = null;
      demo = null;
    },
  };
}

// お手本の部屋（地図）のところだけを、幅 width・高さ height の絵の中いっぱいに大きく描く。
// 部屋の外（画面の上に出る表や早見表、画面の下に書く巻物など）も見せたいときは、お手本の文で
// 「上まで見せる」「下まで見せる」を 真 にすると、画面の上の端・下の端まで広げて描く。
export function drawLessonStage(
  ctx: CanvasRenderingContext2D,
  game: GameState,
  width: number,
  height: number,
  imageOf: Parameters<typeof render>[4],
) {
  const v = game.variables;
  const cell = Number(v.get("マス") ?? 48);
  const left = Number(v.get("左はし") ?? 0);
  const roomBottom = Number(v.get("下はし") ?? 0);
  const roomWidth = Number(v.get("列数") ?? 16) * cell;
  const roomHeight = Number(v.get("段数") ?? 9) * cell;
  const roomTop = game.screen.height - roomBottom - roomHeight;
  const top = v.get("上まで見せる") === true ? 0 : roomTop;
  const shownHeight = (v.get("下まで見せる") === true ? game.screen.height : roomTop + roomHeight) - top;
  const pad = 12;
  const scale = Math.min(width / (roomWidth + pad * 2), height / (shownHeight + pad * 2));
  const offsetX = (width - (roomWidth + pad * 2) * scale) / 2;
  const offsetY = (height - (shownHeight + pad * 2) * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#0f0d0b";
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(scale, 0, 0, scale, offsetX - (left - pad) * scale, offsetY - (top - pad) * scale);
  ctx.imageSmoothingEnabled = false;
  render(ctx, game, { selected: null, linked: [], selectedText: null, linkedTexts: [], editing: null, pointer: null }, false, imageOf);
}
