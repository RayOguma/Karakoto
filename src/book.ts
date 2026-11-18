// 教科書：をこと の教科書（wokoto の 教科書/ の Markdown）を、からこと の中で読めるようにする。
// 組み立てるときに wokoto のフォルダから取り込むので、教科書を直せば、次に組み立てたときにこちらも新しくなる。
// Markdown から HTML にするのは marked。をこと のコードの枠（```wokoto）には、エディタと同じ役割の色分けを付ける。

import { Marked } from "marked";
import { coloredHtml } from "./words";

export type Chapter = {
  // ファイル名（01_はじめに.md）。章の中のリンク（[1章](01_はじめに.md)）から開くときに使う。
  file: string;
  // 見出し（# の行）。
  title: string;
  text: string;
};

// Vite が、組み立てるときにファイルの中身を文字として入れる（wokoto は node_modules/wokoto から見える）。
const files = import.meta.glob<string>("/node_modules/wokoto/教科書/*.md", { query: "?raw", import: "default", eager: true });

// 目次（README.md）を先頭に、あとは章の番号の順。
export const CHAPTERS: Chapter[] = Object.entries(files)
  .map(([path, text]) => {
    const file = path.split("/").pop()!;
    const heading = /^#\s+(.+)$/m.exec(text);
    return { file, title: file === "README.md" ? "目次" : (heading?.[1] ?? file), text };
  })
  .sort((a, b) => (a.file === "README.md" ? -1 : b.file === "README.md" ? 1 : a.file.localeCompare(b.file, "ja")));

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const marked = new Marked({
  gfm: true,
  renderer: {
    code({ text, lang }) {
      if (lang === "wokoto") {
        return `<pre class="code wokoto"><code>${coloredHtml(text)}</code></pre>`;
      }
      // 「出力」の枠は、実行したときに出る内容。
      const label = lang === "出力" ? `<span class="code-label">出力</span>` : "";
      return `<pre class="code ${lang === "出力" ? "output" : ""}">${label}<code>${escapeHtml(text)}</code></pre>`;
    },
  },
});

// 章1つを HTML にする。
export function renderChapter(chapter: Chapter): string {
  return marked.parse(chapter.text, { async: false });
}

// リンクの行き先（01_はじめに.md、01_はじめに.md#1-2 など）から、章を探す。教科書の外なら null。
export function chapterOfLink(href: string): Chapter | null {
  const file = decodeURIComponent(href.split("#")[0].split("/").pop() ?? "");
  return CHAPTERS.find((chapter) => chapter.file === file) ?? null;
}
