import Papa from "papaparse";
import {
  AMENDMENT_LABELS,
  CONTENT_LABELS,
  GRADE_LABELS,
  REVISION_LABELS,
  SCHOOL_TYPE_LABELS,
  SECTION_LABELS,
  SUBJECT_LABELS,
} from "~/allocation.js";
import { CODE_RE, parseCodeLenient } from "~/parse.js";
import type {
  CurriculumCodeTable,
  CurriculumItem,
  SchoolType,
} from "~/types.js";

/** タイトル行（1行目）: 例「【83V11】中学校学習指導要領（平成29年告示）コード表　Ver 1.1」 */
const TITLE_RE =
  /^【(?<tableId>[0-9A-Za-z]+)】(?<title>.+?)[\s\u3000]*Ver[\s\u3000]*(?<version>[0-9.]+)/;

const EXPECTED_HEADER = [
  "教科等",
  "No",
  "学習指導要領テキスト",
  "学習指導要領コード",
];

/** 学校種（コード2桁目）のマッピング */
const SCHOOL_TYPE_MAP: Record<string, SchoolType> = {
  "1": "kindergarten",
  "2": "elementary",
  "3": "junior_high",
  "4": "high_school",
  "5": "special_kdg",
  "6": "special_elem_jhs",
  B: "special_hs",
};

export interface TransformOptions {
  sourceUrl: string;
  fetchedAt: string;
  attribution: string;
}

/** 検索用正規化: ルビ《…》除去 → NFKC → 前後空白除去（原文 text は無加工で別途保持） */
export const normalizeText = (text: string): string =>
  text
    .replace(/《[^》]*》/g, "")
    .normalize("NFKC")
    .trim();

/**
 * 各桁の値が割り当て表の定義域に含まれるか検証し、外れた桁の flag を返す。
 * 第4桁（学校種×教科に依存）と第8〜15桁（自由な列挙）は値単体では検証しない。
 * 詳細は docs/02-digit-mapping.md。
 */
export const validateDigits = (code: string): string[] => {
  const digitChecks: ReadonlyArray<
    [string, Readonly<Record<string, string>>, string]
  > = [
    [code.charAt(0), REVISION_LABELS, "unknown-revision"],
    [code.charAt(1), SCHOOL_TYPE_LABELS, "unknown-school-type"],
    [code.charAt(2), SUBJECT_LABELS, "unknown-subject"],
    [code.charAt(4), SECTION_LABELS, "unknown-section"],
    [code.charAt(5), GRADE_LABELS, "unknown-grade"],
    [code.charAt(6), CONTENT_LABELS, "unknown-content"],
    [code.charAt(15), AMENDMENT_LABELS, "unknown-amendment"],
  ];
  return digitChecks
    .filter(([value, labels]) => !(value in labels))
    .map(([, , flag]) => flag);
};

/** 末尾ゼロを除いた有効プレフィックス */
export const effectivePrefix = (code: string): string =>
  code.replace(/0+$/, "");

/**
 * 親コードの導出（有効プレフィックス方式）。
 * プレフィックスを1桁ずつ縮めて末尾ゼロ埋めし、実在するコードを親とする。
 * 3桁目（教科）より上には遡らない: 教科をまたぐ誤った親付け
 * （例: 数学 835… の親が 総則 8300… になる）を防ぐため。
 * 章・教科レベル（有効桁長 <= 3）はルートとして parentCode: null。
 */
export const deriveParent = (
  code: string,
  codeSet: ReadonlySet<string>,
): string | null => {
  const eff = effectivePrefix(code);
  for (let len = eff.length - 1; len >= 3; len--) {
    const candidate = eff.slice(0, len).padEnd(16, "0");
    if (codeSet.has(candidate)) {
      return candidate;
    }
  }
  return null;
};

/** depth を親チェーンの長さから確定させる（ルート = 1） */
const assignDepths = (items: CurriculumItem[]): void => {
  const byCode = new Map(items.map((item) => [item.code, item]));
  const resolve = (item: CurriculumItem, guard: number): number => {
    if (item.depth > 0) {
      return item.depth;
    }
    if (item.parentCode === null || guard > 16) {
      item.depth = 1;
      return 1;
    }
    const parent = byCode.get(item.parentCode);
    item.depth = parent ? resolve(parent, guard + 1) + 1 : 1;
    return item.depth;
  };
  for (const item of items) {
    resolve(item, 0);
  }
};

/** BOM付きCSVテキストを CurriculumCodeTable に変換する */
export function transform(
  csvText: string,
  opts: TransformOptions,
): CurriculumCodeTable {
  const parsed = Papa.parse<string[]>(csvText.replace(/^\uFEFF/, ""), {
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.length > 0) {
    const detail = parsed.errors
      .map((e) => `row ${e.row ?? "?"}: ${e.code} ${e.message}`)
      .join("\n");
    throw new Error(`CSVパースエラー:\n${detail}`);
  }
  const rows = parsed.data;

  // 1行目: タイトル行から表ID・タイトル・バージョンを抽出
  const titleMatch = TITLE_RE.exec(rows[0]?.[0] ?? "");
  if (!titleMatch?.groups) {
    throw new Error(`タイトル行を解釈できません: "${rows[0]?.[0] ?? ""}"`);
  }
  const { tableId, title, version } = titleMatch.groups as {
    tableId: string;
    title: string;
    version: string;
  };

  // 2行目: ヘッダ検証（列構成が変わったら気づけるように失敗させる）
  const header = (rows[1] ?? []).slice(0, EXPECTED_HEADER.length);
  if (EXPECTED_HEADER.some((h, i) => header[i] !== h)) {
    throw new Error(`想定外のヘッダ行: [${(rows[1] ?? []).join(", ")}]`);
  }

  const schoolType = SCHOOL_TYPE_MAP[tableId.charAt(1)];
  if (!schoolType) {
    throw new Error(
      `未知の学校種コード: ${tableId.charAt(1)}（tableId: ${tableId}）`,
    );
  }

  const dataRows = rows.slice(2);
  const codeSet = new Set<string>();
  for (const row of dataRows) {
    codeSet.add(row[3] ?? "");
  }

  const items: CurriculumItem[] = [];
  const seen = new Set<string>();
  for (const row of dataRows) {
    const [subjectLabel = "", seqRaw = "", text = "", code = ""] = row;
    const flags: string[] = [];

    const validFormat = CODE_RE.test(code);
    if (!validFormat) {
      flags.push("invalid-code-format");
    } else {
      flags.push(...validateDigits(code));
    }
    if (seen.has(code)) {
      flags.push("duplicate-code");
    }
    seen.add(code);

    const seq = Number.parseInt(seqRaw, 10);
    if (Number.isNaN(seq)) {
      flags.push("invalid-seq");
    }

    const parentCode = validFormat ? deriveParent(code, codeSet) : null;
    // 教科より深い項目なのに親が見つからない場合のみ orphan（章・教科レベルは正当なルート）
    if (
      validFormat &&
      parentCode === null &&
      effectivePrefix(code).length > 3
    ) {
      flags.push("orphan");
    }

    items.push({
      code,
      seq: Number.isNaN(seq) ? 0 : seq,
      subjectLabel,
      text,
      textNormalized: normalizeText(text),
      depth: 0, // 後段で親チェーンから確定させる
      parentCode,
      parsed: parseCodeLenient(code),
      flags,
    });
  }

  assignDepths(items);

  return {
    meta: {
      tableId,
      title,
      version,
      revision: tableId.charAt(0),
      schoolType,
      sourceUrl: opts.sourceUrl,
      fetchedAt: opts.fetchedAt,
      license: "CC-BY-4.0",
      attribution: opts.attribution,
    },
    items,
  };
}
