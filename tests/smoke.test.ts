import { describe, expect, it } from "vitest";
import { parseCode } from "~/parse.js";
import type { CurriculumItem } from "~/types.js";

/**
 * Scaffolding smoke tests.
 * Once Phase 0/1 lands, replace these with real-CSV-based verification tests
 * (item counts, presence of known codes, parent-child consistency, flags count.
 * See CLAUDE.md).
 */
describe("scaffolding", () => {
  it("exports parseCode (not implemented yet)", () => {
    expect(() => parseCode("8350213111100000")).toThrowError("not implemented");
  });

  it("CurriculumItem type is usable", () => {
    const item: CurriculumItem = {
      code: "83A0000000000000", // real code containing a letter (Art / 美術)
      seq: 1,
      subjectLabel: "美術",
      text: "",
      textNormalized: "",
      depth: 1,
      parentCode: null,
      parsed: {
        revision: "8",
        schoolType: "3",
        subjectCode: "A",
        subjectDetail: "0",
        gradeCode: null,
        amendment: "0",
      },
      flags: [],
    };
    expect(item.code).toMatch(/^[0-9A-Za-z]{16}$/);
  });
});
