// 役割の色分け（をこと の colorRanges の種類）から、CSS のクラスへ。エディタ・教科書・人形の言葉で同じ色にする。
export const COLOR_CLASSES: Record<string, string> = {
  主語: "nk-subject",
  対象: "nk-object",
  相手: "nk-partner",
  場所: "nk-place",
  "数量・値": "nk-amount",
  動作: "nk-action",
  条件の印: "nk-condition",
  コメント: "nk-comment",
};
