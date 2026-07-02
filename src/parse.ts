import type { ParsedCode } from "./types.js";

/**
 * 16桁コードを構造化する。
 * TODO(Session 4): コード割り当て表の正式マッピングに基づいて実装。
 * 注意: 英字混在（A, B, n 等）。^[0-9A-Za-z]{16}$ を前提にすること。
 */
export function parseCode(_code: string): ParsedCode {
  throw new Error("not implemented");
}
