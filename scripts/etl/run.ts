/**
 * ETL エントリポイント: data/sources.json → data/raw/*.csv → data/normalized/*.json
 * 使い方: pnpm etl [--force]（--force は既存CSVを再ダウンロード）
 */
import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { downloadCsv } from "./download.js";
import { transform } from "./transform.js";

interface SourcesConfig {
  attribution: string;
  tables: Array<{
    tableId: string;
    title: string;
    csv: string | null;
  }>;
}

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const force = process.argv.includes("--force");

const sources = JSON.parse(
  await readFile(path.join(ROOT, "data/sources.json"), "utf8"),
) as SourcesConfig;

const targets = sources.tables.filter(
  (t): t is typeof t & { csv: string } => t.csv !== null,
);
if (targets.length === 0) {
  throw new Error("data/sources.json に csv URL 付きの表がありません");
}

for (const target of targets) {
  const rawPath = path.join(ROOT, "data/raw", `${target.tableId}.csv`);
  const outPath = path.join(ROOT, "data/normalized", `${target.tableId}.json`);

  const result = await downloadCsv(target.csv, rawPath, { force });
  console.log(
    `[${target.tableId}] CSV ${result === "skipped" ? "スキップ（既存）" : "ダウンロード完了"}: ${rawPath}`,
  );

  const csvText = await readFile(rawPath, "utf8");
  const fetchedAt = (await stat(rawPath)).mtime.toISOString();
  const table = transform(csvText, {
    sourceUrl: target.csv,
    fetchedAt,
    attribution: sources.attribution,
  });

  await writeFile(outPath, `${JSON.stringify(table, null, 2)}\n`, "utf8");
  console.log(`[${target.tableId}] 正規化JSON出力: ${outPath}`);

  // サマリ: 総件数 / flags別件数 / 教科別件数
  console.log(`  総件数: ${table.items.length}`);
  const flagCounts = new Map<string, number>();
  for (const item of table.items) {
    for (const flag of item.flags) {
      flagCounts.set(flag, (flagCounts.get(flag) ?? 0) + 1);
    }
  }
  console.log(
    `  flags: ${flagCounts.size === 0 ? "なし" : [...flagCounts].map(([f, n]) => `${f}=${n}`).join(", ")}`,
  );
  const subjectCounts = new Map<string, number>();
  for (const item of table.items) {
    subjectCounts.set(
      item.subjectLabel,
      (subjectCounts.get(item.subjectLabel) ?? 0) + 1,
    );
  }
  console.log(
    `  教科別: ${[...subjectCounts].map(([s, n]) => `${s}=${n}`).join(", ")}`,
  );

  const flagged = table.items.filter((item) => item.flags.length > 0);
  if (flagged.length > 0) {
    console.log(`  flags付き項目（${flagged.length}件）:`);
    for (const item of flagged) {
      console.log(
        `    ${item.code} [${item.flags.join(",")}] ${item.subjectLabel}: ${item.textNormalized.slice(0, 40)}`,
      );
    }
  }
}
