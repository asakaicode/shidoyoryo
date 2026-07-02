import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * CSVをダウンロードして保存する。
 * 既存ファイルがあればスキップする（force 指定時は再取得）。
 */
export async function downloadCsv(
  url: string,
  destPath: string,
  opts: { force?: boolean } = {},
): Promise<"downloaded" | "skipped"> {
  if (!opts.force && existsSync(destPath)) {
    return "skipped";
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `ダウンロード失敗: ${res.status} ${res.statusText} (${url})`,
    );
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(path.dirname(destPath), { recursive: true });
  await writeFile(destPath, buf);
  return "downloaded";
}
