// 開発用に、アプリの窓でからこと を動かす（npm run app:dev）。
// 1. Vite の開発サーバーを立ち上げる（npm run dev と同じ。保存すると画面が更新される）。
// 2. その URL を環境変数で渡して、Electron の窓を開く。
// 窓を閉じたら、開発サーバーも止める。

import { spawn } from "node:child_process";
import { createServer } from "vite";
import electron from "electron";

const server = await createServer();
await server.listen();
// ほかで 5173 番を使っていれば、Vite は空いている番号を選ぶ。実際の URL を使う。
const url = server.resolvedUrls?.local[0];
if (!url) {
  throw new Error("開発サーバーの URL が分かりませんでした。");
}
console.log(`開発サーバー：${url}`);

// `electron` を import すると、Electron 本体の場所（文字列）が返る。
const child = spawn(electron, ["."], {
  stdio: "inherit",
  env: { ...process.env, VITE_DEV_SERVER_URL: url },
});
child.on("close", async (code) => {
  await server.close();
  process.exit(code ?? 0);
});
