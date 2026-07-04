import { describe, expect, it } from "vitest";
import {
  AMENDMENT_LABELS,
  CONTENT_LABELS,
  GRADE_LABELS,
  REVISION_LABELS,
  SCHOOL_TYPE_LABELS,
  SECTION_LABELS,
  SUBJECT_LABELS,
} from "~/allocation.js";
import { parseCode, parseCodeLenient } from "~/parse.js";

describe("parseCode", () => {
  it("parses the documented sample code", () => {
    expect(parseCode("8350213111100000")).toEqual({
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

  it("maps every digit to a defined allocation-table label", () => {
    const parsed = parseCode("8350213111100000");
    expect(REVISION_LABELS[parsed.revision]).toBe("平成29〜31年告示");
    expect(SCHOOL_TYPE_LABELS[parsed.schoolType]).toBe("中学校");
    expect(SUBJECT_LABELS[parsed.subjectCode]).toBe("算数／数学");
    expect(SECTION_LABELS[parsed.sectionCode]).toBe("目標及び内容（大項目）");
    expect(GRADE_LABELS[parsed.gradeCode ?? ""]).toBe("第1学年");
    expect(CONTENT_LABELS[parsed.contentCode]).toBe("内容");
    expect(AMENDMENT_LABELS[parsed.amendment]).toBe("一部改正なし");
  });

  it("returns null gradeCode for grade digit 0 (applies to all grades)", () => {
    expect(parseCode("83A0000000000000").gradeCode).toBeNull();
  });

  it("parses official lowercase subject codes (n = 各教科（共通）)", () => {
    const parsed = parseCode("83n0000000000000");
    expect(SUBJECT_LABELS[parsed.subjectCode]).toBe("各教科（共通）");
  });

  it("throws RangeError on malformed codes", () => {
    for (const bad of ["", "12345", "83502131111000000", "8350-13111100000"]) {
      expect(() => parseCode(bad), JSON.stringify(bad)).toThrowError(
        RangeError,
      );
    }
  });
});

describe("parseCodeLenient", () => {
  it("extracts digits without format validation", () => {
    expect(parseCodeLenient("12345").revision).toBe("1");
    expect(parseCodeLenient("").gradeCode).toBeNull();
  });
});

describe("allocation tables", () => {
  it("covers the full official domains", () => {
    expect(Object.keys(REVISION_LABELS)).toHaveLength(9);
    expect(Object.keys(SCHOOL_TYPE_LABELS)).toHaveLength(17);
    expect(Object.keys(SUBJECT_LABELS)).toHaveLength(52);
    expect(Object.keys(SECTION_LABELS)).toHaveLength(6);
    expect(Object.keys(GRADE_LABELS)).toHaveLength(25);
    expect(Object.keys(CONTENT_LABELS)).toHaveLength(8);
    expect(Object.keys(AMENDMENT_LABELS)).toHaveLength(3);
  });

  it("uses single valid code characters as keys", () => {
    for (const table of [
      REVISION_LABELS,
      SCHOOL_TYPE_LABELS,
      SUBJECT_LABELS,
      SECTION_LABELS,
      GRADE_LABELS,
      CONTENT_LABELS,
      AMENDMENT_LABELS,
    ]) {
      for (const key of Object.keys(table)) {
        expect(key).toMatch(/^[0-9A-Za-z]$/);
      }
    }
  });
});
