import type { ParsedCode } from "./types.js";

/** コード形式の起点となる正規表現。許容文字集合の詳細は各桁の定義域による */
export const CODE_RE = /^[0-9A-Za-z]{16}$/;

/**
 * 形式検証なしで桁を切り出す（ETLが異常データを収録する際のフォールバック用）。
 * 通常は parseCode を使うこと。
 */
export const parseCodeLenient = (code: string): ParsedCode => ({
  revision: code.charAt(0),
  schoolType: code.charAt(1),
  subjectCode: code.charAt(2),
  subjectDetail: code.charAt(3),
  sectionCode: code.charAt(4),
  gradeCode:
    code.charAt(5) !== "0" && code.charAt(5) !== "" ? code.charAt(5) : null,
  contentCode: code.charAt(6),
  detailCode: code.slice(7, 15),
  amendment: code.charAt(15),
});

/**
 * 16桁の学習指導要領コードを構造化する。
 * 桁割りはコード割り当て表（docs/02-digit-mapping.md）準拠。
 * 形式不正のコードには RangeError を投げる。
 */
export function parseCode(code: string): ParsedCode {
  if (!CODE_RE.test(code)) {
    throw new RangeError(
      `invalid curriculum code: "${code}" (expected 16 alphanumeric characters)`,
    );
  }
  return parseCodeLenient(code);
}
