/**
 * shidoyoryo — 学習指導要領コード（文部科学省 教育データ標準）正規化スキーマ
 *
 * 設計方針:
 * - 原文（text）は無加工で保持し、派生情報は別フィールドに分離する
 * - コード表バージョン（83V11 等）を meta に必ず保持する
 * - 桁の意味づけは「コード割り当て表」を正とする（docs/01-schema-draft.md 参照）
 */

/** 学校種（コード2桁目） */
export type SchoolType =
  | "kindergarten" //  1: 幼稚園
  | "elementary" //    2: 小学校
  | "junior_high" //   3: 中学校
  | "high_school" //   4: 高等学校
  | "special_kdg" //   5: 特別支援学校幼稚部
  | "special_elem_jhs" // 6: 特別支援学校小学部・中学部
  | "special_hs"; //   B: 特別支援学校高等部

/** コード表1ファイル分のデータセット */
export interface CurriculumCodeTable {
  meta: TableMeta;
  items: CurriculumItem[];
}

export interface TableMeta {
  /** 例: "83V11" */
  tableId: string;
  /** 例: "中学校学習指導要領（平成29年告示）コード表" */
  title: string;
  /** 例: "1.1" */
  version: string;
  /** 告示区分（1桁目）。"8" = 平成29・30・31年告示 */
  revision: string;
  schoolType: SchoolType;
  /** 取得元CSVのURL */
  sourceUrl: string;
  /** 取得日時 ISO 8601 */
  fetchedAt: string;
  license: "CC-BY-4.0";
  attribution: string;
}

export interface CurriculumItem {
  /** 16桁英数字（原文まま）。注意: 数字だけでなく A, B, n 等の英字を含む */
  code: string;
  /** No列（文書内出現順）。階層導出のフォールバックにも使用 */
  seq: number;
  /** 教科等列（"総則" | "国語" | "数学" | ...） */
  subjectLabel: string;
  /** 学習指導要領テキスト（原文・改行保持） */
  text: string;
  /** 検索用正規化テキスト（NFKC、ルビ《…》除去 等） */
  textNormalized: string;
  /** 有効桁長から導出した階層深さ */
  depth: number;
  /** 導出した親コード。導出不能時は null（flags に理由を記録） */
  parentCode: string | null;
  parsed: ParsedCode;
  /** 検証フラグ: "irregular-pattern" | "special-char-code" | "orphan" 等 */
  flags: string[];
}

export interface ParsedCode {
  /** 1桁目: 告示区分 */
  revision: string;
  /** 2桁目: 学校種 */
  schoolType: string;
  /** 3桁目: 教科 */
  subjectCode: string;
  /** 4桁目: 分野・科目・分類 */
  subjectDetail: string;
  /** 6桁目: 学年・段階。"B" = 複数学年（例: 第2学年及び第3学年）等の特殊値あり */
  gradeCode: string | null;
  /** 16桁目: 一部改正 */
  amendment: string;
}

/** search() の検索条件 */
export interface SearchQuery {
  schoolType?: SchoolType;
  /** 教科名（subjectLabel の完全一致 or 教科コード） */
  subject?: string;
  grade?: number | string;
  /** textNormalized への部分一致 */
  query?: string;
}
