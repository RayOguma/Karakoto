// ゲーム/ の をこと の文が、読めて動くか。部屋は、書き換える前はクリアできず、書き換えたらクリアできるか。
import { check, createGame, type GameState, parse, readSettings, step, tokenize } from "wokoto";
import { expect, test } from "vitest";
import { codeLineOf, dollVerbsOf, LESSONS } from "./lesson";
import { lineLimit, starLines, writtenLines } from "./regions";
import { SETTINGS_TEXT, STAGES } from "./stages";

const files = import.meta.glob<string>("../ゲーム/**/*.wokoto", { query: "?raw", import: "default", eager: true });
const menu = files["../ゲーム/画面/メニュー.wokoto"];

function gameOf(source: string): GameState {
  return createGame(check(parse(tokenize(source), source)));
}

// 設定の文はゲームではないので、下で別に確かめる。
for (const [path, source] of Object.entries(files).filter(([path]) => !path.endsWith("/設定.wokoto"))) {
  test(`読めて動く：${path.replace("../ゲーム/", "")}`, () => {
    const game = gameOf(source);
    for (let i = 0; i < 120; i++) {
      step(game, { keys: i % 30 === 0 ? ["スペース"] : [] });
    }
  });
}

// 人形は書き込んだ文のとおりにだけ動くので、キーは押さない。frames コマ（はじめは 30 秒ぶん）動かして、クリアしたかを返す。
// 動かし始めで をこと の間違いになる文（表にない見出しを読む など）は、からこと では下に間違いが出て動かないので、クリアできない。
function cleared(source: string, frames = 1800): boolean {
  let game: GameState;
  try {
    game = gameOf(source);
  } catch {
    return false;
  }
  for (let i = 0; i < frames; i++) {
    step(game, { keys: [] });
    if (game.variables.get("クリア") === true) return true;
  }
  return false;
}

// 部屋1 のはじめの書き込み（人形 が 歩く を2回）と、n 回にしたもの。
const TWO_STEPS = "人形 が 歩く。\n人形 が 歩く。\n";
const steps = (n: number) => "人形 が 歩く。\n".repeat(n);

// 部屋2・3 のはじめの書き込み（お手本入り。部屋2 は向きがまちがっている、部屋3 は回数が足りない）。
const ROOM2_START = steps(4) + "人形 が 下 を 向く。\n" + steps(3);
const ROOM3_START = "2回 繰り返す：\n\t人形 が 歩く。\n";

// 部屋4（仕分け）：はじめはどれも左へ運ぶ。答えは、赤なら左・そうでなければ右。
const ROOM4_START = "\t人形 が 左 に 運ぶ。\n";
const ROOM4_ANSWER = "\t反物の色 = 「赤」 なら、人形 が 左 に 運ぶ。\n\tそうでなければ、人形 が 右 に 運ぶ。\n";

// 部屋5（ぜんまい）：はじめは一を巻くところまで。続きは、二へ行って巻き、三へ行って巻く。
const ROOM5_START = "3回 繰り返す：\n\t人形 が 歩く。\n人形 が ぜんまい を 巻く。\n";
const turn = "人形 が ぜんまい を 巻く。\n";
const ROOM5_REST = "人形 が 上 を 向く。\n" + steps(2) + "人形 が 左 を 向く。\n" + steps(3) + turn + "人形 が 右 を 向く。\n" + steps(3) + turn;

// 部屋6（穴）：はじめは歩くだけ。答えは、目の前が穴なら跳ぶ。
const ROOM6_START = "13回 繰り返す：\n\t人形 が 歩く。\n";
const ROOM6_ANSWER = "13回 繰り返す：\n\t目の前 = 「穴」 なら、人形 が 跳ぶ。\n\tそうでなければ、人形 が 歩く。\n";

// 部屋7（重さで仕分け）：はじめはどれも軽い箱へ。答えは、なら・そうでなく 〜 なら・そうでなければ。
const ROOM7_START = "\t人形 が 軽い箱 に 運ぶ。\n";
const ROOM7_ANSWER =
  "\t米俵の重さ < 10 なら、人形 が 軽い箱 に 運ぶ。\n\tそうでなく 米俵の重さ < 20 なら、人形 が ふつうの箱 に 運ぶ。\n\tそうでなければ、人形 が 重い箱 に 運ぶ。\n";

// 部屋8（箱に詰める）：書き込めるところが2つ（繰り返しの前と中）。はじめは前が変数の案内のコメントだけで、中は詰めるだけ。
// 答えは、前で 入れた数 を 0 にし、中で 3 なら箱を替えて 0 に戻す。中だけ変えると名前がまだない間違いになるので、まとめて1つの書き換えにする。
const ROOM8_LOOP =
  "# ↓ ここから字下げした行が「繰り返しの中」。反物1本ごとに1回ずつ動く\n" +
  "並んだ反物 を 1つずつ 反物の色 に 入れて 繰り返す：\n\t# ▼ 変えられる②（繰り返しの中。反物1本ごとに動く）\n";
const room8 = (before: string, inside: string) =>
  "# ▼ 変えられる①（はじめに1回だけ動く。繰り返しの外）\n" + before + "# ▲ ここまで\n" + ROOM8_LOOP + inside;
// 繰り返しの前には、変数を作れることと教科書の場所を教えるコメントだけがある。
const ROOM8_GUIDE =
  "# ここには、変数を作る文を書ける（反物を詰める前に、1回だけ動く）。\n" +
  "# 例：入れた数 を 0 に する。（入れた数 という変数ができて、0 が入る）\n" +
  "# 変数のことは、教科書の「2-2 変数への代入」と「2-3 演算子」にある。\n";
const ROOM8_START = room8(ROOM8_GUIDE, "\t人形 が 反物 を 詰める。\n");
const ROOM8_ANSWER = room8(
  "入れた数 を 0 に する。\n",
  "\t入れた数 = 3 なら：\n\t\t人形 が 箱 を 替える。\n\t\t入れた数 を 0 に する。\n\t人形 が 反物 を 詰める。\n\t入れた数 を 入れた数 + 1 に する。\n",
);

// 部屋9（同じ形の柱）：はじめは1本目の柱をよけるところまで。答えは、よける8行を関数にまとめる。
const DODGE = ["上 を 向く", "歩く", "右 を 向く", "歩く", "歩く", "下 を 向く", "歩く", "右 を 向く"].map((act) => `人形 が ${act}。\n`).join("");
const ROOM9_START = "人形 が 歩く。\n" + DODGE;
const ROOM9_ANSWER =
  "柱をよける とは：\n" +
  DODGE.replace(/^/gm, "\t").replace(/\t$/, "") +
  "人形 が 歩く。\n柱をよける。\n2回 繰り返す：\n\t人形 が 歩く。\n柱をよける。\n3回 繰り返す：\n\t人形 が 歩く。\n柱をよける。\n人形 が 歩く。\n";
// 関数を使わずに、3本とも書いた形（31行。動くが、20行に入らない）。
const ROOM9_FLAT = ROOM9_START + steps(2) + DODGE + steps(3) + DODGE + steps(1);

// 部屋10（からくり迷路）：はじめは案内のコメントだけ。答えは右手法。
const ROOM10_START = "# 使える言葉：";
const ROOM10_ANSWER_CODE =
  "着いた まで 繰り返す：\n\t人形 が 右 に 曲がる。\n\t目の前 が 「壁」 の 間 繰り返す：\n\t\t人形 が 左 に 曲がる。\n\t人形 が 歩く。\n";
// 案内のコメントの行の終わりのあとに答えを足すため、コメントの続きを読み飛ばす形にする。
const ROOM10_ANSWER = "（答えは下）\n" + ROOM10_ANSWER_CODE + "# ";
const room10 = () => STAGES.find((stage) => stage.file === "10_からくり迷路.wokoto")!.text;
const MAZE_FRAMES = 4000;

// 部屋11〜15（言語に慣れるための部屋。2026-11-30）。
const UNTIL_WALL = "目の前 が 「壁」 でない の 間 繰り返す：\n\t人形 が 歩く。\n";
const ROOM11_START = "4回 繰り返す：\n\t人形 が 歩く。\n人形 が 右 に 曲がる。\n2回 繰り返す：\n\t人形 が 歩く。\n";
const ROOM11_ANSWER = UNTIL_WALL + "人形 が 右 に 曲がる。\n" + UNTIL_WALL;
const ROOM12_START = "\t人形 が 偶数の箱 に 運ぶ。\n";
const ROOM12_ANSWER = "\t米俵の番号 % 2 = 0 なら、人形 が 偶数の箱 に 運ぶ。\n\tそうでなければ、人形 が 奇数の箱 に 運ぶ。\n";
const ROOM13_START = "\t反物の色 = 「赤」 なら、人形 が 左 に 運ぶ。\n";
const ROOM13_ANSWER = "\t反物の色 = 「赤」 または 反物の色 = 「藍」 なら、人形 が 左 に 運ぶ。\n";
const ROOM14_START = "6回 繰り返す：\n\t人形 が 歩く。\n人形 が 右 に 曲がる。\n2回 繰り返す：\n\t人形 が 歩く。\n";
const ROOM14_ANSWER =
  "距離 だけ まっすぐ行く とは：\n\t距離 回 繰り返す：\n\t\t人形 が 歩く。\n" +
  [
    "6 だけ まっすぐ行く。",
    "人形 が 右 に 曲がる。",
    "2 だけ まっすぐ行く。",
    "人形 が 左 に 曲がる。",
    "3 だけ まっすぐ行く。",
    "人形 が 左 に 曲がる。",
    "2 だけ まっすぐ行く。",
    "人形 が 右 に 曲がる。",
    "2 だけ まっすぐ行く。",
    "人形 が 右 に 曲がる。",
    "4 だけ まっすぐ行く。",
    "人形 が 右 に 曲がる。",
    "3 だけ まっすぐ行く。",
  ]
    .map((line) => line + "\n")
    .join("");
// 関数を使わずに、繰り返しで書いた形（20行。動くが、16行に入らない）。
const ROOM14_LOOPS = [6, 2, 3, 2, 2, 4, 3]
  .map((n, i) => `${n}回 繰り返す：\n\t人形 が 歩く。\n` + (i < 6 ? `人形 が ${["右", "左", "左", "右", "右", "右"][i]} に 曲がる。\n` : ""))
  .join("");
const ROOM15_START = "人形 が 巻物 の 1番目 を 向く。\n人形 が 歩く。\n";
const ROOM15_ANSWER = "巻物 を 1つずつ 方角 に 入れて 繰り返す：\n\t人形 が 方角 を 向く。\n\t人形 が 歩く。\n";
// 部屋16〜18（列の部屋。米俵1つごとに書き込みが動く）。
const ROOM16_START = "\t人形 が 「貫」 を 札 に 書き入れる。\n";
const ROOM16_ANSWER = "\t人形 が 米俵の重さ + 「貫」 を 札 に 書き入れる。\n";
const ROOM17_START = "\t人形 が 米俵 を 積む。\n";
const ROOM17_ANSWER = "\t米俵の重さ >= 20 なら：\n\t\t人形 が 米俵 を 積む。\n\t\t繰り返し を 抜ける。\n";
const ROOM18_START = ROOM16_ANSWER + ROOM17_START;
const ROOM18_ANSWER = "\t傷物 = 真 なら、次の回 へ 進む。\n" + ROOM18_START;
// 部屋19〜21（書き込めるところが、はじめ・米俵ごと・最後の3つある部屋もある）。
const ROOM19_START = "\t傷物 = 真 なら、次の回 へ 進む。\n";
const ROOM19_ANSWER = ROOM19_START + "\t帳面 に 米俵の重さ を 入れる。\n";
const ROOM20_START = "\t米俵の重さ >= 20 なら、人形 が 米俵 を 積む。\n";
const ROOM20_ANSWER = "\t米俵の重さ = 重さの一覧 の 最大 なら、人形 が 米俵 を 積む。\n";
const ROOM21_START = "人形 が 重さの一覧 を 渡す。\n";
const ROOM21_ANSWER = "選んだ重さ は 重さの一覧 の うち、それ >= 10 の もの。\n選んだ重さ を 小さい順 に 並べ替える。\n人形 が 選んだ重さ を 渡す。\n";
// 変えられるところが2つ以上ある部屋の、繰り返しの前（①）の印。
const BEFORE_MARK = "# ▼ 変えられる①（はじめに1回だけ動く。繰り返しの外）\n";
// 中身が空の変えられるところには、打つための空の行が1つある
const ROOM22_START = BEFORE_MARK + "\n# ▲ ここまで\n";
const ROOM22_BEFORE = BEFORE_MARK + "早見表 の 「山村」 を 「五の蔵」 に する。\n早見表 の 「川村」 を 「六の蔵」 に する。\n# ▲ ここまで\n";
const ROOM22_INSIDE = "\t米俵の産地 = 「東村」 なら、人形 が 「一の蔵」 を 札 に 書き入れる。\n";
const ROOM23_START = "人形 が 暗号 の 1文字目 を 向く。\n人形 が 歩く。\n";
const ROOM23_ANSWER =
  "(暗号 を 「、」 で 区切る) を 1つずつ 一枚 に 入れて 繰り返す：\n\t人形 が 一枚 の 1文字目 を 向く。\n\t(一枚 の 2文字目 を 数 に 変える) 回 繰り返す：\n\t\t人形 が 歩く。\n";
const ROOM24_START = "\t「中」 を 返す。\n";
const ROOM24_ANSWER = "\t重さ < 10 なら、「軽」 を 返す。\n\t重さ < 20 なら、「中」 を 返す。\n\t「重」 を 返す。\n";
const ROOM25_START = "\t人形 が 米俵 を 積む。\n";
const ROOM25_ANSWER =
  "\t試す：\n\t\t(米俵の字 を 数 に 変える) >= 20 なら、人形 が 米俵 を 積む。\n\tうまくいかなかったら：\n\t\t人形 が 「量り直し」 を 札 に 書き入れる。\n";
const ROOM26_START = "人形 が 道のり の 1番目 の 「向き」 を 向く。\n人形 が 歩く。\n";
const ROOM26_ANSWER = "道のり を 1つずつ 区間 に 入れて 繰り返す：\n\t人形 が 区間 の 「向き」 を 向く。\n\t(区間 の 「歩数」) 回 繰り返す：\n\t\t人形 が 歩く。\n";
const ROOM27_BEFORE = BEFORE_MARK + "\n# ▲ ここまで\n";
const ROOM27_INSIDE = "\t人形 が この箱 の 「米」 + 「俵」 を 札 に 書き入れる。\n";
const ROOM27_COUNT =
  "入れ物 から 米を数える とは：\n\t米の数 を 入れ物 の 「米」 に する。\n\t入れ物 の 「中の箱」 を 1つずつ 小箱 に 入れて 繰り返す：\n\t\t米の数 を 米の数 + (小箱 から 米を数える) に する。\n\t米の数 を 返す。\n";
const ROOM30_START = "人形 が 暗号 の 1文字目 を 向く。\n人形 が 歩く。\n";
const ROOM30_ANSWER =
  "(暗号 を 「、」 で 区切る) を 1つずつ 一枚 に 入れて 繰り返す：\n\t人形 が 一枚 の 1文字目 を 向く。\n\t試す：\n\t\t(一枚 の 2文字目 を 数 に 変える) 回 繰り返す：\n\t\t\t人形 が 歩く。\n\tうまくいかなかったら：\n\t\t目の前 が 「壁」 でない の 間 繰り返す：\n\t\t\t人形 が 歩く。\n";
const ROOM28_START = "\t人形 が 早見表 の (米俵の産地) を 札 に 書き入れる。\n";
const ROOM28_ANSWER =
  "\t傷物 なら、人形 が 「傷」 を 札 に 書き入れる。\n\tそうでなく 米俵の重さ >= 20 なら、人形 が 米俵 を 積む。\n\tそうでなければ、人形 が 早見表 の (米俵の産地) を 札 に 書き入れる。\n";
const ROOM29_START = "# ここに、人形への書き込みを一から書く。\n";
const ROOM29_ANSWER =
  "向きたち は 「右」 と 「下」 と 「左」 と 「上」。\n向き番号 を 1 に する。\n着いた まで 繰り返す：\n\t向き番号 を 向き番号 % 4 + 1 に する。\n\t人形 が 向きたち の 向き番号 番目 を 向く。\n\t目の前 が 「壁」 の 間 繰り返す：\n\t\t向き番号 を (向き番号 + 2) % 4 + 1 に する。\n\t\t人形 が 向きたち の 向き番号 番目 を 向く。\n\t人形 が 歩く。\n";
const stageText = (file: string) => STAGES.find((stage) => stage.file === file)!.text;

// 部屋ごとの、答えの一例（書き換える前と後の組を、いくつか）。
const answers: Record<string, { changes: [string, string][]; timeout?: number }> = {
  "01_一歩ずつ.wokoto": { changes: [[TWO_STEPS, steps(6)]] },
  // 4歩で角に着いたら、上を向いてから3歩。
  "02_曲がり角.wokoto": { changes: [["人形 が 下 を 向く。", "人形 が 上 を 向く。"]] },
  // 赤なら左、そうでなければ右。
  "04_色の仕分け.wokoto": { changes: [[ROOM4_START, ROOM4_ANSWER]] },
  // 一を巻いたら、三の上を通って二へ、それから三へ。
  "05_ぜんまいの順番.wokoto": { changes: [[ROOM5_START, ROOM5_START + ROOM5_REST]] },
  // 目の前が穴なら跳ぶ、そうでなければ歩く。
  "06_変わる床.wokoto": { changes: [[ROOM6_START, ROOM6_ANSWER]] },
  // 軽ければ軽い箱、そうでなく 20 より軽ければふつうの箱、そうでなければ重い箱。
  "07_重さで三つに.wokoto": { changes: [[ROOM7_START, ROOM7_ANSWER]] },
  // はじめに 入れた数 を 0 にし、3本入ったら箱を替えて 0 に戻す。
  "08_数えて詰める.wokoto": { changes: [[ROOM8_START, ROOM8_ANSWER]] },
  // 繰り返しの回数を 12 に。
  "03_長い廊下.wokoto": { changes: [[ROOM3_START, ROOM3_START.replace("2回", "12回")]] },
  // よける8行を「柱をよける」にまとめ、柱の間を歩く。
  "09_同じ形の柱.wokoto": { changes: [[ROOM9_START, ROOM9_ANSWER]] },
  // 壁まで歩いて、右に曲がって、また壁まで。
  "11_曲がった廊下.wokoto": { changes: [[ROOM11_START, ROOM11_ANSWER]] },
  // 番号を 2 で割った余りが 0 なら偶数の箱、そうでなければ奇数の箱。
  "12_偶数と奇数.wokoto": { changes: [[ROOM12_START, ROOM12_ANSWER]] },
  // 赤 または 藍 なら左。
  "13_染めた反物.wokoto": { changes: [[ROOM13_START, ROOM13_ANSWER]] },
  // 長さを渡す関数を作って、まっすぐ と 曲がる を交互に。
  "14_長さを渡す.wokoto": { changes: [[ROOM14_START, ROOM14_ANSWER]] },
  // 巻物の中身を1つずつ向いて、1歩ずつ。
  "15_巻物の道順.wokoto": { changes: [[ROOM15_START, ROOM15_ANSWER]] },
  // 重さに「貫」をつなげて書き入れる。
  "16_札を書く.wokoto": { changes: [[ROOM16_START, ROOM16_ANSWER]] },
  // 重ければ積んで、繰り返しを抜ける。
  "17_見つけたら止まる.wokoto": { changes: [[ROOM17_START, ROOM17_ANSWER]] },
  // 傷物なら次の回へ。
  "18_傷物は飛ばす.wokoto": { changes: [[ROOM18_START, ROOM18_ANSWER]] },
  // 傷物でなければ、帳面に重さを書き足す。
  "19_帳面に付ける.wokoto": { changes: [[ROOM19_START, ROOM19_ANSWER]] },
  // いちばん重い（重さの一覧の最大）なら積む。
  "20_いちばん重い.wokoto": { changes: [[ROOM20_START, ROOM20_ANSWER]] },
  // 10 から上だけにして、軽い順に並べて渡す。
  "21_軽い順の一覧.wokoto": { changes: [[ROOM21_START, ROOM21_ANSWER]] },
  // 早見表に 山村・川村 を書き足し、今の米俵の村で引く。
  "22_村の早見表.wokoto": { changes: [[ROOM22_START, ROOM22_BEFORE], [ROOM22_INSIDE, "\t人形 が 早見表 の (米俵の産地) を 札 に 書き入れる。\n"]] },
  // 暗号を「、」で区切り、1枚ずつ向いて、2文字目の数だけ歩く。
  "23_札の暗号.wokoto": { changes: [[ROOM23_START, ROOM23_ANSWER]] },
  // 重さで「軽」「中」「重」を返す。
  "24_見分ける関数.wokoto": { changes: [[ROOM24_START, ROOM24_ANSWER]] },
  // 数に変えて 20 からなら積む。変えられなければ（？？）量り直しの札。
  "25_読めない札.wokoto": { changes: [[ROOM25_START, ROOM25_ANSWER]] },
  // 道のりの表を1つずつ、向いて歩数だけ歩く。
  "26_二段の巻物.wokoto": { changes: [[ROOM26_START, ROOM26_ANSWER]] },
  // 中の箱まで数える関数（再帰）を作り、札に書き入れる。
  "27_箱の中の箱.wokoto": {
    changes: [
      [ROOM27_BEFORE, ROOM27_BEFORE.replace("# ▲ ここまで", ROOM27_COUNT + "# ▲ ここまで")],
      [ROOM27_INSIDE, "\t人形 が (この箱 から 米を数える) + 「俵」 を 札 に 書き入れる。\n"],
    ],
  },
  // 読める数はその数だけ、読めない（？）ときは壁まで歩く。
  "30_最後の蔵.wokoto": { changes: [[ROOM30_START, ROOM30_ANSWER]] },
  // 傷物 → 重い → ほか の順に調べる。
  "28_大仕分け.wokoto": { changes: [[ROOM28_START, ROOM28_ANSWER]] },
  // 向きの一覧と番号で、右手法。
  "29_見えない迷路.wokoto": { changes: [[ROOM29_START, ROOM29_ANSWER]] },
  // 右手法：右に曲がってみて、壁なら左へ回り、1歩歩く。着くまで。
  "10_からくり迷路.wokoto": { changes: [[ROOM10_START, ROOM10_START + ROOM10_ANSWER]], timeout: 60000 },
};

const apply = (text: string, changes: [string, string][]) => changes.reduce((done, [before, after]) => done.replace(before, after), text);

for (const stage of STAGES) {
  test(`書き換えたらクリアできる：${stage.file}`, () => {
    const answer = answers[stage.file];
    expect(answer, "答えの一例を answers に書く").toBeDefined();
    for (const [before] of answer.changes) {
      expect(stage.text).toContain(before);
    }
    expect(cleared(stage.text), "書き換える前").toBe(false);
    expect(cleared(apply(stage.text, answer.changes)), "全部書き換えた").toBe(true);
    if (answer.changes.length >= 2) {
      answer.changes.forEach((_, skip) => {
        const partial = answer.changes.filter((__, i) => i !== skip);
        expect(cleared(apply(stage.text, partial)), `${skip + 1}つ目を書き換えないと`).toBe(false);
      });
    }
  }, answers[stage.file]?.timeout ?? 20000);
}

// ★の答えの一例（★の行の数以内で、クリアできる書き方）。answers の答えがもう★の行の数以内なら、書かなくてよい。
const indent = (text: string) => text.replace(/^(?=.)/gm, "\t");
const starAnswers: Record<string, [string, string][]> = {
  // 繰り返し（部屋3）で、6歩を2行に。
  "01_一歩ずつ.wokoto": [[TWO_STEPS, "6回 繰り返す：\n\t人形 が 歩く。\n"]],
  "02_曲がり角.wokoto": [[ROOM2_START, "4回 繰り返す：\n\t人形 が 歩く。\n人形 が 上 を 向く。\n3回 繰り返す：\n\t人形 が 歩く。\n"]],
  // 「3歩歩いて巻く」を関数（部屋9）に。
  "05_ぜんまいの順番.wokoto": [
    [
      ROOM5_START,
      "巻きに行く とは：\n\t3回 繰り返す：\n\t\t人形 が 歩く。\n\t人形 が ぜんまい を 巻く。\n" +
        "巻きに行く。\n人形 が 上 を 向く。\n2回 繰り返す：\n\t人形 が 歩く。\n人形 が 左 を 向く。\n巻きに行く。\n人形 が 右 を 向く。\n巻きに行く。\n",
    ],
  ],
  // 先に数えて、4本目・7本目…（3 で割った余りが 1）の前に箱を替える。
  "08_数えて詰める.wokoto": [
    [
      ROOM8_START,
      room8("入れた数 を 0 に する。\n", "\t入れた数 を 入れた数 + 1 に する。\n\t入れた数 % 3 = 1 かつ 入れた数 > 1 なら、人形 が 箱 を 替える。\n\t人形 が 反物 を 詰める。\n"),
    ],
  ],
  // 柱の前の歩く数を引数（部屋14）で渡す。
  "09_同じ形の柱.wokoto": [
    [ROOM9_START, "距離 だけ 歩いてよける とは：\n\t距離 回 繰り返す：\n\t\t人形 が 歩く。\n" + indent(DODGE) + "1 だけ 歩いてよける。\n2 だけ 歩いてよける。\n3 だけ 歩いてよける。\n人形 が 歩く。\n"],
  ],
  // 壁まで歩いて右に曲がる、を2回。
  "11_曲がった廊下.wokoto": [[ROOM11_START, "2回 繰り返す：\n" + indent(UNTIL_WALL) + "\t人形 が 右 に 曲がる。\n"]],
  // 次の回へ飛ばさずに、傷物でないときだけ書き足す（3行）。
  "19_帳面に付ける.wokoto": [[ROOM19_START, "\t傷物 = 偽 なら、帳面 に 米俵の重さ を 入れる。\n"]],
  // 数を読まずに、どの札も壁まで歩く（曲がり角の先は必ず壁）。
  "30_最後の蔵.wokoto": [[ROOM30_START, "(暗号 を 「、」 で 区切る) を 1つずつ 一枚 に 入れて 繰り返す：\n\t人形 が 一枚 の 1文字目 を 向く。\n\t目の前 が 「壁」 でない の 間 繰り返す：\n\t\t人形 が 歩く。\n"]],
  // 歩く長さと曲がる向きの、2つを渡す関数。
  "14_長さを渡す.wokoto": [
    [
      ROOM14_START,
      "距離 だけ 向き先 に 進んで曲がる とは：\n\t距離 回 繰り返す：\n\t\t人形 が 歩く。\n\t人形 が 向き先 に 曲がる。\n" +
        [6, 2, 3, 2, 2, 4, 3].map((n, i) => `${n} だけ ${["右", "左", "左", "右", "右", "右", "右"][i]} に 進んで曲がる。\n`).join(""),
    ],
  ],
};

for (const stage of STAGES) {
  test(`★の行の数以内でクリアできる：${stage.file}`, () => {
    const star = starLines(stage.text);
    expect(star, "部屋の文に「# ★：〇行以内」を書く").not.toBeNull();
    const changes = starAnswers[stage.file] ?? answers[stage.file].changes;
    for (const [before] of changes) {
      expect(stage.text).toContain(before);
    }
    const text = apply(stage.text, changes);
    expect(writtenLines(text).count).toBeLessThanOrEqual(star!);
    expect(cleared(text, stage.file.startsWith("10_") ? MAZE_FRAMES : 1800)).toBe(true);
  }, answers[stage.file]?.timeout ?? 20000);
}

// 止まるまで（30 秒ぶん）動かして、止まったわけを返す。止まらなければ null。
function stopReason(source: string): string | null {
  const game = gameOf(source);
  for (let i = 0; i < 1800; i++) {
    step(game, { keys: [] });
    if (game.variables.get("止まった") === true) return String(game.variables.get("止まったわけ"));
  }
  return null;
}

test("部屋16：札の言葉がちがうと、書くべき言葉を教えて止まる", () => {
  expect(stopReason(stageText("16_札を書く.wokoto"))).toMatch(/^1つ目の米俵の札には『\d+貫』と書き入れます（『貫』と書き入れました）。$/);
  // 繰り返しを抜けて、残りの米俵に札がない。
  const left = stageText("16_札を書く.wokoto").replace(ROOM16_START, ROOM16_ANSWER + "\t繰り返し を 抜ける。\n");
  expect(stopReason(left)).toBe("2つ目から先の米俵に、札がありません。");
});

test("部屋17：見つけるたびに積むと、2つ目の重い米俵で止まる", () => {
  const every = stageText("17_見つけたら止まる.wokoto").replace(ROOM17_START, "\t米俵の重さ >= 20 なら、人形 が 米俵 を 積む。\n");
  expect(stopReason(every)).toMatch(/^荷車に積むのは、最初に見つけた重い米俵1つだけです/);
});

test("部屋29：向きの番号（数）を向かせると、向けないことを教えて止まる", () => {
  const number = stageText("29_見えない迷路.wokoto").replace(ROOM29_START, ROOM29_ANSWER.replace("人形 が 向きたち の 向き番号 番目 を 向く。\n", "人形 が 向き番号 を 向く。\n"));
  expect(stopReason(number)).toBe("人形が向けるのは、右・左・上・下 だけです（2 は向けません）。");
});

test("部屋30：数を向かせると、向けないことを教えて止まる", () => {
  const number = stageText("30_最後の蔵.wokoto").replace(ROOM30_START, "人形 が 3 を 向く。\n人形 が 歩く。\n");
  expect(stopReason(number)).toBe("人形が向けるのは、右・左・上・下 だけです（3 は向けません）。");
});

test("部屋19：帳面が空のまま渡すと、答えの一覧を教えて止まる", () => {
  expect(stopReason(stageText("19_帳面に付ける.wokoto"))).toMatch(/^渡した一覧は『』です。傷のない米俵の重さを、左から順に並べると『[\d、]+』です。$/);
});

test("部屋20：20 からを全部積むと、いちばん重い米俵でないところで止まる", () => {
  expect(stopReason(stageText("20_いちばん重い.wokoto"))).toMatch(/いちばん重い米俵/);
});

test("部屋21：10 より軽い重さも入れて渡すと止まる", () => {
  const sorted = stageText("21_軽い順の一覧.wokoto").replace(ROOM21_START, "重さの一覧 を 小さい順 に 並べ替える。\n" + ROOM21_START);
  expect(stopReason(sorted)).toMatch(/^渡した一覧は『.+』です。10以上の重さを、軽い順に並べると『.+』です。$/);
});

test("部屋24：いつも「中」を返すと、ちがう等級の米俵で、返した値と正しい値を教えて止まる", () => {
  expect(stopReason(stageText("24_見分ける関数.wokoto"))).toMatch(/^\d+つ目の米俵（重さ \d+）を、『見分ける』は『中』と返しました。『[軽重]』を返すようにしよう。$/);
});

test("部屋25：試さずに数に変えると、読めない札で をこと の間違いになる（動かない）", () => {
  const bare = stageText("25_読めない札.wokoto").replace(ROOM25_START, "\t(米俵の字 を 数 に 変える) >= 20 なら、人形 が 米俵 を 積む。\n");
  expect(() => gameOf(bare)).toThrow(/数に変えられません/);
});

test("部屋28：重さを先に調べると、傷物で重い米俵を積もうとして止まる", () => {
  const heavyFirst = stageText("28_大仕分け.wokoto").replace(
    ROOM28_START,
    "\t米俵の重さ >= 20 なら、人形 が 米俵 を 積む。\n\tそうでなく 傷物 なら、人形 が 「傷」 を 札 に 書き入れる。\n\tそうでなければ、人形 が 早見表 の (米俵の産地) を 札 に 書き入れる。\n",
  );
  expect(stopReason(heavyFirst)).toMatch(/^\d+つ目の米俵は傷物なので、積みません。『傷』の札を書き入れよう。$/);
});

test("部屋18：傷物を飛ばさないと、傷物で止まる", () => {
  expect(stopReason(stageText("18_傷物は飛ばす.wokoto"))).toMatch(/つ目の米俵は傷物なので、札を書き入れません。$/);
});

// お手本（ゲーム/見本/）は、遊ぶ人が見るだけなので、止まらずにクリアまで動く。迷路の見本は地図のまま（右に曲がるだけの道）。
for (const [path, source] of Object.entries(files).filter(([path]) => path.includes("/見本/"))) {
  test(`お手本はクリアまで動く：${path.replace("../ゲーム/見本/", "")}`, () => {
    expect(stopReason(source)).toBeNull();
    expect(cleared(source, 3600)).toBe(true);
  }, 30000);
}

test("部屋2：角で曲がらずに歩きすぎると壁にぶつかって止まり、そこから先の手順は動かない", () => {
  const game = gameOf(STAGES[1].text.replace(ROOM2_START, steps(8)));
  for (let i = 0; i < 1800; i++) step(game, { keys: [] });
  expect(game.variables.get("止まった")).toBe(true);
  // 人形は、角（6列目）で止まる。8手のうち、5手目（壁にぶつかった手）までで止まる。
  expect(game.variables.get("人形の列")).toBe(6);
  expect(game.variables.get("済んだ")).toBe(5);
});

test("部屋1：米俵を拾ってクリアしたら、残りの手は動かさない（歩きすぎても壁にぶつからない）", () => {
  const game = gameOf(STAGES[0].text.replace(TWO_STEPS, steps(12)));
  for (let i = 0; i < 1800; i++) step(game, { keys: [] });
  expect(game.variables.get("クリア")).toBe(true);
  expect(game.variables.get("止まった")).toBe(false);
  expect(game.variables.get("済んだ")).toBe(6);
});

test("メニュー：はじめるを押すと「遊ぶ」が 0（つづき）に、ステージの札を押すとその番号になる", () => {
  const game = gameOf(menu);
  game.variables.set("ステージ名", ["ジャンプ", "向き", "速さ"]);
  game.variables.set("クリアした", [true, false, false]);
  game.variables.set("遊べる", [true, true, false]);
  step(game, { keys: [] });
  // 画面の幅 800 なので真ん中は 400。はじめボタン は 横 300 縦 190（下から）、幅 200 高さ 40。クリックの位置は上から数える。
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 190 - 20 }] });
  expect(game.variables.get("遊ぶ")).toBe(0);
  game.variables.set("遊ぶ", null);
  // えらぶボタン（縦 140、高さ 40）を押して、ステージ選択へ。
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 140 - 20 }] });
  step(game, { keys: [] });
  // 札は 横 (400 - 256 + 列 * 108) 縦 294、大きさ 80。クリアした1枚目にだけ、右上の角に肉球が付く。2枚目を押す。
  const cards = game.things.filter((thing) => thing.kinds.includes("札"));
  expect(cards).toHaveLength(3);
  const paws = game.things.filter((thing) => thing.kinds.includes("肉球"));
  expect(paws).toHaveLength(1);
  expect(paws[0].x).toBe(cards[0].x + 60);
  step(game, { keys: [], clicks: [{ x: 144 + 108 + 40, y: 450 - 294 - 40 }] });
  expect(game.variables.get("遊ぶ")).toBe(2);
});

test("メニュー：★を取った部屋の札には、左上に金の★が出る", () => {
  const game = gameOf(menu);
  game.variables.set("ステージ名", ["ジャンプ", "向き", "速さ"]);
  game.variables.set("クリアした", [true, true, false]);
  game.variables.set("遊べる", [true, true, true]);
  game.variables.set("星を取った", [false, true, false]);
  step(game, { keys: [] });
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 140 - 20 }] });
  step(game, { keys: [] });
  const cards = game.things.filter((thing) => thing.kinds.includes("札"));
  const stars = game.things.filter((thing) => thing.kinds.includes("星印"));
  expect(stars).toHaveLength(1);
  expect(stars[0].x).toBe(cards[1].x + 6);
});

test("設定の文が読める。はじめの音楽と効果音の音量は小さい", () => {
  const settings = readSettings(SETTINGS_TEXT);
  expect(settings.theme).toBe("夜");
  expect(settings.musicVolume).toBe(3);
  expect(settings.soundVolume).toBe(3);
});

test("メニュー：字の部品（副題・札の名前）が真ん中にそろう", () => {
  const game = gameOf(menu);
  game.variables.set("ステージ名", ["ジャンプ", "向き", "速さ"]);
  game.variables.set("クリアした", [false, false, false]);
  game.variables.set("遊べる", [true, false, false]);
  step(game, { keys: [] });
  const center = (thing: { x: number; width: number }) => thing.x + thing.width / 2;
  const subtitle = game.things.find((thing) => thing.kinds.includes("副題"))!;
  expect(Math.abs(center(subtitle) - 400)).toBeLessThan(1);
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 140 - 20 }] });
  step(game, { keys: [] });
  const cards = game.things.filter((thing) => thing.kinds.includes("札"));
  const names = game.things.filter((thing) => thing.kinds.includes("札名"));
  names.forEach((name, i) => expect(Math.abs(center(name) - center(cards[i]))).toBeLessThan(1));
});

test("メニュー：右下に音楽のクレジットが出る", () => {
  const game = gameOf(menu);
  step(game, { keys: [] });
  const credit = game.things.find((thing) => thing.kinds.includes("クレジット"))!;
  expect(credit.label).toContain("音楽：もみじばミュージック");
  expect(credit.label).toContain("音楽：魔王魂");
  expect(credit.x + credit.width).toBeLessThanOrEqual(800);
});

test("メニュー：まだ遊べない札には南京錠が出て、押しても -1（何もしない）", () => {
  const game = gameOf(menu);
  game.variables.set("ステージ名", ["ジャンプ", "向き", "速さ"]);
  game.variables.set("クリアした", [true, false, false]);
  game.variables.set("遊べる", [true, true, false]);
  step(game, { keys: [] });
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 140 - 20 }] });
  step(game, { keys: [] });
  expect(game.things.filter((thing) => thing.kinds.includes("錠"))).toHaveLength(1);
  // 3枚目（横 144 + 216）を押す。
  step(game, { keys: [], clicks: [{ x: 144 + 216 + 40, y: 450 - 294 - 40 }] });
  expect(game.variables.get("遊ぶ")).toBe(-1);
});

test("メニュー：ひらけたページがあると ▶ が出て、押すと次の10枚になる", () => {
  const game = gameOf(menu);
  const names = Array.from({ length: 20 }, (_, i) => `ステージ${i + 1}`);
  game.variables.set("ステージ名", names);
  game.variables.set("クリアした", names.map((_, i) => i < 10));
  game.variables.set("遊べる", names.map((_, i) => i <= 10));
  game.variables.set("ページ数", 2);
  game.variables.set("ひらけたページ", 2);
  step(game, { keys: [] });
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 140 - 20 }] });
  step(game, { keys: [] });
  const labels = () => game.things.filter((thing) => thing.kinds.includes("札番号")).map((thing) => thing.label);
  expect(labels()).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  const next = game.things.find((thing) => thing.kinds.includes("次へボタン"))!;
  expect(next.x).toBeGreaterThan(0);
  step(game, { keys: [], clicks: [{ x: next.x + 10, y: next.y + 10 }] });
  step(game, { keys: [] });
  expect(labels()).toEqual(["11", "12", "13", "14", "15", "16", "17", "18", "19", "20"]);
  expect(game.variables.get("ページ")).toBe(2);
  // ◀ を押すと、前の10枚に戻る（前へボタン が 次へボタン の仲間だったころは、両方が動いて戻れなかった）。
  const back = game.things.find((thing) => thing.kinds.includes("前へボタン"))!;
  expect(back.x).toBeGreaterThan(0);
  expect(back.x).toBeLessThan(800);
  step(game, { keys: [], clicks: [{ x: back.x + 10, y: back.y + 10 }] });
  step(game, { keys: [] });
  expect(labels()).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  expect(game.variables.get("ページ")).toBe(1);
});

test("メニュー：タイトルとステージ選択を行き来しても、飾りや矢印が消えない", () => {
  const game = gameOf(menu);
  const names = Array.from({ length: 20 }, (_, i) => `ステージ${i + 1}`);
  game.variables.set("ステージ名", names);
  game.variables.set("クリアした", names.map(() => false));
  game.variables.set("遊べる", names.map((_, i) => i === 0));
  game.variables.set("ページ数", 2);
  game.variables.set("ひらけたページ", 1);
  // その種類だけを数える（仲間は数えない）。
  const count = (kind: string) => game.things.filter((thing) => thing.kinds[0] === kind).length;
  step(game, { keys: [] });
  // ステージ選択へ（えらぶボタン）。
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 140 - 20 }] });
  for (let i = 0; i < 5; i++) step(game, { keys: [] });
  expect(count("次へボタン")).toBe(1);
  expect(count("前へボタン")).toBe(1);
  // ステージ選択では、飾りは画面の外。
  const doll = game.things.find((thing) => thing.kinds.includes("人形"))!;
  expect(doll.x).toBeGreaterThan(800);
  // もどる（横 300 縦 110、高さ 40）で、タイトルへ。
  step(game, { keys: [], clicks: [{ x: 400, y: 450 - 110 - 20 }] });
  for (let i = 0; i < 5; i++) step(game, { keys: [] });
  expect(count("人形")).toBe(1);
  expect(count("米俵")).toBe(1);
  expect(game.things.find((thing) => thing.kinds.includes("人形"))!.x).toBeLessThan(800);
});

test("メニュー：せっていの下の小さいボタンで、教科書と人形の言葉を開く", () => {
  const game = gameOf(menu);
  step(game, { keys: [] });
  // 教科書ボタン は 横 300 縦 56、言葉ボタン は 横 404 縦 56（どちらも 幅 96 高さ 26）。
  step(game, { keys: [], clicks: [{ x: 300 + 48, y: 450 - 56 - 13 }] });
  expect(game.variables.get("教科書を開く")).toBe(true);
  step(game, { keys: [], clicks: [{ x: 404 + 48, y: 450 - 56 - 13 }] });
  expect(game.variables.get("言葉を開く")).toBe(true);
});

test("部屋2：向いた方へ歩き、上を向くと背中の絵になる。右・左・上・下 でない向きは教える", () => {
  const stage = STAGES[1];
  const turned = stage.text.replace(ROOM2_START, steps(4) + "人形 が 上 を 向く。\n" + steps(1));
  const game = gameOf(turned);
  for (let i = 0; i < 600; i++) step(game, { keys: [] });
  expect(game.variables.get("人形の向き")).toBe("上");
  expect(game.variables.get("人形の段")).toBe(5);
  expect(game.things.find((thing) => thing.kinds.includes("人形"))!.image).toBe("人形_後ろ.png");
  // 向けない向きは、その手で止まり、わけが入る（からこと が、その行を下に出す）。
  const wrong = gameOf(stage.text.replace(ROOM2_START, "人形 が 歩く。\n人形 が 真ん中 を 向く。\n人形 が 歩く。\n"));
  for (let i = 0; i < 600; i++) step(wrong, { keys: [] });
  expect(wrong.variables.get("止まった")).toBe(true);
  expect(wrong.variables.get("済んだ")).toBe(2);
  expect(String(wrong.variables.get("止まったわけ"))).toContain("真ん中 は向けません");
});

test("壁にぶつかったら、止まったわけと、何手目かが入る", () => {
  const game = gameOf(STAGES[1].text.replace(ROOM2_START, steps(6)));
  for (let i = 0; i < 1800; i++) step(game, { keys: [] });
  expect(game.variables.get("止まったわけ")).toBe("壁にぶつかって止まりました。");
  expect(game.variables.get("済んだ")).toBe(5);
});

test("書き込める行の数：部屋3 は 3 行まで。空の行・コメント・繰り返しの見出しの数え方", () => {
  const room = STAGES[2].text;
  expect(lineLimit(room)).toBe(3);
  expect(lineLimit(STAGES[0].text)).toBeNull();
  expect(writtenLines(room).count).toBe(2);
  expect(writtenLines(room.replace(ROOM3_START, steps(12))).count).toBe(12);
  expect(writtenLines(room.replace(ROOM3_START, "# メモ\n\n12回 繰り返す：\n\t人形 が 歩く。\n")).count).toBe(2);
});

test("部屋9：関数を使えば 20 行に入り、使わずに3本とも書くと、動くが 20 行に入らない", () => {
  const room = STAGES.find((stage) => stage.file === "09_同じ形の柱.wokoto")!.text;
  expect(lineLimit(room)).toBe(20);
  expect(writtenLines(room).count).toBe(9);
  expect(writtenLines(room.replace(ROOM9_START, ROOM9_ANSWER)).count).toBe(18);
  const flat = room.replace(ROOM9_START, ROOM9_FLAT);
  expect(writtenLines(flat).count).toBe(31);
  expect(cleared(flat)).toBe(true);
});

test("部屋10：迷路は毎回作り直され、どれも 横 7・縦 3 の部屋がひとつながり（道の数は 部屋の数 - 1）で、人形は左上、米俵は右下", () => {
  for (let i = 0; i < 20; i++) {
    const game = gameOf(room10());
    const rows = game.variables.get("地図") as string[];
    expect(rows).toHaveLength(8);
    for (const row of rows) expect([...row]).toHaveLength(15);
    expect([...rows[2]][1]).toBe("人");
    expect([...rows[6]][13]).toBe("俵");
    // 部屋と部屋の間の壁（奇数と偶数の組み合わせのマス）のうち、開いている数を数える。
    let doors = 0;
    for (let y = 1; y <= 7; y++) {
      for (let x = 1; x <= 15; x++) {
        const between = (y % 2 === 0) !== (x % 2 === 0);
        if (between && y > 1 && y < 7 && x > 1 && x < 15 && [...rows[y]][x - 1] === ".") doors += 1;
      }
    }
    expect(doors).toBe(20);
  }
});

test("部屋10：右手法の答えは、毎回ちがう迷路でもクリアできる", () => {
  const answer = room10().replace(ROOM10_START, ROOM10_START + ROOM10_ANSWER);
  for (let i = 0; i < 8; i++) {
    expect(cleared(answer, MAZE_FRAMES), `${i + 1}回目`).toBe(true);
  }
}, 120000);

test("部屋10：壁に向かって歩く書き込みは、繰り返しが終わって、壁にぶつかって止まる", () => {
  const game = gameOf(room10().replace(ROOM10_START, ROOM10_START + "（答えは下）\n着いた まで 繰り返す：\n\t人形 が 歩く。\n# "));
  for (let i = 0; i < MAZE_FRAMES; i++) step(game, { keys: [] });
  expect(game.variables.get("止まった")).toBe(true);
  expect(game.variables.get("止まったわけ")).toBe("壁にぶつかって止まりました。");
});

test("部屋10：曲がるだけで着かない書き込みは、300手で止まる", () => {
  const game = gameOf(room10().replace(ROOM10_START, ROOM10_START + "（答えは下）\n着いた まで 繰り返す：\n\t人形 が 右 に 曲がる。\n# "));
  for (let i = 0; i < MAZE_FRAMES; i++) step(game, { keys: [] });
  expect(game.variables.get("止まった")).toBe(true);
  expect(String(game.variables.get("止まったわけ"))).toContain("300 手");
});

test("部屋11・12・13・15：毎回変わる部屋は、答えなら何回でもクリアでき、はじめの書き込みではクリアできない", () => {
  const rooms: [string, string, string][] = [
    ["11_曲がった廊下.wokoto", ROOM11_START, ROOM11_ANSWER],
    ["12_偶数と奇数.wokoto", ROOM12_START, ROOM12_ANSWER],
    ["13_染めた反物.wokoto", ROOM13_START, ROOM13_ANSWER],
    ["15_巻物の道順.wokoto", ROOM15_START, ROOM15_ANSWER],
  ];
  for (const [file, start, answer] of rooms) {
    const text = stageText(file);
    for (let i = 0; i < 6; i++) {
      expect(cleared(text), `${file} はじめ ${i + 1}回目`).toBe(false);
      expect(cleared(text.replace(start, answer)), `${file} 答え ${i + 1}回目`).toBe(true);
    }
  }
}, 120000);

test("部屋11：廊下は毎回 L 字で、人形は左上、米俵は曲がった先の終わり", () => {
  for (let i = 0; i < 10; i++) {
    const game = gameOf(stageText("11_曲がった廊下.wokoto"));
    const rows = game.variables.get("地図") as string[];
    const across = game.variables.get("横の長さ") as number;
    const down = game.variables.get("縦の長さ") as number;
    expect([...rows[2]][1]).toBe("人");
    expect([...rows[2 + down]][across]).toBe("俵");
    // 床（人・俵を含む）のマスは、横の長さ + 縦の長さ だけ
    const floor = rows.join("").split("").filter((mark) => mark !== "#").length;
    expect(floor).toBe(across + down);
  }
});

test("部屋15：巻物は右と下だけで、そのとおりに進むと米俵に着く", () => {
  for (let i = 0; i < 10; i++) {
    const game = gameOf(stageText("15_巻物の道順.wokoto"));
    const rows = game.variables.get("地図") as string[];
    const scroll = game.variables.get("巻物") as string[];
    expect(scroll.filter((step) => step === "右")).toHaveLength(9);
    expect(scroll.filter((step) => step === "下")).toHaveLength(3);
    let [col, row] = [1, 2];
    for (const step of scroll) {
      if (step === "右") col += 1;
      else row += 1;
      expect([...rows[row]][col], `${step} の先`).not.toBe("#");
    }
    expect([...rows[row]][col]).toBe("俵");
  }
});

test("部屋14：関数を使えば 16 行に入り、繰り返しだけで書くと、動くが 16 行に入らない", () => {
  const room = stageText("14_長さを渡す.wokoto");
  expect(lineLimit(room)).toBe(16);
  expect(writtenLines(room.replace(ROOM14_START, ROOM14_ANSWER)).count).toBe(16);
  const loops = room.replace(ROOM14_START, ROOM14_LOOPS);
  expect(writtenLines(loops).count).toBe(20);
  expect(cleared(loops)).toBe(true);
});

test("お手本：どの部屋にもお手本があり、仮のステージはお手本の書き込みどおりに動いて米俵を拾う", () => {
  for (const stage of STAGES) {
    const lesson = LESSONS[stage.file];
    expect(lesson, stage.file).toBeDefined();
    expect(lesson.title, stage.file).not.toBe("");
    expect(lesson.explain.length, stage.file).toBeGreaterThan(0);
    expect(lesson.code.trim(), stage.file).not.toBe("");
    expect(cleared(lesson.text), stage.file).toBe(true);
  }
});

test("お手本：動かしている手の文が、お手本の書き込みの何行目か（繰り返しの中なら同じ行）", () => {
  const lesson = LESSONS["03_長い廊下.wokoto"];
  const lines: number[] = [];
  createGame(check(parse(tokenize(lesson.text), lesson.text)), { onCall: (verb, at) => dollVerbsOf(lesson.text).has(verb) && lines.push(codeLineOf(lesson, at.start)) });
  expect(lines).toEqual([1, 1, 1, 1]);
  expect(lesson.code.split("\n")[1]).toBe("\t人形 が 歩く。");
});

// 部屋4 を、書き込みを入れ替えて最後まで動かす（20 秒ぶん）。
function sortRun(program: string) {
  const room = STAGES.find((stage) => stage.file === "04_色の仕分け.wokoto")!;
  const game = gameOf(room.text.replace(ROOM4_START, program));
  for (let i = 0; i < 1200 && game.variables.get("止まった") !== true && game.variables.get("クリア") !== true; i++) {
    step(game, { keys: [] });
  }
  return game;
}

test("部屋4：反物は毎回でたらめな色で7本。赤も藍も、必ず1本は入る", () => {
  for (let i = 0; i < 30; i++) {
    const colors = gameOf(STAGES[3].text).variables.get("並んだ反物") as string[];
    expect(colors.length).toBe(7);
    expect(colors).toContain("赤");
    expect(colors).toContain("藍");
  }
});

test("部屋4：箱をまちがえたら、その手の文で止まる。運ばない・2回運ぶ・左右でない も教える", () => {
  const wrong = sortRun(ROOM4_START);
  expect(wrong.variables.get("止まった")).toBe(true);
  expect(String(wrong.variables.get("止まったわけ"))).toMatch(/本目の反物は藍なのに、左の赤の箱に入れようとしました。/);
  expect(Number(wrong.variables.get("止まった手"))).toBeGreaterThan(0);

  // 赤のときだけ運ぶ：藍の反物を飛ばしたところで止まる（どの文でもないので、止まった手は 0）。
  const skipped = sortRun("\t反物の色 = 「赤」 なら、人形 が 左 に 運ぶ。\n");
  expect(String(skipped.variables.get("止まったわけ"))).toMatch(/本目の反物を、どの箱にも運んでいません。/);
  expect(skipped.variables.get("止まった手")).toBe(0);

  const twice = sortRun("\t人形 が 左 に 運ぶ。\n\t人形 が 右 に 運ぶ。\n");
  expect(String(twice.variables.get("止まったわけ"))).toMatch(/1本を2回運ぼうとしました|なのに/);

  const up = sortRun("\t人形 が 上 に 運ぶ。\n");
  expect(String(up.variables.get("止まったわけ"))).toContain("上 には箱がありません");
  expect(up.variables.get("止まった手")).toBe(1);
});

test("部屋4：「なら」を2つ並べても、色の名前を逆から書いても、クリアできる", () => {
  for (let i = 0; i < 5; i++) {
    expect(sortRun("\t反物の色 = 「赤」 なら、人形 が 左 に 運ぶ。\n\t反物の色 = 「藍」 なら、人形 が 右 に 運ぶ。\n").variables.get("クリア")).toBe(true);
    expect(sortRun("\t反物の色 != 「藍」 なら、人形 が 左 に 運ぶ。\n\tそうでなければ、人形 が 右 に 運ぶ。\n").variables.get("クリア")).toBe(true);
  }
});

// 部屋5 を、書き込みを入れ替えて最後まで動かす。
function gearRun(program: string) {
  const game = gameOf(STAGES[4].text.replace(ROOM5_START, program));
  for (let i = 0; i < 1800 && game.variables.get("止まった") !== true && game.variables.get("クリア") !== true; i++) {
    step(game, { keys: [] });
  }
  return game;
}

test("部屋5：ぜんまいは 一・二・三 の順。ちがう順・ぜんまいのないマス・2回目は、その手で止まる。巻いたぜんまいは絵が変わる", () => {
  // 一のあと、近い三を先に巻くと止まる。
  const nearFirst = gearRun(ROOM5_START + "人形 が 上 を 向く。\n" + steps(2) + turn);
  expect(nearFirst.variables.get("止まったわけ")).toBe("順番がちがいます。先に、二のぜんまいを巻きます。");
  expect(nearFirst.variables.get("済んだ")).toBe(8);
  const noGear = gearRun(steps(1) + turn);
  expect(String(noGear.variables.get("止まったわけ"))).toContain("ここにはぜんまいがありません");
  const twice = gearRun(ROOM5_START + turn);
  expect(twice.variables.get("止まったわけ")).toBe("このぜんまいは、もう巻いてあります。");
  // 一を巻いただけではクリアではなく、一のぜんまいの絵が変わる。
  const first = gearRun(ROOM5_START);
  expect(first.variables.get("クリア")).toBe(false);
  expect(first.variables.get("巻いた数")).toBe(1);
  expect(first.things.filter((thing) => thing.kinds.includes("ぜんまい")).map((thing) => thing.image)).toEqual(["ぜんまい_二.png", "ぜんまい_三.png", "ぜんまい_一_巻いた.png"]);
});

test("ぜんまいのない部屋（1〜4）には、ぜんまいの仕組みが入らない", () => {
  for (const stage of STAGES.slice(0, 4)) {
    expect(stage.text, stage.file).not.toContain("ぜんまいを巻く");
  }
});

// 部屋6 を、書き込みを入れ替えて最後まで動かす。
function holeRun(program: string) {
  const game = gameOf(STAGES[5].text.replace(ROOM6_START, program));
  for (let i = 0; i < 1800 && game.variables.get("止まった") !== true && game.variables.get("クリア") !== true; i++) {
    step(game, { keys: [] });
  }
  return game;
}

test("部屋6：？ のマスは毎回 穴 か 床 になり、1つは必ず穴。穴どうしはとなり合わない", () => {
  for (let i = 0; i < 30; i++) {
    const row = (gameOf(STAGES[5].text).variables.get("地図") as string[])[2];
    expect(row).toContain("穴");
    expect(row).not.toContain("？");
    expect(row).not.toContain("穴穴");
  }
});

test("部屋6：答えは毎回クリアできる。歩くだけ・跳ぶだけ は穴に落ちることがある", () => {
  for (let i = 0; i < 20; i++) {
    expect(holeRun(ROOM6_ANSWER).variables.get("クリア")).toBe(true);
  }
  const walk = holeRun(ROOM6_START);
  expect(walk.variables.get("止まったわけ")).toBe("穴に落ちて止まりました。");
  // 跳ぶだけ：穴に降りるか、跳び越えすぎて米俵を拾えないことがある（30回のうち、どこかで失敗する）。
  const results = Array.from({ length: 30 }, () => holeRun("13回 繰り返す：\n\t人形 が 跳ぶ。\n").variables.get("クリア"));
  expect(results).toContain(false);
});

test("部屋6：目の前は、読んだ手のとおりに動いたあとの、前のマス", () => {
  // 穴の場所を決めておく（人形は2列目、穴は5・7・10・12列目）。
  const room = STAGES[5].text.replace("「#人..？.？..？.？..俵#」", "「#人..穴.穴..穴.穴..俵#」");
  const seen = (program: string) => {
    const game = gameOf(room.replace(ROOM6_START, program + "見た を 目の前 に する。\n"));
    return game.variables.get("見た");
  };
  const walk = "人形 が 歩く。\n";
  expect(seen("")).toBe("床");
  expect(seen(walk)).toBe("床");
  expect(seen(walk + walk)).toBe("穴");
  expect(seen("人形 が 上 を 向く。\n")).toBe("壁");
  // 2歩・跳ぶ で 6列目。前の7列目は穴。
  expect(seen(walk + walk + "人形 が 跳ぶ。\n")).toBe("穴");
  // 穴に歩いて落ちる手のあとは、予定を進めない（前は穴のまま）。
  expect(seen(walk + walk + walk + walk)).toBe("穴");
});

test("部屋6：跳ぶと、山なりに上がってから2マス先に降りる（跳んでいる間は次の手を始めない）", () => {
  const room = STAGES[5].text.replace("「#人..？.？..？.？..俵#」", "「#人..穴.穴..穴.穴..俵#」");
  const game = gameOf(room.replace(ROOM6_START, "人形 が 歩く。\n人形 が 歩く。\n人形 が 跳ぶ。\n人形 が 歩く。\n"));
  const doll = () => game.things.find((thing) => thing.kinds.includes("人形"))!;
  let ground = 0;
  let highest = Infinity;
  let sawJump = false;
  for (let i = 0; i < 600; i++) {
    step(game, { keys: [] });
    if (game.variables.get("跳んでいる") === true) {
      sawJump = true;
      highest = Math.min(highest, doll().y);
      // 跳んでいる間は、4手目（歩く）を始めない。
      expect(game.variables.get("済んだ")).toBe(3);
    } else if (!sawJump) {
      ground = doll().y;
    }
  }
  expect(sawJump).toBe(true);
  // 画面の中の縦は、下が大きい。いちばん高いところは、地面より 25 以上上。
  expect(ground - highest).toBeGreaterThan(25);
  expect(game.variables.get("人形の列")).toBe(7);
  expect(game.variables.get("済んだ")).toBe(4);
});

// 部屋7 を、書き込みを入れ替えて最後まで動かす。
function weightRun(program: string) {
  const game = gameOf(STAGES[6].text.replace(ROOM7_START, program));
  for (let i = 0; i < 2400 && game.variables.get("止まった") !== true && game.variables.get("クリア") !== true; i++) {
    step(game, { keys: [] });
  }
  return game;
}

test("部屋7：米俵は毎回でたらめな重さで7つ。軽い・ふつう・重い が、1つずつは必ず入る。重さの札が出る", () => {
  for (let i = 0; i < 30; i++) {
    const game = gameOf(STAGES[6].text);
    const weights = game.variables.get("並んだ米俵") as number[];
    expect(weights.length).toBe(7);
    expect(weights.some((w) => w < 10)).toBe(true);
    expect(weights.some((w) => w >= 10 && w < 20)).toBe(true);
    expect(weights.some((w) => w >= 20)).toBe(true);
    expect(game.things.filter((thing) => thing.kinds.includes("重さの札")).map((thing) => thing.label)).toEqual(weights.map(String));
  }
});

test("部屋7：答えは毎回クリアできる。2つにしか分けないと、合わない箱で止まり、正しい箱を教える", () => {
  for (let i = 0; i < 10; i++) {
    expect(weightRun(ROOM7_ANSWER).variables.get("クリア")).toBe(true);
  }
  const two = weightRun("\t米俵の重さ < 10 なら、人形 が 軽い箱 に 運ぶ。\n\tそうでなければ、人形 が 重い箱 に 運ぶ。\n");
  expect(String(two.variables.get("止まったわけ"))).toMatch(/つ目の米俵は重さ 1\d なので、ふつうの箱 に入れます（重い箱 ではありません）。/);
  expect(Number(two.variables.get("止まった手"))).toBeGreaterThan(0);
  // 運ばない米俵があれば、止まる。
  const skip = weightRun("\t米俵の重さ < 10 なら、人形 が 軽い箱 に 運ぶ。\n");
  expect(String(skip.variables.get("止まったわけ"))).toContain("どの箱にも運んでいません");
});

// 部屋8 を、書き込みを入れ替えて最後まで動かす。
function packRun(program: string) {
  const game = gameOf(STAGES[7].text.replace(ROOM8_START, program));
  for (let i = 0; i < 2400 && game.variables.get("止まった") !== true && game.variables.get("クリア") !== true; i++) {
    step(game, { keys: [] });
  }
  return game;
}

test("部屋8：反物は毎回でたらめに 7〜11本。はじめの箱が1つある", () => {
  const counts = new Set<number>();
  for (let i = 0; i < 40; i++) {
    const game = gameOf(STAGES[7].text);
    const count = Number(game.variables.get("本数"));
    expect(count).toBeGreaterThanOrEqual(7);
    expect(count).toBeLessThanOrEqual(11);
    counts.add(count);
    expect(game.things.filter((thing) => thing.kinds.includes("反物"))).toHaveLength(count);
    expect(game.things.filter((thing) => thing.kinds.includes("箱"))).toHaveLength(1);
  }
  expect(counts.size).toBeGreaterThan(2);
});

test("部屋8：答えは毎回クリアでき、箱は3本ずつで替えている", () => {
  for (let i = 0; i < 10; i++) {
    const game = packRun(ROOM8_ANSWER);
    expect(game.variables.get("クリア")).toBe(true);
    const count = Number(game.variables.get("本数"));
    expect(game.variables.get("替えた数")).toBe(Math.ceil(count / 3) - 1);
    expect(game.things.filter((thing) => thing.kinds.includes("箱"))).toHaveLength(Math.ceil(count / 3));
  }
});

test("部屋8：数えずに詰めると4本目であふれ、0 に戻さないと7本目であふれ、いっぱいでない箱を替えると止まる", () => {
  const start = packRun(ROOM8_START);
  expect(String(start.variables.get("止まったわけ"))).toBe("箱には3本までしか入りません。4本目を詰める前に、箱を替えます。");
  expect(Number(start.variables.get("止まった手"))).toBe(4);
  // お手本の書き方（0 に戻さない）：2つ目の箱は替えられず、7本目であふれる。
  const noReset = packRun(room8("入れた数 を 0 に する。\n", "\t人形 が 反物 を 詰める。\n\t入れた数 を 入れた数 + 1 に する。\n\t入れた数 = 3 なら、人形 が 箱 を 替える。\n"));
  expect(String(noReset.variables.get("止まったわけ"))).toContain("7本目を詰める前に");
  const early = packRun(room8("", "\t人形 が 反物 を 詰める。\n\t人形 が 箱 を 替える。\n"));
  expect(String(early.variables.get("止まったわけ"))).toBe("箱がまだいっぱいではありません（今は1本）。箱を替えるのは、3本詰めてからです。");
  expect(Number(early.variables.get("止まった手"))).toBe(2);
});
