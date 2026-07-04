import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CODE_RE } from "~/parse.js";
import type { CurriculumCodeTable } from "~/types.js";

/**
 * Snapshot-style verification of the committed dataset
 * (data/normalized/83V11.json). Pinned counts are intentional:
 * if a re-run of `pnpm etl` changes them, that is a data or
 * pipeline change that must be reviewed, not silently accepted.
 */
const table = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../../data/normalized/83V11.json", import.meta.url)),
    "utf8",
  ),
) as CurriculumCodeTable;

const byCode = new Map(table.items.map((item) => [item.code, item]));

describe("83V11 meta", () => {
  it("identifies the published table", () => {
    expect(table.meta.tableId).toBe("83V11");
    expect(table.meta.title).toBe("中学校学習指導要領（平成29年告示）コード表");
    expect(table.meta.version).toBe("1.1");
    expect(table.meta.revision).toBe("8");
    expect(table.meta.schoolType).toBe("junior_high");
  });

  it("carries license and attribution", () => {
    expect(table.meta.license).toBe("CC-BY-4.0");
    expect(table.meta.attribution).toContain("文部科学省");
    expect(table.meta.sourceUrl).toContain("mext.go.jp");
  });
});

describe("83V11 items", () => {
  it("has exactly 2190 items with unique codes and seqs", () => {
    expect(table.items).toHaveLength(2190);
    expect(new Set(table.items.map((i) => i.code)).size).toBe(2190);
    expect(new Set(table.items.map((i) => i.seq)).size).toBe(2190);
    expect(table.items[0]?.seq).toBe(1);
    expect(table.items.at(-1)?.seq).toBe(2190);
  });

  it("contains the documented sample item with derived hierarchy", () => {
    const item = byCode.get("8350213111100000");
    expect(item).toBeDefined();
    expect(item?.subjectLabel).toBe("数学");
    expect(item?.textNormalized).toContain("正の数と負の数の必要性と意味");
    expect(item?.depth).toBe(8);
    expect(item?.parentCode).toBe("8350213111000000");
    expect(item?.parsed).toEqual({
      revision: "8",
      schoolType: "3",
      subjectCode: "5",
      subjectDetail: "0",
      sectionCode: "2",
      gradeCode: "1",
      contentCode: "3",
      detailCode: "11110000",
      amendment: "0",
    });
  });

  it("contains the known letter-bearing codes", () => {
    for (const code of [
      "83A0000000000000", // 美術 (subject letter)
      "83212A3100000000", // 社会・地理的分野
      "83802B3100000000", // 音楽・複数学年
      "83n0000000000000", // 第2章 見出し (lowercase!)
    ]) {
      expect(byCode.has(code), `missing ${code}`).toBe(true);
    }
  });

  it("keeps uppercase 83N and lowercase 83n as distinct codes", () => {
    expect(byCode.get("83N0000000000000")?.subjectLabel).toBe("特別活動");
    expect(byCode.get("83n0000000000000")?.subjectLabel).toBe("各教科");
  });

  it("every code matches the 16-char alnum format or is flagged", () => {
    const unflaggedInvalid = table.items.filter(
      (i) => !CODE_RE.test(i.code) && i.flags.length === 0,
    );
    expect(unflaggedInvalid).toEqual([]);
  });

  it("has no flagged items (all digits within allocation-table domains)", () => {
    const flagged = table.items.filter((i) => i.flags.length > 0);
    expect(flagged).toEqual([]);
  });
});

describe("83V11 hierarchy", () => {
  it("every non-null parentCode points to an existing item", () => {
    const broken = table.items.filter(
      (i) => i.parentCode !== null && !byCode.has(i.parentCode),
    );
    expect(broken).toEqual([]);
  });

  it("depth is consistent with the parent chain (roots = 1)", () => {
    for (const item of table.items) {
      if (item.parentCode === null) {
        expect(item.depth, item.code).toBe(1);
      } else {
        expect(item.depth, item.code).toBe(
          (byCode.get(item.parentCode)?.depth ?? 0) + 1,
        );
      }
    }
  });

  it("has exactly 14 roots (5 chapters + 9 subject sections)", () => {
    expect(table.items.filter((i) => i.parentCode === null)).toHaveLength(14);
  });
});

describe("83V11 text handling", () => {
  it("preserved quoted multiline fields (213 items contain newlines)", () => {
    expect(table.items.filter((i) => i.text.includes("\n"))).toHaveLength(213);
  });

  it("normalized text contains no ruby annotations", () => {
    const withRuby = table.items.filter((i) =>
      /《[^》]*》/.test(i.textNormalized),
    );
    expect(withRuby).toEqual([]);
  });

  it("matches known per-subject item counts", () => {
    const count = (label: string): number =>
      table.items.filter((i) => i.subjectLabel === label).length;
    expect(count("数学")).toBe(305);
    expect(count("総則")).toBe(88);
  });
});
