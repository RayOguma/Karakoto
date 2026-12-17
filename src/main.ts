// からこと の入口。上で部屋のゲームを動かし、下の文を書き換えると始め直す。クリアしたら次のステージへ。

import {
  check,
  CheckError,
  CheckErrors,
  createGame,
  cssVariables,
  type GameState,
  keyWordOf,
  type Point,
  parse,
  readSettings,
  render,
  setTextStyle,
  type Settings,
  STEP_SECONDS,
  step,
  tokenize,
} from "wokoto";
import { CHAPTERS, type Chapter, chapterOfLink, renderChapter } from "./book";
import { createCodeEditor } from "./editor";
import { createLessonPlayer, dollVerbsOf, LESSONS } from "./lesson";
import { lineOf, problemsOf } from "./problems";
import { forbiddenNames, lineLimit, starLines, writtenLines } from "./regions";
import { handleSounds, imageOf, setVolume, stopAllSounds } from "./media";
import { clearSave, emptySave, loadSave, rememberText, stageText, writeSave } from "./save";
import { chosenStage, MENU_TEXT, openedPages, PAGE_SIZE, pageCount, playable, SETTINGS_TEXT, STAGES } from "./stages";
import { allWords, coloredHtml, type DollWord, wordsOf } from "./words";

// ---- 字体 ----
// ゲームの画面の字は、本文と同じ Zen 角ゴシック。太字にせず、縁も付けない（墨の地に生成りの字で、すっきり見せる）。
// 字体のファイルは public/fonts/ にあり、index.html の @font-face で読む。
setTextStyle({ family: '"Zen Kaku Gothic New", sans-serif', bold: false, outline: false });

// ---- セーブ ----
// 進み・ステージごとに書き換えた文・設定の文を、このブラウザ（localStorage）に自動で残す。設定の画面からも残せて、消せる。

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
})();
const save = storage ? loadSave(storage) : emptySave();

// 今のセーブを残す。残せたか。
function persist(): boolean {
  return storage ? writeSave(storage, save) : false;
}

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const start = document.querySelector<HTMLButtonElement>("#start")!;
const fileName = document.querySelector<HTMLElement>("#file-name")!;
const tab = document.querySelector<HTMLElement>("#tab")!;
const problems = document.querySelector<HTMLUListElement>("#problems")!;
const statusProblems = document.querySelector<HTMLElement>("#status-problems")!;
const statusStage = document.querySelector<HTMLElement>("#status-stage")!;
const statusStar = document.querySelector<HTMLElement>("#status-star")!;
const clearedStar = document.querySelector<HTMLElement>("#cleared-star")!;
const resetButton = document.querySelector<HTMLButtonElement>("#reset")!;
const cleared = document.querySelector<HTMLElement>("#cleared")!;
const menuButton = document.querySelector<HTMLButtonElement>("#menu")!;
const nextButton = document.querySelector<HTMLButtonElement>("#next")!;
const ctx = canvas.getContext("2d")!;

// 小さい絵（ドット絵。人形・床・米俵など）は、にじませずに1ドットを四角のまま拡大する。
// 大きい絵（タイトルの文字・ボタン・札。4倍の細かさで描いてある）は、なめらかに縮める。
const drawPicture = ctx.drawImage.bind(ctx) as (...args: unknown[]) => void;
ctx.drawImage = ((picture: CanvasImageSource & { width: number; height: number }, ...rest: unknown[]) => {
  ctx.imageSmoothingEnabled = picture.width > 128 || picture.height > 128;
  drawPicture(picture, ...rest);
}) as typeof ctx.drawImage;

// ---- 設定（見た目と音の大きさ） ----
// 設定の文（ゲーム/画面/設定.wokoto）を、つなぎの設定と同じく をこと で読む。色は、つなぎのテーマと同じ CSS の変数。

const settingsDialog = document.querySelector<HTMLElement>("#settings")!;
const settingsProblems = document.querySelector<HTMLUListElement>("#settings-problems")!;
// 今の設定の文（設定の画面で書き換えたもの）。セーブにあれば、それ。
let settingsText = save.settings ?? SETTINGS_TEXT;
// 設定の画面を開いている間は、ゲームを止める。
let settingsOpen = false;

// からこと の色（墨の地・生成りの字・金茶の線・朱）。テーマが「夜」（はじめのテーマ）のときは、窓の色をこれにする。
// ほかのテーマを選んだときは、そのテーマの色のまま。役割の色（文の色分け）は、どのテーマでもテーマのまま。
const SUMI: Record<string, string> = {
  "--ui-ground": "#0f0d0b",
  "--ui-panel": "#16120f",
  "--ui-panel-2": "#120f0d",
  "--ui-raised": "#1f1a16",
  "--ui-input": "#1a1612",
  "--ui-hover": "#241e19",
  "--ui-border": "#2b241e",
  "--ui-border-strong": "#4a3e30",
  "--ui-text": "#ece3d0",
  "--ui-text-muted": "#a69a86",
  "--ui-text-faint": "#7a6f60",
  "--ui-accent": "#16120f",
  "--ui-selected": "#3a2e22",
  "--ui-highlight": "#c9a86a",
  "--ui-field": "#e0b860",
  "--ui-field-bg": "#2a2418",
  "--ui-error": "#e0705e",
  "--ui-tint": "rgba(236, 227, 208, 0.08)",
  "--editor-background": "#16120f",
  "--editor-active-line": "#1e1915",
  "--editor-caret": "#ece3d0",
  "--editor-gutter": "#5e5448",
  "--editor-comment": "#7d7466",
};

function applySettings(settings: Settings) {
  for (const [name, value] of Object.entries(cssVariables(settings))) {
    document.documentElement.style.setProperty(name, value);
  }
  if (settings.theme === "夜") {
    for (const [name, value] of Object.entries(SUMI)) {
      document.documentElement.style.setProperty(name, value);
    }
  }
  setVolume(settings.musicVolume / 100, settings.soundVolume / 100);
}

// 設定の文を読んで効かせる。間違いがあれば、前の設定のまま理由を出す。
function applySettingsText(text: string) {
  try {
    applySettings(readSettings(text));
    settingsText = text;
    settingsProblems.hidden = true;
    // 読めた設定だけを残す（はじめの設定と同じなら、残さない）。
    const next = text === SETTINGS_TEXT ? null : text;
    if (save.settings !== next) {
      save.settings = next;
      persist();
    }
  } catch (error) {
    settingsProblems.replaceChildren(
      ...problemsOf(error).map((each) => (each.at === null ? each.message : `${lineOf(text, each.at)}行目：${each.message}`)).map((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        return li;
      }),
    );
    settingsProblems.hidden = false;
  }
}
applySettingsText(settingsText);

let settingsTimer: number | undefined;
const settingsEditor = createCodeEditor(
  document.querySelector<HTMLElement>("#settings-code")!,
  () => {
    window.clearTimeout(settingsTimer);
    settingsTimer = window.setTimeout(function apply() {
      if (settingsEditor.composing()) {
        settingsTimer = window.setTimeout(apply, 300);
        return;
      }
      applySettingsText(settingsEditor.text());
    }, 300);
  },
  "設定",
);

function openSettings() {
  settingsOpen = true;
  settingsDialog.hidden = false;
  settingsEditor.load(settingsText);
}

function closeSettings() {
  // 打ちかけの書き換えも効かせてから閉じる。
  window.clearTimeout(settingsTimer);
  applySettingsText(settingsEditor.text());
  settingsOpen = false;
  settingsDialog.hidden = true;
  canvas.focus();
}

document.querySelector("#close-settings")!.addEventListener("click", closeSettings);
document.querySelector("#open-settings")!.addEventListener("click", openSettings);

// 設定の画面の「セーブ」「セーブを消す」。
const saveNote = document.querySelector<HTMLElement>("#save-note")!;
let noteTimer: number | undefined;
function note(text: string) {
  saveNote.textContent = text;
  window.clearTimeout(noteTimer);
  noteTimer = window.setTimeout(() => (saveNote.textContent = ""), 2500);
}

document.querySelector("#save-now")!.addEventListener("click", () => {
  window.clearTimeout(settingsTimer);
  applySettingsText(settingsEditor.text());
  note(persist() ? "セーブしました" : "セーブできませんでした（このブラウザでは残せません）");
});

// 全部ひらく：前のステージをクリアしていなくても、どのステージでも遊べるようにする（発表のときなど）。もう一度押すと戻す。
const unlockButton = document.querySelector<HTMLButtonElement>("#unlock-all")!;
function showUnlock() {
  unlockButton.textContent = save.unlockAll ? "順番にひらく" : "全部ひらく";
}
showUnlock();
unlockButton.addEventListener("click", () => {
  save.unlockAll = !save.unlockAll;
  persist();
  showUnlock();
  note(save.unlockAll ? "全部の部屋を遊べるようにしました" : "前の部屋をクリアするまで、選べないようにしました");
  if (mode === "メニュー") {
    openMenu();
  }
});

document.querySelector("#erase-save")!.addEventListener("click", () => {
  if (!window.confirm("クリアした記録・書き換えた文・設定を、全部消してはじめに戻しますか？（元に戻せません）")) {
    return;
  }
  if (storage) {
    clearSave(storage);
  }
  Object.assign(save, emptySave());
  clearedStages.clear();
  showUnlock();
  settingsEditor.load(SETTINGS_TEXT);
  applySettingsText(SETTINGS_TEXT);
  // 開いている画面も、はじめの形にする。
  if (mode === "ステージ") {
    openStage(stageIndex);
  } else {
    openMenu();
  }
  note("セーブを消しました");
});

// ---- ゲームの画面の幅 ----
// 高さは文で決めた高さのまま、見える横幅を窓に合わせて広げる（黒い余りを出さない）。世界より広くはしない。

// 描く紙（canvas）は、表示する大きさ × 画面の細かさ（devicePixelRatio）で用意する。
// ゲームの中の大きさ（縦 450）のまま描いて引き伸ばすと、ぼやけるため。描くときは、この倍率をかけて描く。
let drawScale = 1;

function fitScreen(state: GameState) {
  const box = canvas.parentElement!.getBoundingClientRect();
  const shownHeight = canvas.getBoundingClientRect().height || box.height;
  const height = state.screen.height;
  // ヒントが出ているときは、右にヒントの欄（いちばん狭くて 240）を空けておく。
  const hintRoom = document.querySelector<HTMLElement>("#hint-panel")?.hidden === false ? 240 : 0;
  const width = Math.max(1, Math.min(Math.round((height * Math.max(1, box.width - hintRoom)) / shownHeight), state.world.width));
  if (state.screen.width !== width) {
    state.screen = { width, height };
  }
  drawScale = Math.max(1, (shownHeight * (window.devicePixelRatio || 1)) / height);
  const pixelWidth = Math.round(width * drawScale);
  const pixelHeight = Math.round(height * drawScale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
}

// ---- 文からゲームを作る ----

let game: GameState | null = null;
// 今のゲームを作った文（間違いの行の番号を数えるため）。
let gameText = "";
let stageIndex = 0;
// クリアしたか（クリアのあとは、ゲームを進めたまま「つぎへ」を出す）。
let isCleared = false;
// はじめのクリックが済んだか（済むまでゲームを進めず、音も鳴らさない）。
let started = false;
// 今の画面。メニュー（タイトルとステージ選択。窓いっぱい）か、ステージ（上にゲーム、下に文）。
let mode: "メニュー" | "ステージ" = "メニュー";
// クリアしたステージの番号（0 から）。セーブには、ファイル名で残している。
const clearedStages = new Set<number>(STAGES.flatMap((stage, index) => (save.cleared.includes(stage.file) ? [index] : [])));

// 間違いを、下の問題の一覧と帯に出す。行を押すと、その行へ行く。読み取りの間違い（字下げ など）も、行の番号つきで出す。
// lead は、一覧の頭に出す説明（遊んでいる途中で止まったとき など）。
function showProblem(text: string, error: unknown, lead?: string) {
  problems.replaceChildren();
  if (lead) {
    problems.append(Object.assign(document.createElement("li"), { textContent: lead }));
  }
  const items = problemsOf(error);
  for (const item of items) {
    const li = document.createElement("li");
    li.textContent = item.message;
    if (item.at !== null) {
      const line = document.createElement("span");
      line.className = "line";
      line.textContent = `${lineOf(text, item.at)}行目`;
      li.append(line);
      li.addEventListener("click", () => editor.goTo(item.at!));
    }
    problems.append(li);
  }
  problems.hidden = false;
  statusProblems.textContent = `問題 ${items.length}`;
  statusProblems.classList.add("bad");
}

function clearProblems() {
  problems.hidden = true;
  problems.replaceChildren();
  statusProblems.textContent = "問題なし";
  statusProblems.classList.remove("bad");
}

// 人形の言葉を呼んだ文の位置（手順の1手目、2手目…の順）と、止まったことをもう知らせたか。
let stepCalls: { start: number; end: number }[] = [];
let stopReported = false;

// 人形が止まったら（壁にぶつかった、向けない向き）、どの文の手で止まったかを、ふつうの間違いと同じく下に出す。
// 部屋の文は、止まったら名前「止まった」を 真 にし、「止まったわけ」に理由、「済んだ」に何手目かを入れる。
function reportStop(state: GameState) {
  if (stopReported || state.variables.get("止まった") !== true) {
    return;
  }
  stopReported = true;
  const step = Number(state.variables.get("済んだ"));
  const reason = String(state.variables.get("止まったわけ") ?? "止まりました");
  // 仕分けの部屋は、どの手の文で止まったかを「止まった手」に入れる（0 なら、どの文でもない。わけに何本目かが書いてある）。
  const sorting = state.variables.has("止まった手");
  const at = stepCalls[(sorting ? Number(state.variables.get("止まった手")) : step) - 1];
  const message = sorting ? reason : `${step}手目で、${reason}`;
  showProblem(gameText, at ? new CheckError(message, at.start, at.end) : new Error(message));
}

// ★の目標と、今書き込んでいる行の数を、下の帯に出す（部屋の文の「# ★：8行以内」。ない部屋は出さない）。
function showStar(text: string) {
  const star = starLines(text);
  const count = writtenLines(text).count;
  statusStar.textContent = star === null ? "" : `★ ${star}行以内（今 ${count}行）`;
  statusStar.classList.toggle("got", save.stars.includes(STAGES[stageIndex].file));
}

// クリアしたとき：★の行の数以内なら★を取ったと残し、クリアの札に、取れたか・あと何行かを出す。
function judgeStar() {
  const star = starLines(gameText);
  const count = writtenLines(gameText).count;
  const got = star !== null && count <= star;
  const file = STAGES[stageIndex].file;
  if (got && !save.stars.includes(file)) {
    save.stars.push(file);
  }
  clearedStar.classList.toggle("got", got);
  clearedStar.textContent = star === null ? "" : got ? `★ ${count}行で 取った` : `★ は ${star}行以内（今 ${count}行。あと ${count - star}行）`;
  showStar(gameText);
}

// 文からゲームを作り直す。間違いがあれば、前のゲームを動かしたまま理由を出す。作れたら true。
function build(text: string): boolean {
  if (mode === "ステージ") {
    showStar(text);
  }
  try {
    const tokens = tokenize(text);
    const forbidden = forbiddenNames(text, tokens).map(
      (word) => new CheckError(`「${word.name}」は、からくりの仕組みが使う名前なので、変えられるところには書けません。`, word.start, word.end),
    );
    if (forbidden.length > 0) {
      throw forbidden.length === 1 ? forbidden[0] : new CheckErrors(forbidden);
    }
    // 書き込める行の数の縛り（部屋の文の「# 書き込める行の数：3」）。超えたら動かさない。
    const limit = lineLimit(text);
    const written = writtenLines(text);
    if (limit !== null && written.count > limit && written.at) {
      throw new CheckError(`人形に書き込めるのは ${limit} 行までです（今は ${written.count} 行）。同じ文が続くところを、まとめられないかな。`, written.at.start, written.at.end);
    }
    // 人形の言葉（歩く・向く など）を呼んだ文を、呼んだ順に覚える。手順の何手目が、どの文から来たかを探すため。
    const dollVerbs = dollVerbsOf(text);
    const calls: { start: number; end: number }[] = [];
    const next = createGame(check(parse(tokens, text)), { onCall: (verb, at) => dollVerbs.has(verb) && calls.push(at) });
    game = next;
    gameText = text;
    stepCalls = calls;
    stopReported = false;
    isCleared = false;
    cleared.hidden = true;
    clearProblems();
    stopAllSounds();
    if (started) {
      handleSounds(game.sounds.splice(0));
    }
    return true;
  } catch (error) {
    showProblem(text, error);
    return false;
  }
}

// 書き換えて少し止まったら始め直す。日本語の変換中は待つ。
let timer: number | undefined;
const editor = createCodeEditor(document.querySelector<HTMLElement>("#code")!, () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(function rebuild() {
    // 待っている間にメニューへ戻っていたら、何もしない（メニューのゲームを、ステージのゲームで上書きしないように）。
    if (mode !== "ステージ") {
      return;
    }
    if (editor.composing()) {
      timer = window.setTimeout(rebuild, 300);
      return;
    }
    build(editor.text());
    // 書き換えた文を残す（はじめの文に戻したなら、残していた文を消す）。
    rememberText(save, STAGES[stageIndex].file, STAGES[stageIndex].text, editor.text());
    persist();
  }, 300);
  tab.classList.toggle("changed", editor.text() !== STAGES[stageIndex].text);
});

// ステージを開く。セーブに書き換えた文があれば、その続きから。
function openStage(index: number) {
  if (index !== stageIndex || mode !== "ステージ") {
    hintsShown = 0;
    hintPanel.hidden = true;
  }
  stageIndex = index;
  const stage = STAGES[index];
  const text = stageText(save, stage.file, stage.text);
  fileName.textContent = stage.file;
  statusStage.textContent = `部屋 ${index + 1} / ${STAGES.length}：${stage.title}`;
  tab.classList.toggle("changed", text !== stage.text);
  nextButton.textContent = index + 1 < STAGES.length ? "つぎの部屋へ" : "メニューへ";
  mode = "ステージ";
  document.body.classList.remove("menu");
  window.clearTimeout(timer);
  editor.load(text);
  // まず、はじめの文（必ず動く）でゲームを作る。書き換えた文に間違いがあっても、前の画面（メニューなど）のゲームが残らないように。
  // そのあとで書き換えた文を読み、間違いがあれば下に出す（ゲームは、はじめの文のまま動く）。
  build(stage.text);
  if (text !== stage.text) {
    build(text);
  }
  // はじめてステージを開いたら、あそびかたを出す。お手本は、あそびかたを閉じたあと（見ていない部屋なら）。
  if (!save.tutorialSeen && !tutorialOpen) {
    openTutorial();
  } else {
    openLessonIfNew();
  }
  lessonButton.hidden = !LESSONS[stage.file];
}

// メニューを開く。ステージの名前と、クリアしたかの並びを、名前「ステージ名」「クリアした」に入れて渡す。
function openMenu() {
  // ステージから戻るときは、作り直しの予約を取り消す（メニューのゲームを上書きしないように）。書きかけの文は、セーブに残す。
  if (mode === "ステージ") {
    window.clearTimeout(timer);
    rememberText(save, STAGES[stageIndex].file, STAGES[stageIndex].text, editor.text());
    persist();
  }
  mode = "メニュー";
  document.body.classList.add("menu");
  build(MENU_TEXT);
  game?.variables.set(
    "ステージ名",
    STAGES.map((stage) => stage.title),
  );
  game?.variables.set(
    "クリアした",
    STAGES.map((_, index) => clearedStages.has(index)),
  );
  game?.variables.set(
    "星を取った",
    STAGES.map((stage) => save.stars.includes(stage.file)),
  );
  game?.variables.set(
    "遊べる",
    STAGES.map((_, index) => playable(index, clearedStages, save.unlockAll)),
  );
  // ステージ選択のページ。今まで遊んでいたステージのページから見せる（ひらけたページまで）。
  const opened = openedPages(clearedStages, save.unlockAll);
  game?.variables.set("ページ数", pageCount());
  game?.variables.set("ひらけたページ", opened);
  game?.variables.set("ページ", Math.min(Math.floor(stageIndex / PAGE_SIZE) + 1, opened));
}

// メニューの をこと の文が、名前「遊ぶ」「設定を開く」に入れたものを見て、ステージや設定を開く。
function watchMenu(state: GameState) {
  // 見えている横の長さを、名前「画面の幅」で渡す（真ん中にそろえる計算は、をこと の文の中でする）。
  state.variables.set("画面の幅", state.screen.width);
  const choice = state.variables.get("遊ぶ");
  if (choice !== null && choice !== undefined) {
    state.variables.set("遊ぶ", null);
    const index = chosenStage(choice, clearedStages, save.unlockAll);
    if (index !== null) {
      openStage(index);
      canvas.focus();
    }
  }
  if (state.variables.get("設定を開く") === true) {
    state.variables.set("設定を開く", false);
    openSettings();
  }
  if (state.variables.get("教科書を開く") === true) {
    state.variables.set("教科書を開く", false);
    openBook();
  }
  if (state.variables.get("言葉を開く") === true) {
    state.variables.set("言葉を開く", false);
    openWords();
  }
}

// ---- あそびかた（チュートリアル） ----
// はじめてステージを開いたときに出す（見たことはセーブに残す）。「？ あそびかた」で、いつでも見られる。

const tutorial = document.querySelector<HTMLElement>("#tutorial")!;
const tutorialPages = [...tutorial.querySelectorAll<HTMLElement>(".page")];
const tutorialPage = document.querySelector<HTMLElement>("#tutorial-page")!;
const tutorialBack = document.querySelector<HTMLButtonElement>("#tutorial-back")!;
const tutorialNext = document.querySelector<HTMLButtonElement>("#tutorial-next")!;
let tutorialAt = 0;
let tutorialOpen = false;

function showTutorialPage(at: number) {
  tutorialAt = at;
  tutorialPages.forEach((page, i) => (page.hidden = i !== at));
  tutorialPage.textContent = `${at + 1} / ${tutorialPages.length}`;
  tutorialBack.hidden = at === 0;
  tutorialNext.textContent = at + 1 < tutorialPages.length ? "つぎへ" : "はじめる";
}

function openTutorial() {
  tutorialOpen = true;
  tutorial.hidden = false;
  showTutorialPage(0);
  tutorialNext.focus();
}

function closeTutorial() {
  tutorialOpen = false;
  tutorial.hidden = true;
  if (!save.tutorialSeen) {
    save.tutorialSeen = true;
    persist();
  }
  canvas.focus();
  if (mode === "ステージ") {
    openLessonIfNew();
  }
}

tutorialBack.addEventListener("click", () => showTutorialPage(Math.max(0, tutorialAt - 1)));
tutorialNext.addEventListener("click", () => {
  if (tutorialAt + 1 < tutorialPages.length) {
    showTutorialPage(tutorialAt + 1);
  } else {
    closeTutorial();
  }
});
document.querySelector("#open-tutorial")!.addEventListener("click", openTutorial);

// ---- お手本（部屋の新しい言葉） ----
// 部屋の本番の前に、その部屋の新しい言葉を、カードの中の仮のステージで動かして見せる（lesson.ts）。
// 見た部屋はセーブに残し、次からは出さない。帯の「お手本」で、いつでも見返せる。

const lessonLayer = document.querySelector<HTMLElement>("#lesson")!;
const lessonTitle = document.querySelector<HTMLElement>("#lesson-title")!;
const lessonExplain = document.querySelector<HTMLElement>("#lesson-explain")!;
const lessonButton = document.querySelector<HTMLButtonElement>("#open-lesson")!;
const lessonPlayer = createLessonPlayer({
  canvas: document.querySelector<HTMLCanvasElement>("#lesson-stage")!,
  code: document.querySelector<HTMLElement>("#lesson-code")!,
  imageOf,
});

function openLesson() {
  const lesson = mode === "ステージ" ? LESSONS[STAGES[stageIndex].file] : undefined;
  if (!lesson) {
    return;
  }
  closeOverlay();
  overlayOpen = "お手本";
  lessonLayer.hidden = false;
  lessonTitle.textContent = lesson.title;
  lessonExplain.replaceChildren(...lesson.explain.map((line) => Object.assign(document.createElement("p"), { textContent: line })));
  lessonPlayer.open(lesson);
  showLessonPage(1);
  if (!save.lessonsSeen.includes(lesson.file)) {
    save.lessonsSeen.push(lesson.file);
    persist();
  }
}

function openLessonIfNew() {
  const file = STAGES[stageIndex].file;
  if (LESSONS[file] && !save.lessonsSeen.includes(file)) {
    openLesson();
  }
}

// カードの左は2ページ（1：説明、2：お手本の書き込み）。窓が小さくても入るように分けている。右の画面はどちらでも動く。
const lessonPrev = document.querySelector<HTMLButtonElement>("#lesson-prev")!;
const lessonNext = document.querySelector<HTMLButtonElement>("#lesson-next")!;

function showLessonPage(page: 1 | 2) {
  for (const each of lessonLayer.querySelectorAll<HTMLElement>(".lesson-page")) {
    each.hidden = each.dataset.page !== String(page);
  }
  document.querySelector("#lesson-page-no")!.textContent = `${page} / 2`;
  document.querySelector("#lesson-note")!.textContent =
    page === 1 ? "右の画面で、お手本が動いている。" : "光っている行が、今動いている文。";
  lessonPrev.hidden = page === 1;
  lessonNext.hidden = page === 2;
  (page === 1 ? lessonNext : document.querySelector<HTMLButtonElement>("#lesson-start")!).focus();
}

lessonPrev.addEventListener("click", () => showLessonPage(1));
lessonNext.addEventListener("click", () => showLessonPage(2));
lessonButton.addEventListener("click", openLesson);
document.querySelector("#lesson-again")!.addEventListener("click", () => lessonPlayer.replay());
document.querySelector("#lesson-start")!.addEventListener("click", () => closeOverlay());

// ---- 教科書と人形の言葉 ----
// どちらも窓の上に重ねて出し、開いている間はゲームを止める。Esc か「とじる」で閉じる。
// 教科書は をこと の教科書（book.ts）。人形の言葉は、部屋の文の「# 人形の言葉：」の行（words.ts）。

const book = document.querySelector<HTMLElement>("#book")!;
const bookToc = document.querySelector<HTMLElement>("#book-toc")!;
const bookBody = document.querySelector<HTMLElement>("#book-body")!;
const words = document.querySelector<HTMLElement>("#words")!;
const wordsTitle = document.querySelector<HTMLElement>("#words-title")!;
const wordsList = document.querySelector<HTMLElement>("#words-list")!;
let overlayOpen: "教科書" | "人形の言葉" | "お手本" | null = null;
// 最後に読んでいた章（開き直すと、そこから）。
let chapterAt: Chapter = CHAPTERS[0];

function showChapter(chapter: Chapter, anchor?: string) {
  chapterAt = chapter;
  bookBody.innerHTML = renderChapter(chapter);
  for (const item of bookToc.querySelectorAll<HTMLElement>("button")) {
    item.classList.toggle("current", item.dataset.file === chapter.file);
  }
  const target = anchor ? [...bookBody.querySelectorAll("h2, h3")].find((h) => h.textContent?.startsWith(anchor)) : null;
  if (target) {
    target.scrollIntoView();
  } else {
    bookBody.scrollTop = 0;
  }
}

bookToc.replaceChildren(
  ...CHAPTERS.map((chapter) => {
    const item = document.createElement("button");
    item.type = "button";
    item.dataset.file = chapter.file;
    item.textContent = chapter.title;
    item.addEventListener("click", () => showChapter(chapter));
    return item;
  }),
);

// 章の中のリンク：ほかの章なら、この中で開く。外のページなら、ふだんのブラウザで開く（アプリでは窓を作る係が受け持つ）。
bookBody.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (!link) {
    return;
  }
  event.preventDefault();
  const href = link.getAttribute("href") ?? "";
  const chapter = chapterOfLink(href);
  if (chapter) {
    showChapter(chapter, decodeURIComponent(href.split("#")[1] ?? "") || undefined);
  } else if (href.startsWith("http")) {
    window.open(href, "_blank");
  }
});

function openBook() {
  closeOverlay();
  overlayOpen = "教科書";
  book.hidden = false;
  showChapter(chapterAt);
}

// 人形の言葉の1行。使い方（色分け付き）と、何をする言葉か。
function wordRow(word: DollWord, showRoom: boolean): HTMLElement {
  const row = document.createElement("li");
  const usage = document.createElement("code");
  usage.innerHTML = coloredHtml(word.usage, word.context);
  const note = document.createElement("span");
  note.className = "note";
  note.textContent = word.note;
  row.append(usage, note);
  if (showRoom) {
    const room = document.createElement("span");
    room.className = "room";
    room.textContent = `部屋${word.room}から`;
    row.append(room);
  }
  return row;
}

// 部屋の中なら、その部屋で人形が分かる言葉。メニューなら、全部の部屋の言葉（はじめて出てくる部屋つき）。
function openWords() {
  closeOverlay();
  overlayOpen = "人形の言葉";
  words.hidden = false;
  const inRoom = mode === "ステージ";
  const list = inRoom ? wordsOf(STAGES[stageIndex].text, stageIndex + 1) : allWords(STAGES.map((stage) => stage.text));
  wordsTitle.textContent = inRoom ? `この部屋で 人形が分かる言葉` : "人形の言葉";
  wordsList.replaceChildren(...list.map((word) => wordRow(word, !inRoom)));
}

function closeOverlay() {
  if (!overlayOpen) {
    return;
  }
  overlayOpen = null;
  book.hidden = true;
  words.hidden = true;
  lessonLayer.hidden = true;
  lessonPlayer.close();
  canvas.focus();
}

document.querySelector("#open-book")!.addEventListener("click", openBook);
document.querySelector("#open-words")!.addEventListener("click", openWords);
document.querySelector("#close-book")!.addEventListener("click", closeOverlay);
document.querySelector("#close-words")!.addEventListener("click", closeOverlay);
document.querySelector("#words-to-book")!.addEventListener("click", () => {
  chapterAt = CHAPTERS.find((chapter) => chapter.file.startsWith("05_")) ?? chapterAt;
  openBook();
});
for (const layer of [book, words, lessonLayer]) {
  // 外側（暗いところ）を押しても閉じる。
  layer.addEventListener("click", (event) => {
    if (event.target === layer) {
      closeOverlay();
    }
  });
}

// ---- ヒント ----
// 「💡 ヒント」を押すたびに、そのステージのヒントを1つずつ増やして見せる（やさしい順）。ステージを開き直すと、はじめから。

const hintPanel = document.querySelector<HTMLElement>("#hint-panel")!;
const hintList = document.querySelector<HTMLOListElement>("#hint-list")!;
const hintMore = document.querySelector<HTMLButtonElement>("#hint-more")!;
let hintsShown = 0;

function showHints() {
  const hints = STAGES[stageIndex].hints;
  hintList.replaceChildren(
    ...hints.slice(0, hintsShown).map((hint) => {
      const li = document.createElement("li");
      li.textContent = hint;
      return li;
    }),
  );
  hintPanel.hidden = hintsShown === 0;
  hintMore.hidden = hintsShown >= hints.length;
}

function moreHint() {
  const hints = STAGES[stageIndex].hints;
  if (hints.length === 0) {
    hintList.replaceChildren(Object.assign(document.createElement("li"), { textContent: "この部屋には、ヒントがありません。" }));
    hintPanel.hidden = false;
    hintMore.hidden = true;
    return;
  }
  hintsShown = Math.min(hintsShown + 1, hints.length);
  showHints();
}

document.querySelector("#hint")!.addEventListener("click", moreHint);
hintMore.addEventListener("click", moreHint);
document.querySelector("#hint-close")!.addEventListener("click", () => {
  hintPanel.hidden = true;
});

// もとに戻す：書き換えた文を消して、はじめの文に戻す（残していた文も消す）。書き換えていたら、先に確かめる。
resetButton.addEventListener("click", () => {
  const stage = STAGES[stageIndex];
  if (editor.text() !== stage.text && !window.confirm("書き換えた文を消して、はじめの文に戻しますか？")) {
    return;
  }
  window.clearTimeout(timer);
  rememberText(save, stage.file, stage.text, stage.text);
  persist();
  openStage(stageIndex);
  canvas.focus();
});
nextButton.addEventListener("click", () => {
  if (stageIndex + 1 < STAGES.length) {
    openStage(stageIndex + 1);
  } else {
    openMenu();
  }
  canvas.focus();
});
menuButton.addEventListener("click", () => {
  openMenu();
  canvas.focus();
});

openMenu();

// ---- 入力 ----
// 下の文を打っているときのキーは、文が受け取る（ゲームには渡さない）。

const held = new Set<string>();
const pressedSinceStep = new Set<string>();
let clicks: Point[] = [];
let mouse: Point | undefined;
const MOUSE_KEY = "マウス";

// 画面の上の位置を、ゲームの中の位置（canvas の画素）にする。
// 画面の上の位置を、ゲームの中の位置にする（描く紙の画素ではなく、ゲームの中の大きさで数える）。
function pointOf(event: MouseEvent): Point {
  const rect = canvas.getBoundingClientRect();
  const screen = game?.screen ?? { width: canvas.width, height: canvas.height };
  return { x: ((event.clientX - rect.left) * screen.width) / rect.width, y: ((event.clientY - rect.top) * screen.height) / rect.height };
}
canvas.addEventListener("pointermove", (event) => {
  mouse = pointOf(event);
});
canvas.addEventListener("pointerdown", (event) => {
  const at = pointOf(event);
  mouse = at;
  clicks.push(at);
  held.add(MOUSE_KEY);
  pressedSinceStep.add(MOUSE_KEY);
});
window.addEventListener("pointerup", () => held.delete(MOUSE_KEY));
const typingInCode = (event: Event) => event.target instanceof Element && event.target.closest("#code, #settings") !== null;

window.addEventListener("keydown", (event) => {
  // 教科書・人形の言葉は、Esc で閉じる。開いている間は、キーをゲームに渡さない（教科書の中の上下キーでの送りは効く）。
  if (overlayOpen) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeOverlay();
    }
    return;
  }
  // あそびかたを出している間は、← → でめくる。エンターで次へ、Esc で閉じる。ゲームには渡さない。
  if (tutorialOpen) {
    if (event.key === "ArrowRight" || event.key === "Enter") {
      tutorialNext.click();
    } else if (event.key === "ArrowLeft") {
      showTutorialPage(Math.max(0, tutorialAt - 1));
    } else if (event.key === "Escape") {
      closeTutorial();
    }
    event.preventDefault();
    return;
  }
  // 下の文を打っている途中で Esc を押したら、ゲームの操作に戻る（上の画面をクリックしなくて済むように）。
  // 日本語の変換中の Esc は、変換を取り消すのに使うので、ここでは使わない。
  if (event.key === "Escape" && !event.isComposing && event.target instanceof Element && event.target.closest("#code")) {
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    canvas.focus();
    return;
  }
  // 設定の画面は、Esc で閉じる（変換中を除く）。
  if (event.key === "Escape" && !event.isComposing && settingsOpen) {
    event.preventDefault();
    closeSettings();
    return;
  }
  if (typingInCode(event)) {
    return;
  }
  const word = keyWordOf(event.key);
  if (word) {
    event.preventDefault();
    held.add(word);
    pressedSinceStep.add(word);
  }
});
window.addEventListener("keyup", (event) => {
  const word = keyWordOf(event.key);
  if (word) {
    held.delete(word);
  }
});
window.addEventListener("blur", () => held.clear());
// 文を打ち始めたら、押しっぱなしのキーを放したことにする。
document.querySelector("#code")!.addEventListener("focusin", () => held.clear());
// 上の帯とヒントのボタンは、押したらフォーカスを外して、ゲームの操作に戻す。
// フォーカスが残ると、次にスペースでジャンプしたときに、そのボタン（もとに戻す など）がもう一度押されてしまうため。
for (const bar of document.querySelectorAll("#tabs, #hint-panel, #cleared")) {
  bar.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (button && document.activeElement === button) {
      button.blur();
      canvas.focus();
    }
  });
}
// ---- ゲームと文の仕切り ----
// 仕切りをドラッグして、ゲームの高さ（＝文を書くところの高さ）を変える。決めた高さは、このブラウザに残す。
// ダブルクリックで、はじめの高さ（窓の高さの 55%）に戻す。

const GAME_HEIGHT_KEY = "karakoto:ゲームの高さ";
const splitter = document.querySelector<HTMLElement>("#splitter")!;

function setGameHeight(pixels: number | null) {
  if (pixels === null) {
    document.body.style.removeProperty("--game-height");
    storage?.removeItem(GAME_HEIGHT_KEY);
    return;
  }
  // ゲームは 160 より低くせず、文を書くところには 200 を残す。
  const clamped = Math.round(Math.max(160, Math.min(pixels, window.innerHeight - 200)));
  document.body.style.setProperty("--game-height", `${clamped}px`);
  storage?.setItem(GAME_HEIGHT_KEY, String(clamped));
}

const savedGameHeight = Number(storage?.getItem(GAME_HEIGHT_KEY));
if (savedGameHeight > 0) {
  setGameHeight(savedGameHeight);
}
splitter.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  splitter.setPointerCapture(event.pointerId);
  splitter.classList.add("dragging");
});
splitter.addEventListener("pointermove", (event) => {
  if (splitter.hasPointerCapture(event.pointerId)) {
    setGameHeight(event.clientY - canvas.getBoundingClientRect().top);
  }
});
for (const type of ["pointerup", "pointercancel"] as const) {
  splitter.addEventListener(type, () => splitter.classList.remove("dragging"));
}
splitter.addEventListener("dblclick", () => setGameHeight(null));

// ゲームの画面をクリックしたら、文から離れてゲームを操作する。
canvas.addEventListener("pointerdown", () => {
  (document.activeElement as HTMLElement | null)?.blur();
  canvas.focus();
});

// ---- 始める ----
// ブラウザは、クリックするまで音を鳴らさないので、はじめに一度クリックしてもらう（あとでタイトル画面にする）。

start.addEventListener("click", () => {
  started = true;
  start.hidden = true;
  canvas.focus();
  if (game) {
    handleSounds(game.sounds.splice(0));
  }
});

// ---- 時間に合わせて進めて描く ----

let stored = 0;
let last: number | null = null;

function frame(now: number) {
  if (last !== null) {
    stored += (now - last) / 1000;
  }
  last = now;
  // メニューは、はじめのクリックの前から進める（真ん中にそろえる文などを動かすため）。操作と音は、クリックしてから。
  if (game && (started || mode === "メニュー") && !settingsOpen && !tutorialOpen && !overlayOpen) {
    let steps = 0;
    while (stored >= STEP_SECONDS && steps < 5) {
      const input = started ? { keys: [...new Set([...held, ...pressedSinceStep])], clicks, mouse } : { keys: [] };
      pressedSinceStep.clear();
      clicks = [];
      try {
        step(game, input);
        if (started) {
          handleSounds(game.sounds.splice(0));
        }
      } catch (error) {
        // 遊んでいる途中の間違い（0 で割った、ねこが世界の外へ出て消えた など）。
        // 画面が止まったままにならないよう、同じ文ではじめからやり直して、理由を下に出す。
        // やり直してすぐ（1秒もたたずに）また間違えるときは、何度やっても同じなので、止めて知らせる。
        const text = gameText;
        stopAllSounds();
        const restarted = game.time >= 1;
        if (!restarted) {
          game = null;
        } else if (mode === "メニュー") {
          openMenu();
        } else {
          build(text);
        }
        // 大きすぎる数で、ねこなどが世界の外へ飛び出して消えたときは、何が起きたかを添える。
        const vanished = error instanceof Error && error.message.includes("今は画面にありません");
        showProblem(
          text,
          error,
          (restarted ? "遊んでいる途中で止まったので、はじめからやり直しました。" : "遊び始めてすぐ止まってしまいます。") +
            (vanished ? "ものが世界の外へ飛び出して、消えてしまったようです。数を小さくしてみよう。" : ""),
        );
        break;
      }
      if (mode === "メニュー") {
        watchMenu(game);
        if (mode !== "メニュー") {
          break;
        }
      } else if (!isCleared) {
        reportStop(game);
      }
      if (mode !== "メニュー" && !isCleared && game.variables.get("クリア") === true) {
        // 名前「クリア」が 真 になったら、クリア。
        isCleared = true;
        clearedStages.add(stageIndex);
        cleared.hidden = false;
        if (!save.cleared.includes(STAGES[stageIndex].file)) {
          save.cleared.push(STAGES[stageIndex].file);
        }
        judgeStar();
        persist();
      }
      stored -= STEP_SECONDS;
      steps += 1;
    }
    if (steps === 5) {
      stored = 0;
    }
  } else {
    stored = 0;
  }
  if (game) {
    fitScreen(game);
    ctx.setTransform(drawScale, 0, 0, drawScale, 0, 0);
    render(ctx, game, { selected: null, linked: [], selectedText: null, linkedTexts: [], editing: null, pointer: null }, false, imageOf);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
