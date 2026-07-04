import { describe, expect, it } from "vitest";
import {
  deriveParent,
  effectivePrefix,
  normalizeText,
  transform,
  validateDigits,
} from "../../scripts/etl/transform.js";

const OPTS = {
  sourceUrl: "https://example.com/test.csv",
  fetchedAt: "2026-07-04T00:00:00.000Z",
  attribution: "test attribution",
};

/** Build a minimal CSV with the real 83V11 title/header shape (incl. BOM). */
const csvWith = (rows: string): string =>
  "\uFEFF【83V11】中学校学習指導要領（平成29年告示）コード表　Ver 1.1,,,\n" +
  "教科等,No,学習指導要領テキスト,学習指導要領コード\n" +
  rows;

describe("normalizeText", () => {
  it("removes ruby annotations", () => {
    expect(normalizeText("創造性の涵《かん》養を目指した")).toBe(
      "創造性の涵養を目指した",
    );
  });

  it("applies NFKC (half-width kana, full-width alphanumerics)", () => {
    expect(normalizeText("(ｱ) 正の数と負の数")).toBe("(ア) 正の数と負の数");
    expect(normalizeText("ｙ＝ａｘ^２")).toBe("y=ax^2");
  });

  it("trims surrounding whitespace but keeps inner newlines", () => {
    expect(normalizeText("１行目\n２行目 ")).toBe("1行目\n2行目");
  });
});

describe("effectivePrefix", () => {
  it("strips trailing zeros", () => {
    expect(effectivePrefix("8350213111100000")).toBe("83502131111");
    expect(effectivePrefix("8300000000000000")).toBe("83");
  });
});

describe("validateDigits", () => {
  it("returns no flags for a fully valid code", () => {
    expect(validateDigits("8350213111100000")).toEqual([]);
    expect(validateDigits("83n0000000000000")).toEqual([]);
  });

  it("names each digit outside the allocation-table domain", () => {
    expect(validateDigits("9Zy0W89000000005")).toEqual([
      "unknown-revision",
      "unknown-school-type",
      "unknown-subject",
      "unknown-section",
      "unknown-grade",
      "unknown-content",
      "unknown-amendment",
    ]);
  });
});

describe("deriveParent", () => {
  it("finds the nearest existing ancestor", () => {
    const codes = new Set(["8350000000000000", "8350200000000000"]);
    expect(deriveParent("8350210000000000", codes)).toBe("8350200000000000");
  });

  it("skips missing intermediate levels", () => {
    const codes = new Set(["8350000000000000"]);
    expect(deriveParent("8350213111100000", codes)).toBe("8350000000000000");
  });

  it("never walks above the subject digit (no cross-subject parents)", () => {
    const codes = new Set(["8300000000000000"]);
    // 数学 (835…) must not attach to 総則 (8300…)
    expect(deriveParent("8350000000000000", codes)).toBeNull();
    // Chapter headings like 83n… are roots, too
    expect(deriveParent("83n0000000000000", codes)).toBeNull();
  });
});

describe("transform", () => {
  it("extracts meta from the title row (with BOM)", () => {
    const table = transform(
      csvWith("総則,1,第１章　総則,8300000000000000"),
      OPTS,
    );
    expect(table.meta).toEqual({
      tableId: "83V11",
      title: "中学校学習指導要領（平成29年告示）コード表",
      version: "1.1",
      revision: "8",
      schoolType: "junior_high",
      sourceUrl: OPTS.sourceUrl,
      fetchedAt: OPTS.fetchedAt,
      license: "CC-BY-4.0",
      attribution: OPTS.attribution,
    });
  });

  it("preserves quoted multiline fields as-is in text", () => {
    const table = transform(
      csvWith('総則,1,"１行目\n２行目",8300000000000000'),
      OPTS,
    );
    expect(table.items[0]?.text).toBe("１行目\n２行目");
    expect(table.items[0]?.textNormalized).toBe("1行目\n2行目");
  });

  it("derives parent chain and depth", () => {
    const table = transform(
      csvWith(
        [
          "総則,1,第１章　総則,8300000000000000",
          "総則,2,第１ 基本,8300000100000000",
          "総則,3,１ 各学校,8300000110000000",
        ].join("\n"),
      ),
      OPTS,
    );
    expect(table.items.map((i) => i.parentCode)).toEqual([
      null,
      "8300000000000000",
      "8300000100000000",
    ]);
    expect(table.items.map((i) => i.depth)).toEqual([1, 2, 3]);
  });

  it("flags malformed codes", () => {
    const table = transform(csvWith("総則,1,テキスト,12345"), OPTS);
    expect(table.items[0]?.flags).toContain("invalid-code-format");
  });

  it("flags duplicate codes on the second occurrence", () => {
    const table = transform(
      csvWith(
        ["総則,1,あ,8300000000000000", "総則,2,い,8300000000000000"].join("\n"),
      ),
      OPTS,
    );
    expect(table.items[0]?.flags).toEqual([]);
    expect(table.items[1]?.flags).toContain("duplicate-code");
  });

  it("does not flag official lowercase subject codes (n = 各教科（共通）)", () => {
    const table = transform(
      csvWith("各教科,1,第２章　各教科,83n0000000000000"),
      OPTS,
    );
    expect(table.items[0]?.flags).toEqual([]);
  });

  it("flags digit values outside the allocation table", () => {
    const table = transform(csvWith("総則,1,テキスト,83000P0000000009"), OPTS);
    expect(table.items[0]?.flags).toContain("unknown-grade");
    expect(table.items[0]?.flags).toContain("unknown-amendment");
  });

  it("flags deep items without any ancestor as orphan (roots are not orphans)", () => {
    const table = transform(
      csvWith(
        [
          "数学,1,第３節　数学,8350000000000000",
          "国語,2,孤立した深い項目,8310213000000000",
        ].join("\n"),
      ),
      OPTS,
    );
    expect(table.items[0]?.flags).toEqual([]); // subject-level root
    expect(table.items[1]?.flags).toContain("orphan");
  });

  it("throws on an unexpected header row", () => {
    const bad =
      "\uFEFF【83V11】中学校学習指導要領（平成29年告示）コード表　Ver 1.1,,,\n" +
      "教科,番号,テキスト,コード\n" +
      "総則,1,あ,8300000000000000";
    expect(() => transform(bad, OPTS)).toThrowError(/ヘッダ/);
  });

  it("throws when the title row is unparseable", () => {
    const bad =
      "\uFEFFタイトルなし,,,\n教科等,No,学習指導要領テキスト,学習指導要領コード\n";
    expect(() => transform(bad, OPTS)).toThrowError(/タイトル行/);
  });
});
