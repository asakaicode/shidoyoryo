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

/**
 * 16桁コードの構造化結果。桁割りはコード割り当て表（docs/02-digit-mapping.md）準拠。
 * 各フィールドは生の桁値。意味ラベルは src/allocation.ts の *_LABELS を参照。
 */
export interface ParsedCode {
  /** 1桁目: 告示時期（"8" = 平成29〜31年告示） */
  revision: string;
  /** 2桁目: 学校種別（17区分。"3" = 中学校） */
  schoolType: string;
  /** 3桁目: 教科。数字・大文字・小文字の52区分（"n" = 各教科（共通）等） */
  subjectCode: string;
  /** 4桁目: 分野・科目・分類。"0" = 区分なし。値の意味は学校種×教科に依存 */
  subjectDetail: string;
  /** 5桁目: 目標・内容の取扱い等（大項目）。"2" = 目標及び内容 等 */
  sectionCode: string;
  /** 6桁目: 学年・段階。"0"（全学年適用）は null。"B" = 第2学年及び第3学年 等 */
  gradeCode: string | null;
  /** 7桁目: 目標・内容・内取。"3" = 内容 等 */
  contentCode: string;
  /** 8〜15桁目: 細目（8文字。上位階層から順に割り当て） */
  detailCode: string;
  /** 16桁目: 一部改正（"0" = なし） */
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
